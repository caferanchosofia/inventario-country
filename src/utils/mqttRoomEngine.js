import mqtt from 'mqtt';
import { DEFAULT_PRODUCTS } from './defaultCatalog';

const ROOM_STORAGE_KEY = 'country_wings_room_v1';
const DEFAULT_ROOM_CODE = 'country-wings-cocina-inv';

const BROKER_URLS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

export function sanitizeRoomCode(raw = '') {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return cleaned || DEFAULT_ROOM_CODE;
}

export function getInitialRoomAndRoleFromUrl() {
  if (typeof window === 'undefined') {
    return { roomCode: DEFAULT_ROOM_CODE, roleParam: null };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const salaParam = params.get('sala') || params.get('room');
    const roleParam = params.get('role');
    let roomCode = localStorage.getItem(ROOM_STORAGE_KEY) || DEFAULT_ROOM_CODE;
    if (salaParam) {
      roomCode = sanitizeRoomCode(salaParam);
      localStorage.setItem(ROOM_STORAGE_KEY, roomCode);
    }
    return {
      roomCode,
      roleParam: roleParam === 'staff' || roleParam === 'admin' ? roleParam : null,
    };
  } catch {
    return { roomCode: DEFAULT_ROOM_CODE, roleParam: null };
  }
}

export function saveRoomCode(code) {
  const clean = sanitizeRoomCode(code);
  try {
    localStorage.setItem(ROOM_STORAGE_KEY, clean);
  } catch {
    // ignore
  }
  return clean;
}

// Compress products into tiny diffs vs DEFAULT_PRODUCTS so MQTT retained payload stays <10KB
const defaultProdMap = new Map(DEFAULT_PRODUCTS.map((p) => [p.id, p]));

function packCompactSnapshot(state) {
  const productDiffs = {};
  const customProducts = [];

  for (const p of state.products || []) {
    const base = defaultProdMap.get(p.id);
    if (!base) {
      customProducts.push(p);
    } else if (
      p.name !== base.name ||
      p.unit !== base.unit ||
      p.category !== base.category ||
      p.highlight !== base.highlight ||
      p.minStock !== base.minStock ||
      p.active !== base.active ||
      p.criticalDaily !== base.criticalDaily ||
      p.supplier !== base.supplier ||
      p.unitCost !== base.unitCost
    ) {
      productDiffs[p.id] = {
        name: p.name,
        unit: p.unit,
        category: p.category,
        highlight: p.highlight,
        minStock: p.minStock,
        active: p.active,
        ...(typeof p.criticalDaily === 'boolean' ? { criticalDaily: p.criticalDaily } : {}),
        ...(p.supplier ? { supplier: p.supplier } : {}),
        ...(p.unitCost !== undefined ? { unitCost: p.unitCost } : {}),
      };
    }
  }

  const compactBrand = state.brandConfig
    ? {
        businessName: state.brandConfig.businessName || 'Country Wings · Cocina',
        businessSubtitle:
          state.brandConfig.businessSubtitle || 'Country Wings',
        currency: state.brandConfig.currency || 'L',
        customLogoDataUrl:
          state.brandConfig.customLogoDataUrl &&
          state.brandConfig.customLogoDataUrl.length < 32000
            ? state.brandConfig.customLogoDataUrl
            : '',
      }
    : undefined;

  return {
    v: 4,
    rev: state.rev || Date.now(),
    activeWeekId: state.activeWeekId,
    adminPin: state.adminPin || '',
    blindCountMode: Boolean(state.blindCountMode),
    ...(compactBrand ? { brandConfig: compactBrand } : {}),
    weeks: (state.weeks || []).map((w) => ({
      id: w.id,
      startDate: w.startDate,
      dateLabel: w.dateLabel,
      status: w.status || 'open',
      notes: w.notes || '',
      createdAt: w.createdAt,
      records: w.records || {},
    })),
    productDiffs,
    customProducts,
    activity: (state.activity || []).slice(0, 35),
  };
}

function unpackCompactSnapshot(snap) {
  if (!snap || !Array.isArray(snap.weeks)) return null;
  const diffs = snap.productDiffs || {};
  const mergedProducts = DEFAULT_PRODUCTS.map((base) =>
    diffs[base.id] ? { ...base, ...diffs[base.id] } : { ...base }
  );
  if (Array.isArray(snap.customProducts)) {
    for (const cp of snap.customProducts) {
      if (!mergedProducts.some((p) => p.id === cp.id)) {
        mergedProducts.push(cp);
      }
    }
  }
  return {
    rev: snap.rev || 0,
    activeWeekId: snap.activeWeekId,
    adminPin: snap.adminPin || '',
    blindCountMode: Boolean(snap.blindCountMode),
    brandConfig: snap.brandConfig || null,
    weeks: snap.weeks.map((w) => ({ ...w, records: w.records || {} })),
    products: mergedProducts,
    activity: Array.isArray(snap.activity) ? snap.activity : [],
  };
}

export class MqttRoomClient {
  constructor({
    roomCode,
    userProfile,
    getLocalSnapshot,
    onRemoteCellOp,
    onRemoteProductOp,
    onRemoteSnapshot,
    onPresenceChange,
    onConnectionChange,
  }) {
    this.roomCode = sanitizeRoomCode(roomCode);
    this.topicRoot = `countrywings_v1/${this.roomCode}`;
    this.userProfile = userProfile;
    this.getLocalSnapshot = getLocalSnapshot;
    this.onRemoteCellOp = onRemoteCellOp;
    this.onRemoteProductOp = onRemoteProductOp;
    this.onRemoteSnapshot = onRemoteSnapshot;
    this.onPresenceChange = onPresenceChange;
    this.onConnectionChange = onConnectionChange;

    this.client = null;
    this.presenceMap = new Map();
    this.heartbeatTimer = null;
    this.pruneTimer = null;
    this.snapshotTimer = null;
    this.initialSyncTimer = null;
    this.receivedRemoteSnapshot = false;
    this.latestSeenRev = 0;
  }

  start() {
    const myId = this.userProfile.deviceId;
    const presenceTopic = `${this.topicRoot}/presence/${myId}`;

    // Always include self in presence immediately so user sees their own device right away
    this.upsertPresence(myId, {
      name: this.userProfile.name || 'Tú',
      role: this.userProfile.role || 'admin',
      device: this.userProfile.deviceLabel || 'Dispositivo',
      lastSeen: Date.now(),
      isSelf: true,
    });

    this.client = mqtt.connect(BROKER_URLS[0], {
      urls: BROKER_URLS,
      clientId: `ik_${myId}_${Math.random().toString(36).slice(2, 6)}`,
      clean: true,
      keepalive: 30,
      reconnectPeriod: 2500,
      connectTimeout: 8000,
      will: {
        topic: presenceTopic,
        payload: '',
        qos: 1,
        retain: true,
      },
    });

    this.client.on('connect', () => {
      this.onConnectionChange?.(true);
      this.client.subscribe(
        [
          `${this.topicRoot}/presence/+`,
          `${this.topicRoot}/op`,
          `${this.topicRoot}/snapshot`,
          `${this.topicRoot}/who`,
        ],
        { qos: 1 },
        () => {
          this.publishPresence();
          // Ask all currently open tabs/phones to re-announce their presence immediately
          this.client.publish(`${this.topicRoot}/who`, myId, { qos: 0 });

          // If this device already had data saved from a previous version and the room has no snapshot yet,
          // automatically publish it so all connected phones receive the existing inventory!
          if (this.initialSyncTimer) clearTimeout(this.initialSyncTimer);
          this.initialSyncTimer = setTimeout(() => {
            if (!this.receivedRemoteSnapshot && this.getLocalSnapshot) {
              const cur = this.getLocalSnapshot();
              const hasLocalData = (cur?.weeks || []).some(
                (w) => w?.records && Object.keys(w.records).length > 0
              );
              if (hasLocalData) {
                this.publishSnapshotNow(Date.now());
              }
            }
          }, 1600);
        }
      );
    });

    this.client.on('reconnect', () => this.onConnectionChange?.(false));
    this.client.on('offline', () => this.onConnectionChange?.(false));
    this.client.on('close', () => this.onConnectionChange?.(false));

    this.client.on('message', (topic, payloadBuf) => {
      const text = payloadBuf ? payloadBuf.toString() : '';

      // 1. Presence updates
      if (topic.startsWith(`${this.topicRoot}/presence/`)) {
        const devId = topic.split('/').pop();
        if (!text) {
          if (devId !== myId) {
            this.presenceMap.delete(devId);
            this.emitPresence();
          }
          return;
        }
        try {
          const info = JSON.parse(text);
          this.upsertPresence(devId, {
            ...info,
            isSelf: devId === myId,
          });
        } catch {
          // ignore malformed
        }
        return;
      }

      // 2. Peer asking who is online
      if (topic === `${this.topicRoot}/who`) {
        if (text !== myId) {
          this.publishPresence();
        }
        return;
      }

      // 3. Instant cell or product operation
      if (topic === `${this.topicRoot}/op`) {
        try {
          const op = JSON.parse(text);
          if (op.sender === myId) return;
          if (op.ts && op.ts > this.latestSeenRev) {
            this.latestSeenRev = op.ts;
          }
          if (op.type === 'product') {
            this.onRemoteProductOp?.(op);
          } else {
            this.onRemoteCellOp?.(op);
          }
        } catch {
          // ignore
        }
        return;
      }

      // 4. Retained / full snapshot sync
      if (topic === `${this.topicRoot}/snapshot`) {
        if (!text) return;
        this.receivedRemoteSnapshot = true;
        try {
          const snap = JSON.parse(text);
          if (snap.sender === myId) return;
          const unpacked = unpackCompactSnapshot(snap);
          if (unpacked && unpacked.rev > this.latestSeenRev) {
            this.latestSeenRev = unpacked.rev;
            this.onRemoteSnapshot?.(unpacked);
          }
        } catch {
          // ignore
        }
      }
    });

    // Heartbeat every 18s
    this.heartbeatTimer = setInterval(() => this.publishPresence(), 18000);

    // Prune stale presence entries (>55s without heartbeat) every 15s
    this.pruneTimer = setInterval(() => {
      const now = Date.now();
      let changed = false;
      for (const [id, p] of this.presenceMap.entries()) {
        if (id === myId) {
          p.lastSeen = now;
          continue;
        }
        if (p.lastSeen && now - p.lastSeen > 55000) {
          this.presenceMap.delete(id);
          changed = true;
        }
      }
      if (changed) this.emitPresence();
    }, 15000);
  }

  upsertPresence(id, data) {
    this.presenceMap.set(id, data);
    this.emitPresence();
  }

  emitPresence() {
    const list = Array.from(this.presenceMap.entries())
      .map(([id, p]) => ({ id, ...p }))
      .sort((a, b) => (b.isSelf ? 1 : 0) - (a.isSelf ? 1 : 0));
    this.onPresenceChange?.(list);
  }

  updateUserProfile(nextProfile) {
    this.userProfile = nextProfile;
    this.upsertPresence(nextProfile.deviceId, {
      name: nextProfile.name || 'Tú',
      role: nextProfile.role || 'admin',
      device: nextProfile.deviceLabel || 'Dispositivo',
      lastSeen: Date.now(),
      isSelf: true,
    });
    this.publishPresence();
  }

  publishPresence() {
    const myId = this.userProfile.deviceId;
    const payload = JSON.stringify({
      name: this.userProfile.name || 'Conectado',
      role: this.userProfile.role || 'admin',
      device: this.userProfile.deviceLabel || 'Dispositivo',
      lastSeen: Date.now(),
    });
    if (this.client?.connected) {
      this.client.publish(`${this.topicRoot}/presence/${myId}`, payload, {
        qos: 1,
        retain: true,
      });
    }
  }

  broadcastCellOp({ weekId, productId, productName, field, fieldLabel, value, meta }) {
    const ts = Date.now();
    this.latestSeenRev = ts;
    const op = {
      type: 'cell',
      sender: this.userProfile.deviceId,
      by: this.userProfile.name || 'Personal',
      role: this.userProfile.role || 'staff',
      weekId,
      productId,
      productName,
      field,
      fieldLabel,
      value,
      ...(meta ? { meta } : {}),
      ts,
    };
    if (this.client?.connected) {
      this.client.publish(`${this.topicRoot}/op`, JSON.stringify(op), {
        qos: 1,
      });
    }
    this.scheduleSnapshotPublish(ts);
  }

  broadcastProductOp({ action, product, summary }) {
    const ts = Date.now();
    this.latestSeenRev = ts;
    const op = {
      type: 'product',
      action, // 'create' | 'update' | 'delete' | 'restore'
      product,
      summary,
      sender: this.userProfile.deviceId,
      by: this.userProfile.name || 'Admin',
      role: this.userProfile.role || 'admin',
      ts,
    };
    if (this.client?.connected) {
      this.client.publish(`${this.topicRoot}/op`, JSON.stringify(op), {
        qos: 1,
      });
    }
    this.scheduleSnapshotPublish(ts);
  }

  scheduleSnapshotPublish(revTs = Date.now()) {
    this.latestSeenRev = Math.max(this.latestSeenRev, revTs);
    if (this.snapshotTimer) clearTimeout(this.snapshotTimer);
    this.snapshotTimer = setTimeout(() => {
      this.publishSnapshotNow(revTs);
    }, 350);
  }

  publishSnapshotNow(revTs = Date.now()) {
    if (!this.client?.connected || !this.getLocalSnapshot) return;
    const current = this.getLocalSnapshot();
    if (!current) return;
    const packed = packCompactSnapshot({ ...current, rev: revTs });
    packed.sender = this.userProfile.deviceId;
    this.client.publish(`${this.topicRoot}/snapshot`, JSON.stringify(packed), {
      qos: 1,
      retain: true,
    });
  }

  stop() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    if (this.pruneTimer) clearInterval(this.pruneTimer);
    if (this.snapshotTimer) clearTimeout(this.snapshotTimer);
    if (this.initialSyncTimer) clearTimeout(this.initialSyncTimer);
    if (this.client) {
      try {
        const myId = this.userProfile?.deviceId;
        if (myId && this.client.connected) {
          this.client.publish(`${this.topicRoot}/presence/${myId}`, '', {
            qos: 1,
            retain: true,
          });
        }
        this.client.end(true);
      } catch {
        // ignore
      }
      this.client = null;
    }
  }
}
