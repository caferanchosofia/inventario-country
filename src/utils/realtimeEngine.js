import { initializeApp, getApps } from 'firebase/app';
import {
  getDatabase,
  ref,
  get,
  set,
  update,
  push,
  remove,
  onValue,
  onDisconnect,
  query,
  limitToLast,
} from 'firebase/database';

const USER_STORAGE_KEY = 'country_wings_user_v1';
const CLOUD_URL_KEY = 'inventario_cocina_cloud_url_v1';

export function normalizeFirebaseUrl(raw = '') {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const withProto = trimmed.startsWith('http') ? trimmed : `https://${trimmed}`;
    const u = new URL(withProto);
    if (
      !u.hostname.includes('firebaseio.com') &&
      !u.hostname.includes('firebasedatabase.app')
    ) {
      return '';
    }
    return `https://${u.hostname}`;
  } catch {
    return '';
  }
}

export function getInitialCloudAndRoleFromUrl() {
  if (typeof window === 'undefined') return { cloudUrl: '', roleParam: null };
  try {
    const params = new URLSearchParams(window.location.search);
    const cloudParam = params.get('cloud');
    const roleParam = params.get('role'); // 'staff' | 'admin'
    const normalized = cloudParam ? normalizeFirebaseUrl(cloudParam) : '';
    if (normalized) {
      localStorage.setItem(CLOUD_URL_KEY, normalized);
    }
    return {
      cloudUrl: normalized || localStorage.getItem(CLOUD_URL_KEY) || '',
      roleParam: roleParam === 'staff' || roleParam === 'admin' ? roleParam : null,
    };
  } catch {
    return { cloudUrl: '', roleParam: null };
  }
}

export function saveCloudUrl(url) {
  const clean = normalizeFirebaseUrl(url);
  try {
    if (clean) localStorage.setItem(CLOUD_URL_KEY, clean);
    else localStorage.removeItem(CLOUD_URL_KEY);
  } catch {
    // ignore storage errors
  }
  return clean;
}

export function loadUserProfile(roleOverride = null) {
  let saved = null;
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch {
    saved = null;
  }

  const deviceId =
    saved?.deviceId ||
    `dev-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36).slice(-3)}`;

  const isMobile =
    typeof navigator !== 'undefined' &&
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');

  const profile = {
    deviceId,
    name: saved?.name || '',
    role: roleOverride || saved?.role || 'admin', // 'admin' | 'staff'
    deviceLabel: isMobile ? 'Celular' : 'PC',
  };

  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
  return profile;
}

export function saveUserProfile(patch) {
  const current = loadUserProfile();
  const next = { ...current, ...patch };
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

function getDbInstance(dbUrl) {
  const appName = `rtdb_${dbUrl.replace(/[^a-zA-Z0-9]/g, '_')}`;
  const existing = getApps().find((a) => a.name === appName);
  const app = existing || initializeApp({ databaseURL: dbUrl }, appName);
  return getDatabase(app);
}

function stateToCloudPayload(state) {
  const productsById = {};
  for (const p of state.products || []) {
    productsById[p.id] = p;
  }
  const weeksById = {};
  for (const w of state.weeks || []) {
    weeksById[w.id] = {
      id: w.id,
      startDate: w.startDate,
      dateLabel: w.dateLabel,
      status: w.status || 'open',
      notes: w.notes || '',
      createdAt: w.createdAt || new Date().toISOString(),
      records: w.records || {},
    };
  }
  return {
    meta: {
      activeWeekId: state.activeWeekId || state.weeks?.[0]?.id || 'week-2026-11-30',
      categories: state.categories || [],
      adminPin: state.adminPin || '',
      updatedAt: Date.now(),
    },
    productsById,
    weeksById,
  };
}

export class RealtimeCloudClient {
  constructor({ dbUrl, userProfile, initialLocalState, onSyncState, onActivity, onPresence, onConnectionChange, onError }) {
    this.dbUrl = dbUrl;
    this.db = getDbInstance(dbUrl);
    this.userProfile = userProfile;
    this.initialLocalState = initialLocalState;
    this.onSyncState = onSyncState;
    this.onActivity = onActivity;
    this.onPresence = onPresence;
    this.onConnectionChange = onConnectionChange;
    this.onError = onError;

    this.unsubs = [];
    this.heartbeatTimer = null;
    this.latestMeta = null;
    this.latestProducts = null;
    this.latestWeeks = null;
  }

  async start() {
    try {
      // Check if cloud database already has data; if empty, seed it with local state!
      const metaRef = ref(this.db, 'inventario_cocina/meta');
      const snap = await get(metaRef);
      if (!snap.exists() && this.initialLocalState) {
        const seed = stateToCloudPayload(this.initialLocalState);
        await set(ref(this.db, 'inventario_cocina'), seed);
      }

      // 1. Monitor WebSocket connection + Presence
      const connectedRef = ref(this.db, '.info/connected');
      const unsubConn = onValue(connectedRef, (s) => {
        const connected = s.val() === true;
        this.onConnectionChange?.(connected);
        if (connected) {
          this.publishPresence();
        }
      });
      this.unsubs.push(unsubConn);

      // Heartbeat every 25s so active teammates show accurate timestamps
      this.heartbeatTimer = setInterval(() => this.publishPresence(), 25000);

      // 2. Listen to Meta
      this.unsubs.push(
        onValue(
          ref(this.db, 'inventario_cocina/meta'),
          (s) => {
            this.latestMeta = s.val() || {};
            this.emitCombinedState();
          },
          (err) => this.onError?.(err)
        )
      );

      // 3. Listen to Products
      this.unsubs.push(
        onValue(ref(this.db, 'inventario_cocina/productsById'), (s) => {
          const obj = s.val() || {};
          this.latestProducts = Object.values(obj).sort(
            (a, b) => (a.order || 0) - (b.order || 0)
          );
          this.emitCombinedState();
        })
      );

      // 4. Listen to Weeks & Records
      this.unsubs.push(
        onValue(ref(this.db, 'inventario_cocina/weeksById'), (s) => {
          const obj = s.val() || {};
          this.latestWeeks = Object.values(obj)
            .map((w) => ({
              ...w,
              records: w.records || {},
            }))
            .sort((a, b) =>
              String(b.startDate || '').localeCompare(String(a.startDate || ''))
            );
          this.emitCombinedState();
        })
      );

      // 5. Listen to Live Activity Log (last 45 events)
      const actQuery = query(
        ref(this.db, 'inventario_cocina/activity'),
        limitToLast(45)
      );
      this.unsubs.push(
        onValue(actQuery, (s) => {
          const obj = s.val() || {};
          const list = Object.entries(obj)
            .map(([id, item]) => ({ id, ...item }))
            .sort((a, b) => (b.ts || 0) - (a.ts || 0));
          this.onActivity?.(list);
        })
      );

      // 6. Listen to Presence (who is online right now)
      this.unsubs.push(
        onValue(ref(this.db, 'inventario_cocina/presence'), (s) => {
          const obj = s.val() || {};
          const now = Date.now();
          // Filter stale sessions (>2 min without disconnect/heartbeat)
          const online = Object.entries(obj)
            .map(([id, p]) => ({ id, ...p }))
            .filter((p) => !p.lastSeen || now - p.lastSeen < 120000);
          this.onPresence?.(online);
        })
      );
    } catch (err) {
      this.onError?.(err);
      throw err;
    }
  }

  emitCombinedState() {
    if (!this.latestMeta || !this.latestProducts || !this.latestWeeks) return;
    this.onSyncState?.({
      categories: this.latestMeta.categories,
      activeWeekId: this.latestMeta.activeWeekId,
      adminPin: this.latestMeta.adminPin || '',
      products: this.latestProducts,
      weeks: this.latestWeeks,
    });
  }

  updateUserProfile(profile) {
    this.userProfile = profile;
    this.publishPresence();
  }

  publishPresence() {
    if (!this.userProfile?.deviceId) return;
    const pRef = ref(
      this.db,
      `inventario_cocina/presence/${this.userProfile.deviceId}`
    );
    onDisconnect(pRef).remove().catch(() => {});
    set(pRef, {
      name: this.userProfile.name || 'Sin nombre',
      role: this.userProfile.role || 'staff',
      device: this.userProfile.deviceLabel || 'Dispositivo',
      lastSeen: Date.now(),
    }).catch(() => {});
  }

  async updateCell({ weekId, productId, productName, field, fieldLabel, value }) {
    const userName = this.userProfile?.name || 'Personal';
    const now = Date.now();
    const recRef = ref(
      this.db,
      `inventario_cocina/weeksById/${weekId}/records/${productId}`
    );
    await update(recRef, {
      [field]: value === '' || value === undefined ? null : value,
      lastBy: userName,
      lastAt: now,
      lastField: field,
    });

    await this.logActivity({
      action: 'count',
      productName,
      fieldLabel,
      value,
    });
  }

  async bulkUpdateRecords({ weekId, updates, replaceAll, summaryLabel }) {
    const userName = this.userProfile?.name || 'Admin';
    const now = Date.now();
    if (replaceAll) {
      await set(
        ref(this.db, `inventario_cocina/weeksById/${weekId}/records`),
        updates || {}
      );
    } else {
      const flatPatch = {};
      for (const [pid, fields] of Object.entries(updates || {})) {
        for (const [k, v] of Object.entries(fields)) {
          flatPatch[`${pid}/${k}`] = v;
        }
        flatPatch[`${pid}/lastBy`] = userName;
        flatPatch[`${pid}/lastAt`] = now;
      }
      await update(
        ref(this.db, `inventario_cocina/weeksById/${weekId}/records`),
        flatPatch
      );
    }
    if (summaryLabel) {
      await this.logActivity({
        action: 'bulk',
        productName: summaryLabel,
        fieldLabel: '',
        value: null,
      });
    }
  }

  async saveWeek(week) {
    await set(ref(this.db, `inventario_cocina/weeksById/${week.id}`), {
      id: week.id,
      startDate: week.startDate,
      dateLabel: week.dateLabel,
      status: week.status || 'open',
      notes: week.notes || '',
      createdAt: week.createdAt || new Date().toISOString(),
      records: week.records || {},
    });
  }

  async updateWeekMeta(weekId, patch) {
    await update(ref(this.db, `inventario_cocina/weeksById/${weekId}`), patch);
  }

  async deleteWeek(weekId) {
    await remove(ref(this.db, `inventario_cocina/weeksById/${weekId}`));
  }

  async updateMeta(patch) {
    await update(ref(this.db, 'inventario_cocina/meta'), {
      ...patch,
      updatedAt: Date.now(),
    });
  }

  async saveProduct(prod) {
    await set(ref(this.db, `inventario_cocina/productsById/${prod.id}`), prod);
  }

  async updateProduct(prodId, patch) {
    await update(ref(this.db, `inventario_cocina/productsById/${prodId}`), patch);
  }

  async replaceFullState(fullState) {
    const payload = stateToCloudPayload(fullState);
    await set(ref(this.db, 'inventario_cocina'), payload);
  }

  async logActivity({ action, productName, fieldLabel, value }) {
    const userName = this.userProfile?.name || 'Personal';
    try {
      await push(ref(this.db, 'inventario_cocina/activity'), {
        user: userName,
        role: this.userProfile?.role || 'staff',
        deviceId: this.userProfile?.deviceId || '',
        action,
        productName: productName || '',
        fieldLabel: fieldLabel || '',
        value: value === null || value === undefined ? 'vacío' : value,
        ts: Date.now(),
      });
    } catch {
      // ignore non-critical activity log error
    }
  }

  stop() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    for (const u of this.unsubs) {
      try {
        u();
      } catch {
        // ignore
      }
    }
    this.unsubs = [];
  }
}
