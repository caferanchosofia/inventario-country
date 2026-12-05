import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import HeaderBar from './components/HeaderBar';
import StatsBar from './components/StatsBar';
import DesktopTableView from './components/DesktopTableView';
import MobileCountView from './components/MobileCountView';
import AlertsShoppingView from './components/AlertsShoppingView';
import CatalogManagerView from './components/CatalogManagerView';
import CloseWeekModal from './components/CloseWeekModal';
import WeeksHistoryModal from './components/WeeksHistoryModal';
import ProductModal from './components/ProductModal';
import InstallIphoneModal from './components/InstallIphoneModal';
import CloudSyncModal from './components/CloudSyncModal';
import LiveActivityDrawer from './components/LiveActivityDrawer';
import NotificationsThemeModal from './components/NotificationsThemeModal';
import WasteEntryModal from './components/WasteEntryModal';
import DailyCloseReportModal from './components/DailyCloseReportModal';
import BrandCustomizerModal from './components/BrandCustomizerModal';
import ExecutiveAnalyticsView from './components/ExecutiveAnalyticsView';
import PrintSheetView from './components/PrintSheetView';
import logoRound from './assets/logo-round.png';
import { Share, X, UserCheck, BellRing, ArrowRight } from 'lucide-react';
import {
  isCriticalDailyProduct,
  loadSavedBrandConfig,
  saveBrandConfigLocal,
} from './utils/cocinaSmartHelpers';
import {
  COLOR_THEMES,
  loadColorThemeId as loadSavedTheme,
  saveColorThemeId as saveTheme,
} from './utils/themePresets';
import {
  loadNotifPrefs,
  saveNotifPrefs,
  getBrowserNotificationPermission as getNotificationPermissionState,
  requestSystemNotificationPermission as requestNotificationPermission,
  triggerSystemNotification,
  playNotificationChime,
  updateAppIconBadge,
} from './utils/notificationsEngine';
import {
  computeRowMetrics,
  getPrevCountForField,
  isNum,
  normalizeText,
  round2,
  formatSpanishDateLabel,
} from './utils/inventoryMath';
import {
  loadInitialAppState,
  writeLocalState,
  fetchWithTimeout,
  isBackendConnected,
} from './utils/offlineClient';
import { downloadOrShareExcelOnDevice } from './utils/browserExcelExporter';
import { parseExcelInventoryFile } from './utils/browserExcelImporter';
import {
  getInitialCloudAndRoleFromUrl,
  saveCloudUrl,
  loadUserProfile,
  saveUserProfile,
  RealtimeCloudClient,
} from './utils/realtimeEngine';
import {
  getInitialRoomAndRoleFromUrl,
  saveRoomCode,
  MqttRoomClient,
} from './utils/mqttRoomEngine';

const FIELD_LABELS = {
  inicial: 'Inv. Inicial',
  lun: 'Lunes',
  mar: 'Martes',
  mie: 'Miércoles',
  jue: 'Jueves',
  vie: 'Viernes',
  sab: 'Sábado',
  dom: 'Domingo',
  entradas: '+Entrada',
  perdida: 'Pérdida',
  finalManual: 'Inv. Final',
  ventaManual: 'Venta',
};

export default function App() {
  const initialCloud = useMemo(() => getInitialCloudAndRoleFromUrl(), []);
  const initialRoom = useMemo(() => getInitialRoomAndRoleFromUrl(), []);

  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [weeks, setWeeks] = useState([]);
  const [activeWeekId, setActiveWeekId] = useState(null);
  const [adminPin, setAdminPin] = useState('');
  const [blindCountMode, setBlindCountMode] = useState(false);
  const [brandConfig, setBrandConfig] = useState(() => loadSavedBrandConfig());

  // Multi-user & Automatic Real-Time Room state
  const [userProfile, setUserProfile] = useState(() =>
    loadUserProfile(initialRoom.roleParam || initialCloud.roleParam)
  );
  const [roomCode, setRoomCode] = useState(initialRoom.roomCode);
  const [quickNameDraft, setQuickNameDraft] = useState('');
  const [mqttConnected, setMqttConnected] = useState(false);

  // Optional custom Firebase state
  const [cloudUrl, setCloudUrl] = useState(initialCloud.cloudUrl || '');
  const [fbConnected, setFbConnected] = useState(false);

  const [onlineUsers, setOnlineUsers] = useState([]);
  const [activityList, setActivityList] = useState([]);
  const [unreadActivity, setUnreadActivity] = useState(0);
  const [liveToast, setLiveToast] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());

  // View state
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'table'
  );
  const [activeDay, setActiveDay] = useState('lun');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [quickFilter, setQuickFilter] = useState('all');

  // Modals & Drawers
  const [showWeeksModal, setShowWeeksModal] = useState(false);
  const [showCloseWeekModal, setShowCloseWeekModal] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [showCloudModal, setShowCloudModal] = useState(false);
  const [showActivityDrawer, setShowActivityDrawer] = useState(false);
  const [showNotifThemeModal, setShowNotifThemeModal] = useState(false);
  const [showDailyCloseModal, setShowDailyCloseModal] = useState(false);
  const [showBrandModal, setShowBrandModal] = useState(false);
  const [wasteModalState, setWasteModalState] = useState({
    open: false,
    product: null,
    mode: 'merma',
  });
  const [themeId, setThemeId] = useState(() => loadSavedTheme());
  const [notifPrefs, setNotifPrefs] = useState(() => loadNotifPrefs());
  const [notifPermission, setNotifPermission] = useState(() =>
    getNotificationPermissionState()
  );
  const [hideNotifPromptBar, setHideNotifPromptBar] = useState(false);
  const [productModalState, setProductModalState] = useState({
    open: false,
    product: null,
    defaultCategory: 'Condimentos',
  });

  const [showIosBanner, setShowIosBanner] = useState(() => {
    if (typeof window === 'undefined') return false;
    const ua = window.navigator.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isStandalone =
      window.navigator.standalone === true ||
      window.matchMedia('(display-mode: standalone)').matches;
    return isIOS && !isStandalone;
  });

  const [savingStatus, setSavingStatus] = useState('idle');
  const saveTimerRef = useRef(null);
  const mqttClientRef = useRef(null);
  const fbClientRef = useRef(null);
  const latestStateRef = useRef({});
  const toastTimerRef = useRef(null);
  const knownOnlineIdsRef = useRef(new Set());
  const mountedAtRef = useRef(Date.now());
  const notifPrefsRef = useRef(notifPrefs);

  const isAdmin = userProfile?.role !== 'staff';
  const liveConnected = cloudUrl ? fbConnected : mqttConnected;
  const currentTheme = COLOR_THEMES[themeId] || COLOR_THEMES.cw_rojo;

  useEffect(() => {
    notifPrefsRef.current = notifPrefs;
  }, [notifPrefs]);

  // Update Home Screen App Icon Badge whenever unreadActivity changes
  useEffect(() => {
    updateAppIconBadge(unreadActivity);
  }, [unreadActivity]);

  // Listen for Service Worker notification clicks -> jump straight into live view!
  useEffect(() => {
    const handleSwMessage = (event) => {
      if (event.data && event.data.type === 'NOTIFICATION_CLICK') {
        const payload = event.data.data || {};
        setLiveToast(null);
        setUnreadActivity(0);
        if (payload.openAlerts) {
          setViewMode('alerts');
        } else {
          setShowActivityDrawer(true);
        }
      }
    };
    const handleDesktopNotifClick = (event) => {
      const payload = event.detail || {};
      setLiveToast(null);
      setUnreadActivity(0);
      if (payload.openAlerts) {
        setViewMode('alerts');
      } else {
        setShowActivityDrawer(true);
      }
    };
    const handleFocus = () => {
      setNotifPermission(getNotificationPermissionState());
    };
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }
    window.addEventListener('app-notification-click', handleDesktopNotifClick);
    window.addEventListener('focus', handleFocus);
    return () => {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
      window.removeEventListener('app-notification-click', handleDesktopNotifClick);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  // Ensure staff doesn't stay on Admin-only catalog or analytics view, nor on 'inicial' during blind count
  useEffect(() => {
    if (!isAdmin && (viewMode === 'catalog' || viewMode === 'analytics')) {
      setViewMode(
        typeof window !== 'undefined' && window.innerWidth < 768 ? 'mobile' : 'table'
      );
    }
    if (!isAdmin && blindCountMode && activeDay === 'inicial') {
      setActiveDay('lun');
    }
  }, [isAdmin, viewMode, blindCountMode, activeDay]);

  // Keep latest state in a ref for MQTT snapshot publishing
  useEffect(() => {
    latestStateRef.current = {
      categories,
      products,
      weeks,
      activeWeekId,
      adminPin,
      blindCountMode,
      brandConfig,
      activity: activityList,
    };
  }, [
    categories,
    products,
    weeks,
    activeWeekId,
    adminPin,
    blindCountMode,
    brandConfig,
    activityList,
  ]);

  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 4500);
    return () => clearInterval(t);
  }, []);

  const triggerLiveToast = useCallback(
    (act, forceSelf = false) => {
      if (!act) return;
      if (!forceSelf && act.deviceId === userProfile?.deviceId) return;

      setLiveToast(act);
      if (!forceSelf) {
        setUnreadActivity((u) => u + 1);
      }
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setLiveToast(null), 6500);

      const prefs = notifPrefsRef.current || { enabled: true, sound: true };
      if (prefs.sound) {
        playNotificationChime();
      }

      if (prefs.enabled) {
        const isZeroStock =
          act.action === 'count' &&
          (act.value === 0 || act.value === '0') &&
          act.fieldLabel !== '+Entrada' &&
          act.fieldLabel !== 'Pérdida';

        const notifTitle = isZeroStock
          ? `⚠️ ¡AGOTADO! ${act.productName} en 0`
          : act.action === 'join'
          ? `🟢 ${act.user} entró a Country Wings`
          : `🔔 ${act.user} actualizó Cocina`;

        const notifBody = isZeroStock
          ? `${act.user} registró ${act.fieldLabel}: 0. Toca para abrir Alertas y Compras.`
          : act.action === 'join'
          ? `${act.productName} · Toca para abrir el inventario en vivo.`
          : `${act.productName}${
              act.fieldLabel ? ` · ${act.fieldLabel}: ${act.value}` : ''
            } · Toca para entrar a la app.`;

        triggerSystemNotification({
          title: notifTitle,
          body: notifBody,
          tag: isZeroStock ? `agotado-${act.productName}` : 'cw-live',
          data: {
            url: '/',
            openAlerts: isZeroStock,
          },
        });
      }
    },
    [userProfile?.deviceId]
  );

  // Notify when a teammate connects in real time
  useEffect(() => {
    if (!Array.isArray(onlineUsers)) return;
    const gracePassed = Date.now() - mountedAtRef.current > 4000;
    for (const u of onlineUsers) {
      if (!u?.id || u.isSelf) continue;
      if (!knownOnlineIdsRef.current.has(u.id)) {
        knownOnlineIdsRef.current.add(u.id);
        if (gracePassed) {
          triggerLiveToast({
            id: `join-${u.id}-${Date.now()}`,
            user: u.name || 'Compañero',
            role: u.role || 'staff',
            deviceId: u.id,
            action: 'join',
            productName: `Conectado desde ${u.device || 'su celular'}`,
            fieldLabel: '',
            value: '',
            ts: Date.now(),
          });
        }
      }
    }
  }, [onlineUsers, triggerLiveToast]);

  const handleSelectTheme = (nextThemeId) => {
    const saved = saveTheme(nextThemeId);
    setThemeId(saved);
  };

  const handleToggleNotifPref = (patch) => {
    const next = saveNotifPrefs(patch);
    setNotifPrefs(next);
  };

  const handleEnableSystemNotifications = async () => {
    const perm = await requestNotificationPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      const next = saveNotifPrefs({ enabled: true });
      setNotifPrefs(next);
      setHideNotifPromptBar(true);
      triggerLiveToast(
        {
          id: `test-${Date.now()}`,
          user: 'Country Wings · Cocina',
          role: 'admin',
          deviceId: 'system-test',
          action: 'count',
          productName: '¡Notificaciones activadas con éxito!',
          fieldLabel: 'Toca este aviso',
          value: 'Entrar a la App',
          ts: Date.now(),
        },
        true
      );
    }
  };

  const handleSendTestNotification = async () => {
    let perm = getNotificationPermissionState();
    if (perm === 'default') {
      perm = await requestNotificationPermission();
      setNotifPermission(perm);
    }
    triggerLiveToast(
      {
        id: `test-${Date.now()}`,
        user: userProfile?.name || 'Country Wings',
        role: 'admin',
        deviceId: 'system-test',
        action: 'count',
        productName: 'Rib-eye (Prueba en vivo)',
        fieldLabel: 'Conteo',
        value: 12,
        ts: Date.now(),
      },
      true
    );
  };

  // 1. Load initial state from local storage / local Express server
  useEffect(() => {
    (async () => {
      const { state } = await loadInitialAppState();
      setCategories(state.categories || []);
      setProducts(state.products || []);
      setWeeks(state.weeks || []);
      setActiveWeekId(state.activeWeekId || state.weeks?.[0]?.id || null);
      if (state.adminPin) setAdminPin(state.adminPin);
      if (typeof state.blindCountMode === 'boolean') {
        setBlindCountMode(state.blindCountMode);
      }
      if (state.brandConfig && typeof state.brandConfig === 'object') {
        const saved = saveBrandConfigLocal(state.brandConfig);
        setBrandConfig(saved);
      }
      if (Array.isArray(state.activity)) setActivityList(state.activity);
      setLoading(false);
    })();
  }, []);

  // 2. Start Zero-Config Automatic Real-Time MQTT Room (active whenever custom Firebase isn't used)
  useEffect(() => {
    if (loading || cloudUrl) return;

    const mqttRoom = new MqttRoomClient({
      roomCode,
      userProfile,
      getLocalSnapshot: () => latestStateRef.current,
      onConnectionChange: (conn) => setMqttConnected(conn),
      onPresenceChange: (list) => setOnlineUsers(list),
      onRemoteCellOp: (op) => {
        setWeeks((prev) =>
          prev.map((w) => {
            if (w.id !== op.weekId) return w;
            const prevRec = w.records?.[op.productId] || {};
            return {
              ...w,
              records: {
                ...(w.records || {}),
                [op.productId]: {
                  ...prevRec,
                  ...(op.meta || {}),
                  [op.field]: op.value,
                  lastBy: op.by,
                  lastAt: op.ts,
                  lastField: op.field,
                },
              },
            };
          })
        );
        const enrichedLabel =
          op.field === 'perdida' && op.meta?.mermaReason
            ? `Merma (${op.meta.mermaReason})`
            : op.fieldLabel;
        const actEntry = {
          id: `op-${op.ts}-${Math.random().toString(36).slice(2, 5)}`,
          user: op.by || 'Personal',
          role: op.role || 'staff',
          deviceId: op.sender,
          action: 'count',
          productName: op.productName,
          fieldLabel: enrichedLabel,
          value: op.value === null || op.value === undefined ? 'vacío' : op.value,
          ts: op.ts,
        };
        setActivityList((prev) => [actEntry, ...prev.slice(0, 44)]);
        setNowTick(Date.now());
        triggerLiveToast(actEntry);
      },
      onRemoteProductOp: (op) => {
        if (!op.product) return;
        if (op.action === 'create') {
          setProducts((prev) =>
            prev.some((p) => p.id === op.product.id) ? prev : [...prev, op.product]
          );
        } else if (op.action === 'update') {
          setProducts((prev) =>
            prev.map((p) => (p.id === op.product.id ? { ...p, ...op.product } : p))
          );
        } else if (op.action === 'delete') {
          setProducts((prev) =>
            prev.map((p) =>
              p.id === op.product.id ? { ...p, active: false } : p
            )
          );
        } else if (op.action === 'restore') {
          setProducts((prev) =>
            prev.map((p) =>
              p.id === op.product.id ? { ...p, active: true } : p
            )
          );
        }
        const actEntry = {
          id: `prodop-${op.ts}-${Math.random().toString(36).slice(2, 5)}`,
          user: op.by || 'Admin',
          role: op.role || 'admin',
          deviceId: op.sender,
          action: 'bulk',
          productName: op.summary || `Actualizó producto ${op.product.name || ''}`,
          fieldLabel: '',
          value: '',
          ts: op.ts,
        };
        setActivityList((prev) => [actEntry, ...prev.slice(0, 44)]);
        setNowTick(Date.now());
        triggerLiveToast(actEntry);
      },
      onRemoteSnapshot: (unpacked) => {
        let localHadUnsyncedRecords = false;

        if (Array.isArray(unpacked.products) && unpacked.products.length > 0) {
          setProducts((prev) => {
            const incomingIds = new Set(unpacked.products.map((p) => p.id));
            const localCustom = prev.filter((p) => !incomingIds.has(p.id));
            if (localCustom.length > 0) localHadUnsyncedRecords = true;
            return [...unpacked.products, ...localCustom];
          });
        }
        if (Array.isArray(unpacked.weeks) && unpacked.weeks.length > 0) {
          setWeeks((prev) => {
            const prevMap = new Map(prev.map((w) => [w.id, w]));
            const merged = unpacked.weeks.map((rw) => {
              const lw = prevMap.get(rw.id);
              if (!lw || !lw.records) return rw;
              const combinedRecs = { ...(rw.records || {}) };
              for (const [pid, lrec] of Object.entries(lw.records)) {
                const rrec = combinedRecs[pid];
                if (!rrec) {
                  combinedRecs[pid] = lrec;
                  localHadUnsyncedRecords = true;
                } else if ((lrec.lastAt || 0) > (rrec.lastAt || 0)) {
                  combinedRecs[pid] = lrec;
                  localHadUnsyncedRecords = true;
                }
              }
              return { ...rw, records: combinedRecs };
            });
            // Keep any extra local historical weeks not present in remote yet
            const mergedIds = new Set(merged.map((w) => w.id));
            for (const lw of prev) {
              if (!mergedIds.has(lw.id)) {
                merged.push(lw);
                localHadUnsyncedRecords = true;
              }
            }
            return merged;
          });
        }
        if (unpacked.activeWeekId) {
          setActiveWeekId(unpacked.activeWeekId);
        }
        if (unpacked.adminPin !== undefined) {
          setAdminPin(unpacked.adminPin);
        }
        if (typeof unpacked.blindCountMode === 'boolean') {
          setBlindCountMode(unpacked.blindCountMode);
        }
        if (unpacked.brandConfig && typeof unpacked.brandConfig === 'object') {
          setBrandConfig((prev) => {
            const mergedBrand = {
              ...prev,
              ...unpacked.brandConfig,
              customLogoDataUrl:
                unpacked.brandConfig.customLogoDataUrl ||
                prev.customLogoDataUrl ||
                '',
            };
            saveBrandConfigLocal(mergedBrand);
            return mergedBrand;
          });
        }
        if (Array.isArray(unpacked.activity) && unpacked.activity.length > 0) {
          setActivityList(unpacked.activity);
        }
        setNowTick(Date.now());

        if (localHadUnsyncedRecords) {
          setTimeout(() => {
            mqttClientRef.current?.scheduleSnapshotPublish(Date.now());
          }, 300);
        }
      },
    });

    mqttClientRef.current = mqttRoom;
    mqttRoom.start();

    return () => {
      mqttRoom.stop();
      mqttClientRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, roomCode, cloudUrl]);

  // 3. Optional Custom Firebase Realtime DB mode (if user pasted a Firebase URL)
  useEffect(() => {
    if (loading || !cloudUrl) return;

    const client = new RealtimeCloudClient({
      dbUrl: cloudUrl,
      userProfile,
      initialLocalState: latestStateRef.current,
      onConnectionChange: (c) => setFbConnected(c),
      onSyncState: (incoming) => {
        if (Array.isArray(incoming.categories) && incoming.categories.length > 0) {
          setCategories(incoming.categories);
        }
        if (Array.isArray(incoming.products) && incoming.products.length > 0) {
          setProducts(incoming.products);
        }
        if (Array.isArray(incoming.weeks) && incoming.weeks.length > 0) {
          setWeeks(incoming.weeks);
        }
        if (incoming.activeWeekId) setActiveWeekId(incoming.activeWeekId);
        if (incoming.adminPin !== undefined) setAdminPin(incoming.adminPin);
        setNowTick(Date.now());
      },
      onActivity: (list) => {
        setActivityList(list);
        if (list[0]) triggerLiveToast(list[0]);
      },
      onPresence: (online) => setOnlineUsers(online),
    });

    fbClientRef.current = client;
    client.start().catch(() => {});

    return () => {
      client.stop();
      fbClientRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, cloudUrl]);

  // Persist state locally for instant offline support
  useEffect(() => {
    if (loading) return;
    writeLocalState({
      categories,
      products,
      weeks,
      activeWeekId,
      adminPin,
      blindCountMode,
      brandConfig,
      activity: activityList,
    });
  }, [
    categories,
    products,
    weeks,
    activeWeekId,
    adminPin,
    blindCountMode,
    brandConfig,
    activityList,
    loading,
  ]);

  const handleUpdateUserProfile = (patch) => {
    const next = saveUserProfile(patch);
    setUserProfile(next);
    mqttClientRef.current?.updateUserProfile(next);
    fbClientRef.current?.updateUserProfile(next);
  };

  const handleQuickSwitchAdmin = () => {
    if (!adminPin) {
      handleUpdateUserProfile({ role: 'admin' });
      return;
    }
    const entered = window.prompt('Ingresa el PIN de Administrador:');
    if (entered === null) return;
    if (entered.trim() === adminPin) {
      handleUpdateUserProfile({ role: 'admin' });
    } else {
      window.alert('PIN incorrecto.');
    }
  };

  const handleChangeRoomCode = (newCode) => {
    const clean = saveRoomCode(newCode);
    setRoomCode(clean);
  };

  const handleConnectCloudUrl = async (normalizedUrl) => {
    saveCloudUrl(normalizedUrl);
    setCloudUrl(normalizedUrl);
  };

  const handleDisconnectCloud = () => {
    saveCloudUrl('');
    setCloudUrl('');
    setFbConnected(false);
  };

  const pushSnapshotSoon = () => {
    setTimeout(() => {
      mqttClientRef.current?.scheduleSnapshotPublish(Date.now());
    }, 60);
  };

  const handleSaveAdminPin = async (newPin) => {
    setAdminPin(newPin);
    pushSnapshotSoon();
    if (fbClientRef.current) {
      await fbClientRef.current.updateMeta({ adminPin: newPin });
    } else if (isBackendConnected()) {
      await fetchWithTimeout('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminPin: newPin }),
      }).catch(() => {});
    }
  };

  const handleToggleBlindCountMode = async (nextVal) => {
    const val = Boolean(nextVal);
    setBlindCountMode(val);
    pushSnapshotSoon();
    if (fbClientRef.current) {
      await fbClientRef.current.updateMeta({ blindCountMode: val });
    } else if (isBackendConnected()) {
      await fetchWithTimeout('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ blindCountMode: val }),
      }).catch(() => {});
    }
  };

  const handleSaveBrandConfig = async (nextBrand) => {
    const saved = saveBrandConfigLocal(nextBrand);
    setBrandConfig(saved);
    if (typeof document !== 'undefined' && saved.businessName) {
      document.title = saved.businessName;
    }
    pushSnapshotSoon();
    if (isBackendConnected()) {
      await fetchWithTimeout('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brandConfig: saved }),
      }).catch(() => {});
    }
  };

  const activeWeek = useMemo(
    () => weeks.find((w) => w.id === activeWeekId) || weeks[0] || null,
    [weeks, activeWeekId]
  );

  const records = useMemo(() => activeWeek?.records || {}, [activeWeek]);
  const isWeekClosed = activeWeek?.status === 'closed';

  const activeProducts = useMemo(
    () =>
      products
        .filter((p) => p.active !== false)
        .sort((a, b) => (a.order || 0) - (b.order || 0)),
    [products]
  );

  const stats = useMemo(() => {
    let countedActiveDay = 0;
    let countedAny = 0;
    let totalVenta = 0;
    let totalPerdida = 0;
    let totalEntradas = 0;
    let outCount = 0;
    let lowCount = 0;
    let priorityCount = 0;
    let criticalTotal = 0;
    let criticalCountedToday = 0;
    const byCategory = {};

    for (const p of activeProducts) {
      byCategory[p.category] = (byCategory[p.category] || 0) + 1;
      if (p.highlight) priorityCount++;
      const isCrit = isCriticalDailyProduct(p);
      if (isCrit) criticalTotal++;

      const rec = records[p.id] || {};
      if (isNum(rec[activeDay])) {
        countedActiveDay++;
        if (isCrit) criticalCountedToday++;
      }

      const m = computeRowMetrics(rec, p);
      if (m.inventarioFinal !== null) countedAny++;
      if (m.venta !== null) totalVenta = round2(totalVenta + m.venta);
      if (m.perdidaVal) totalPerdida = round2(totalPerdida + m.perdidaVal);
      if (m.entradasVal) totalEntradas = round2(totalEntradas + m.entradasVal);

      if (m.stockStatus === 'out') outCount++;
      else if (m.stockStatus === 'low') lowCount++;
    }

    return {
      totalProducts: activeProducts.length,
      countedActiveDay,
      countedAny,
      totalVenta,
      totalPerdida,
      totalEntradas,
      outCount,
      lowCount,
      priorityCount,
      criticalTotal,
      criticalCountedToday,
      byCategory,
    };
  }, [activeProducts, records, activeDay]);

  const groupedProducts = useMemo(() => {
    const q = normalizeText(searchQuery.trim());

    const filtered = activeProducts.filter((p) => {
      if (selectedCategory !== 'ALL' && p.category !== selectedCategory) return false;
      if (q && !normalizeText(p.name).includes(q)) return false;
      const rec = records[p.id] || {};
      if (quickFilter === 'critical' && !isCriticalDailyProduct(p)) return false;
      if (quickFilter === 'priority' && !p.highlight) return false;
      if (quickFilter === 'pending_today' && isNum(rec[activeDay])) return false;
      if (quickFilter === 'low_stock') {
        const m = computeRowMetrics(rec, p);
        if (m.stockStatus !== 'out' && m.stockStatus !== 'low') return false;
      }
      return true;
    });

    const groups = [];
    for (const cat of categories) {
      const items = filtered.filter((p) => p.category === cat.id);
      if (items.length > 0) groups.push({ category: cat, items });
    }
    return groups;
  }, [
    activeProducts,
    categories,
    selectedCategory,
    searchQuery,
    quickFilter,
    records,
    activeDay,
  ]);

  const markSavedSoon = () => {
    setSavingStatus('saved');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => setSavingStatus('idle'), 1300);
  };

  const logBulkActivityLocal = (summaryLabel) => {
    const now = Date.now();
    setActivityList((prev) => [
      {
        id: `bulk-${now}-${Math.random().toString(36).slice(2, 5)}`,
        user: userProfile?.name || 'Admin',
        deviceId: userProfile?.deviceId,
        action: 'bulk',
        productName: summaryLabel,
        fieldLabel: '',
        value: '',
        ts: now,
      },
      ...prev.slice(0, 44),
    ]);
  };

  // Single cell update: optimistic + instant MQTT broadcast + optional Firebase/Express
  const handleUpdateField = useCallback(
    async (productId, field, value, productNameOverride, meta = null) => {
      if (!activeWeek || activeWeek.status === 'closed') return;

      const actorName = userProfile?.name || 'Personal';
      const now = Date.now();
      const prodObj = products.find((p) => p.id === productId);
      const productName = productNameOverride || prodObj?.name || productId;
      const baseLabel = FIELD_LABELS[field] || field;
      const fieldLabel =
        field === 'perdida' && meta?.mermaReason
          ? `Merma (${meta.mermaReason})`
          : baseLabel;

      setWeeks((prev) =>
        prev.map((w) => {
          if (w.id !== activeWeek.id) return w;
          const prevRec = w.records?.[productId] || {};
          return {
            ...w,
            records: {
              ...(w.records || {}),
              [productId]: {
                ...prevRec,
                ...(meta || {}),
                [field]: value,
                lastBy: actorName,
                lastAt: now,
                lastField: field,
              },
            },
          };
        })
      );

      setActivityList((prev) => [
        {
          id: `act-${now}-${Math.random().toString(36).slice(2, 5)}`,
          user: actorName,
          role: userProfile?.role || 'staff',
          deviceId: userProfile?.deviceId,
          action: 'count',
          productName,
          fieldLabel,
          value: value === null || value === undefined ? 'vacío' : value,
          ts: now,
        },
        ...prev.slice(0, 44),
      ]);

      // 1. Broadcast over zero-config MQTT room immediately
      mqttClientRef.current?.broadcastCellOp({
        weekId: activeWeek.id,
        productId,
        productName,
        field,
        fieldLabel: baseLabel,
        value,
        meta,
      });

      // 2. Also sync to Firebase if configured
      if (fbClientRef.current) {
        setSavingStatus('saving');
        await fbClientRef.current
          .updateCell({
            weekId: activeWeek.id,
            productId,
            productName,
            field,
            fieldLabel,
            value,
          })
          .catch(() => {});
        markSavedSoon();
        return;
      }

      // 3. Also sync to local Express DB if running in Arena
      if (isBackendConnected()) {
        fetchWithTimeout(
          `/api/weeks/${activeWeek.id}/record/${productId}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...(meta || {}),
              [field]: value,
              updatedBy: actorName,
              role: userProfile?.role,
              deviceId: userProfile?.deviceId,
              fieldLabel,
            }),
          },
          2000
        ).catch(() => {});
      }
      markSavedSoon();
    },
    [activeWeek, userProfile, products]
  );

  // Update multiple record fields from ProductModal
  const handleUpdateRecordFields = async (productId, patchObj, productNameOverride) => {
    for (const [field, val] of Object.entries(patchObj)) {
      await handleUpdateField(productId, field, val, productNameOverride);
    }
  };

  const handleCopyPreviousToDay = async (dayKey, dayLabel) => {
    if (!activeWeek || activeWeek.status === 'closed') return;
    const updates = {};
    let count = 0;

    for (const prod of activeProducts) {
      const rec = records[prod.id] || {};
      if (!isNum(rec[dayKey])) {
        const prev = getPrevCountForField(rec, dayKey);
        if (prev) {
          updates[prod.id] = { [dayKey]: prev.value };
          count++;
        }
      }
    }

    if (count === 0) {
      window.alert(
        `No hay conteos previos para copiar a los espacios vacíos de ${dayLabel}.`
      );
      return;
    }

    if (
      !window.confirm(
        `¿Copiar el conteo anterior en los ${count} productos aún vacíos de ${dayLabel}?`
      )
    ) {
      return;
    }

    const actorName = userProfile?.name || 'Personal';
    const now = Date.now();

    setWeeks((prev) =>
      prev.map((w) => {
        if (w.id !== activeWeek.id) return w;
        const nextRecs = { ...(w.records || {}) };
        for (const [pid, patch] of Object.entries(updates)) {
          nextRecs[pid] = {
            ...(nextRecs[pid] || {}),
            ...patch,
            lastBy: actorName,
            lastAt: now,
          };
        }
        return { ...w, records: nextRecs };
      })
    );

    const summaryLabel = `Copió conteo anterior a ${count} productos en ${dayLabel}`;
    logBulkActivityLocal(summaryLabel);
    pushSnapshotSoon();

    if (fbClientRef.current) {
      await fbClientRef.current.bulkUpdateRecords({
        weekId: activeWeek.id,
        updates,
        replaceAll: false,
        summaryLabel,
      });
    } else if (isBackendConnected()) {
      await fetchWithTimeout(`/api/weeks/${activeWeek.id}/bulk-records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates, updatedBy: actorName, summaryLabel }),
      }).catch(() => {});
    }
    markSavedSoon();
  };

  const handleLoadDemo = async () => {
    if (!activeWeek || activeWeek.status === 'closed') return;

    const findId = (substr) =>
      activeProducts.find((p) =>
        normalizeText(p.name).includes(normalizeText(substr))
      )?.id;

    const sampleRows = [
      { match: 'Romero', rec: { inicial: 8, lun: 7, mar: 6, mie: 4 } },
      { match: 'Pimienta', rec: { inicial: 10, lun: 8, mar: 7, mie: 5 } },
      { match: 'Consome de pollo', rec: { inicial: 15, lun: 12, mar: 9, mie: 6 } },
      { match: 'Queso chedar', rec: { inicial: 12, lun: 9, mar: 5, mie: 2 } },
      { match: 'Queso mozzarella', rec: { inicial: 18, lun: 14, mar: 9, mie: 3 } },
      { match: 'Salsa barbacoa', rec: { inicial: 10, lun: 8, mar: 5, mie: 2 } },
      { match: 'Aceite de oliva', rec: { inicial: 6, lun: 5, mar: 3, mie: 2 } },
      { match: 'Torta para hamburguesa', rec: { inicial: 30, lun: 22, mar: 14, mie: 5, perdida: 1 } },
      { match: 'Pan para hamburguesa', rec: { inicial: 36, lun: 26, mar: 16, mie: 6, perdida: 2 } },
      { match: 'Rib-eye', rec: { inicial: 14, lun: 11, mar: 7, mie: 3 } },
      { match: 'Puyaso', rec: { inicial: 16, lun: 12, mar: 8, mie: 2 } },
      { match: 'Churrasco', rec: { inicial: 20, lun: 15, mar: 10, mie: 4 } },
      { match: 'Camaron grade', rec: { inicial: 12, lun: 9, mar: 5, mie: 1 } },
      { match: 'Salmon', rec: { inicial: 10, lun: 7, mar: 4, mie: 2 } },
      { match: 'Tomate', rec: { inicial: 40, lun: 30, mar: 18, mie: 8, perdida: 2 } },
      { match: 'Lechuga', rec: { inicial: 15, lun: 11, mar: 6, mie: 2, perdida: 1 } },
      { match: 'Papa en bolsa', rec: { inicial: 20, lun: 15, mar: 19, mie: 12, entradas: 10 } },
      { match: 'Tortilla de baleada', rec: { inicial: 50, lun: 35, mar: 20, mie: 5 } },
    ];

    const updates = {};
    for (const s of sampleRows) {
      const id = findId(s.match);
      if (id) updates[id] = s.rec;
    }

    setWeeks((prev) =>
      prev.map((w) => {
        if (w.id !== activeWeek.id) return w;
        return { ...w, records: { ...(w.records || {}), ...updates } };
      })
    );

    logBulkActivityLocal('Cargó datos de ejemplo');
    pushSnapshotSoon();

    if (fbClientRef.current) {
      await fbClientRef.current.bulkUpdateRecords({
        weekId: activeWeek.id,
        updates,
        replaceAll: false,
        summaryLabel: 'Cargó datos de ejemplo',
      });
    } else if (isBackendConnected()) {
      await fetchWithTimeout(`/api/weeks/${activeWeek.id}/bulk-records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updates,
          updatedBy: userProfile?.name || 'Admin',
          summaryLabel: 'Cargó datos de ejemplo',
        }),
      }).catch(() => {});
    }
    markSavedSoon();
  };

  const handleClearWeek = async () => {
    if (!isAdmin || !activeWeek || activeWeek.status === 'closed') return;
    if (
      !window.confirm(
        `¿Vaciar todos los conteos capturados en la semana "${activeWeek.dateLabel}"?`
      )
    ) {
      return;
    }

    setWeeks((prev) =>
      prev.map((w) => (w.id === activeWeek.id ? { ...w, records: {} } : w))
    );
    logBulkActivityLocal('Vació los conteos de la semana');
    pushSnapshotSoon();

    if (fbClientRef.current) {
      await fbClientRef.current.bulkUpdateRecords({
        weekId: activeWeek.id,
        updates: {},
        replaceAll: true,
        summaryLabel: 'Vació los conteos de la semana',
      });
    } else if (isBackendConnected()) {
      await fetchWithTimeout(`/api/weeks/${activeWeek.id}/bulk-records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updates: {},
          replaceAll: true,
          updatedBy: userProfile?.name || 'Admin',
          summaryLabel: 'Vació los conteos de la semana',
        }),
      }).catch(() => {});
    }
    markSavedSoon();
  };

  const handleSelectWeek = async (weekId) => {
    setActiveWeekId(weekId);
    pushSnapshotSoon();
    if (fbClientRef.current) {
      await fbClientRef.current.updateMeta({ activeWeekId: weekId });
    } else if (isBackendConnected()) {
      await fetchWithTimeout('/api/active-week', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekId }),
      }).catch(() => {});
    }
  };

  const handleCloseAndNextWeek = async (payload) => {
    const src = weeks.find((w) => w.id === payload.sourceWeekId) || activeWeek;
    const newRecords = {};
    if (payload.carryOver && src?.records) {
      for (const prod of activeProducts) {
        const rec = src.records[prod.id];
        if (!rec) continue;
        const m = computeRowMetrics(rec, prod);
        if (m.inventarioFinal !== null) {
          newRecords[prod.id] = {
            inicial: m.inventarioFinal,
            lastBy: userProfile?.name || 'Admin',
            lastAt: Date.now(),
          };
        }
      }
    }
    const newWeek = {
      id: `week-${payload.nextStartDate}-${Date.now().toString(36).slice(-4)}`,
      startDate: payload.nextStartDate,
      dateLabel:
        payload.nextDateLabel || formatSpanishDateLabel(payload.nextStartDate),
      status: 'open',
      notes: '',
      createdAt: new Date().toISOString(),
      records: newRecords,
    };

    setWeeks((prev) => [
      newWeek,
      ...prev.map((w) =>
        w.id === src.id && payload.closeSource ? { ...w, status: 'closed' } : w
      ),
    ]);
    setActiveWeekId(newWeek.id);
    setActiveDay('lun');
    logBulkActivityLocal(`Cerró semana e inició ${newWeek.dateLabel}`);
    pushSnapshotSoon();

    if (fbClientRef.current) {
      if (payload.closeSource && src) {
        await fbClientRef.current.updateWeekMeta(src.id, { status: 'closed' });
      }
      await fbClientRef.current.saveWeek(newWeek);
      await fbClientRef.current.updateMeta({ activeWeekId: newWeek.id });
    } else if (isBackendConnected()) {
      await fetchWithTimeout('/api/weeks/close-and-next', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          updatedBy: userProfile?.name || 'Admin',
        }),
      }).catch(() => {});
    }
  };

  const handleCreateBlankWeek = async ({ startDate, dateLabel }) => {
    const nw = {
      id: `week-${startDate}-${Date.now().toString(36).slice(-4)}`,
      startDate,
      dateLabel: dateLabel || formatSpanishDateLabel(startDate),
      status: 'open',
      notes: '',
      createdAt: new Date().toISOString(),
      records: {},
    };
    setWeeks((prev) => [nw, ...prev]);
    setActiveWeekId(nw.id);
    pushSnapshotSoon();

    if (fbClientRef.current) {
      await fbClientRef.current.saveWeek(nw);
      await fbClientRef.current.updateMeta({ activeWeekId: nw.id });
    } else if (isBackendConnected()) {
      await fetchWithTimeout('/api/weeks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startDate, dateLabel }),
      }).catch(() => {});
    }
  };

  const handleToggleLockWeek = async (weekId, nextStatus) => {
    setWeeks((prev) =>
      prev.map((w) => (w.id === weekId ? { ...w, status: nextStatus } : w))
    );
    pushSnapshotSoon();
    if (fbClientRef.current) {
      await fbClientRef.current.updateWeekMeta(weekId, { status: nextStatus });
    } else if (isBackendConnected()) {
      await fetchWithTimeout(`/api/weeks/${weekId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      }).catch(() => {});
    }
  };

  const handleUpdateWeekDate = async (weekId, newStartDate) => {
    const label = formatSpanishDateLabel(newStartDate);
    setWeeks((prev) =>
      prev.map((w) =>
        w.id === weekId ? { ...w, startDate: newStartDate, dateLabel: label } : w
      )
    );
    pushSnapshotSoon();
    if (fbClientRef.current) {
      await fbClientRef.current.updateWeekMeta(weekId, {
        startDate: newStartDate,
        dateLabel: label,
      });
    } else if (isBackendConnected()) {
      await fetchWithTimeout(`/api/weeks/${weekId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startDate: newStartDate, dateLabel: label }),
      }).catch(() => {});
    }
  };

  const handleDeleteWeek = async (weekId) => {
    const remaining = weeks.filter((w) => w.id !== weekId);
    const nextAct = remaining.some((w) => w.id === activeWeekId)
      ? activeWeekId
      : remaining[0]?.id;

    setWeeks(remaining);
    if (nextAct) setActiveWeekId(nextAct);
    pushSnapshotSoon();

    if (fbClientRef.current) {
      await fbClientRef.current.deleteWeek(weekId);
      if (nextAct) await fbClientRef.current.updateMeta({ activeWeekId: nextAct });
    } else if (isBackendConnected()) {
      await fetchWithTimeout(`/api/weeks/${weekId}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
  };

  // Create or Edit Product (Admin)
  const handleSaveProduct = async (prodData) => {
    if (prodData.id) {
      const existing = products.find((p) => p.id === prodData.id) || {};
      const updatedProd = { ...existing, ...prodData };
      setProducts((prev) =>
        prev.map((p) => (p.id === prodData.id ? updatedProd : p))
      );

      const summary = `Editó producto: ${updatedProd.name} (${updatedProd.unit})`;
      logBulkActivityLocal(summary);
      mqttClientRef.current?.broadcastProductOp({
        action: 'update',
        product: updatedProd,
        summary,
      });

      if (fbClientRef.current) {
        await fbClientRef.current.updateProduct(prodData.id, prodData);
      } else if (isBackendConnected()) {
        await fetchWithTimeout(`/api/products/${prodData.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(prodData),
        }).catch(() => {});
      }
      markSavedSoon();
      return updatedProd;
    } else {
      const maxOrder = products.reduce((m, p) => Math.max(m, p.order || 0), 0);
      const newProd = {
        id: `prod-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        order: maxOrder + 1,
        ...prodData,
        active: true,
      };
      setProducts((prev) => [...prev, newProd]);

      const summary = `Agregó nuevo producto: ${newProd.name} (${newProd.unit})`;
      logBulkActivityLocal(summary);
      mqttClientRef.current?.broadcastProductOp({
        action: 'create',
        product: newProd,
        summary,
      });

      if (fbClientRef.current) {
        await fbClientRef.current.saveProduct(newProd);
      } else if (isBackendConnected()) {
        await fetchWithTimeout('/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newProd),
        }).catch(() => {});
      }
      markSavedSoon();
      return newProd;
    }
  };

  const handleDeleteProduct = async (productId) => {
    const target = products.find((p) => p.id === productId);
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, active: false } : p))
    );
    const summary = `Ocultó producto: ${target?.name || productId}`;
    logBulkActivityLocal(summary);
    mqttClientRef.current?.broadcastProductOp({
      action: 'delete',
      product: { id: productId, name: target?.name },
      summary,
    });

    if (fbClientRef.current) {
      await fbClientRef.current.updateProduct(productId, { active: false });
    } else if (isBackendConnected()) {
      await fetchWithTimeout(`/api/products/${productId}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
    markSavedSoon();
  };

  const handleRestoreProduct = async (productId) => {
    const target = products.find((p) => p.id === productId);
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, active: true } : p))
    );
    const summary = `Restauró producto: ${target?.name || productId}`;
    logBulkActivityLocal(summary);
    mqttClientRef.current?.broadcastProductOp({
      action: 'restore',
      product: { id: productId, name: target?.name },
      summary,
    });

    if (fbClientRef.current) {
      await fbClientRef.current.updateProduct(productId, { active: true });
    } else if (isBackendConnected()) {
      await fetchWithTimeout(`/api/products/${productId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: true }),
      }).catch(() => {});
    }
    markSavedSoon();
  };

  const handleUpdateProductMinStock = async (productId, minStock) => {
    const existing = products.find((p) => p.id === productId);
    if (!existing) return;
    await handleSaveProduct({ ...existing, minStock });
  };

  const handleUpdateProductFields = async (productId, patch) => {
    const existing = products.find((p) => p.id === productId);
    if (!existing) return;
    await handleSaveProduct({ ...existing, ...patch });
  };

  const handleToggleCriticalDaily = async (prod) => {
    const nextCrit = !isCriticalDailyProduct(prod);
    await handleUpdateProductFields(prod.id, { criticalDaily: nextCrit });
  };

  const handleOpenWasteEntry = (prod, mode = 'merma') => {
    setWasteModalState({ open: true, product: prod, mode });
  };

  const handleExportExcel = async (targetWeek = activeWeek) => {
    if (!targetWeek) return;
    await downloadOrShareExcelOnDevice({
      week: targetWeek,
      products,
      categories,
    });
  };

  const handleDownloadBackupJson = () => {
    const payload = JSON.stringify(
      {
        categories,
        products,
        weeks,
        activeWeekId,
        adminPin,
        updatedAt: new Date().toISOString(),
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'respaldo_inventario_cocina.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const handleImportBackupJson = async (file) => {
    try {
      const lowerName = String(file?.name || '').toLowerCase();

      // Case 1: Excel (.xlsx) exported from previous project or template
      if (lowerName.endsWith('.xlsx')) {
        if (!activeWeek) return;
        const { importedRecords, newProducts, matchedRows } =
          await parseExcelInventoryFile(file, products, categories);

        if (matchedRows === 0 && newProducts.length === 0) {
          window.alert(
            'No se encontraron conteos registrados dentro de ese archivo Excel.'
          );
          return;
        }

        if (newProducts.length > 0) {
          setProducts((prev) => [...prev, ...newProducts]);
        }

        setWeeks((prev) =>
          prev.map((w) =>
            w.id === activeWeek.id
              ? {
                  ...w,
                  records: {
                    ...(w.records || {}),
                    ...importedRecords,
                  },
                }
              : w
          )
        );

        const summary = `Importó ${matchedRows} productos desde Excel (${file.name})`;
        logBulkActivityLocal(summary);
        pushSnapshotSoon();

        if (fbClientRef.current) {
          for (const np of newProducts) {
            await fbClientRef.current.saveProduct(np);
          }
          await fbClientRef.current.bulkUpdateRecords({
            weekId: activeWeek.id,
            updates: importedRecords,
            replaceAll: false,
            summaryLabel: summary,
          });
        } else if (isBackendConnected()) {
          for (const np of newProducts) {
            await fetchWithTimeout('/api/products', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(np),
            }).catch(() => {});
          }
          await fetchWithTimeout(`/api/weeks/${activeWeek.id}/bulk-records`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              updates: importedRecords,
              updatedBy: userProfile?.name || 'Admin',
              summaryLabel: summary,
            }),
          }).catch(() => {});
        }
        window.alert(
          `¡Listo! Se importaron ${matchedRows} productos con sus conteos y ventas desde tu Excel y se sincronizaron en vivo.`
        );
        return;
      }

      // Case 2: JSON full backup (.json)
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed?.products) || !Array.isArray(parsed?.weeks)) {
        window.alert(
          'El archivo seleccionado no es un Excel (.xlsx) ni un respaldo (.json) válido.'
        );
        return;
      }
      setCategories(parsed.categories || categories);
      setProducts(parsed.products);
      setWeeks(parsed.weeks);
      setActiveWeekId(parsed.activeWeekId || parsed.weeks[0]?.id);
      logBulkActivityLocal('Restauró respaldo completo (.json)');
      pushSnapshotSoon();
      if (fbClientRef.current) {
        await fbClientRef.current.replaceFullState(parsed);
      } else if (isBackendConnected()) {
        await fetchWithTimeout('/api/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsed),
        }).catch(() => {});
      }
      window.alert('¡Respaldo restaurado y sincronizado en vivo correctamente!');
    } catch {
      window.alert(
        'Error al leer el archivo. Asegúrate de subir tu archivo .xlsx de Excel o el respaldo .json.'
      );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0A0A0C]">
        <div className="text-center space-y-3">
          <div className="w-24 h-24 rounded-full bg-black ring-2 ring-red-500 shadow-2xl overflow-hidden mx-auto">
            <img
              src={logoRound}
              alt="Country Wings"
              className="w-full h-full object-cover rounded-full"
            />
          </div>
          <p className="text-sm font-extrabold text-red-500 tracking-wide">
            Country Wings · Cocina
          </p>
          <p className="text-xs text-stone-400">Cargando inventario en vivo...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${currentTheme.pageBg} ios-safe-bottom transition-colors`}>
      <HeaderBar
        activeWeek={activeWeek}
        viewMode={viewMode}
        setViewMode={setViewMode}
        alertCount={stats.outCount + stats.lowCount}
        savingStatus={savingStatus}
        userProfile={userProfile}
        cloudConnected={liveConnected}
        cloudConfigured={true}
        onlineCount={onlineUsers.length}
        unreadActivity={unreadActivity}
        themeId={themeId}
        notifActive={notifPermission === 'granted' && notifPrefs.enabled}
        brandConfig={brandConfig}
        blindCountMode={blindCountMode}
        onOpenBrandModal={() => setShowBrandModal(true)}
        onOpenNotifThemeModal={() => setShowNotifThemeModal(true)}
        onOpenDailyCloseModal={() => setShowDailyCloseModal(true)}
        onOpenCloudModal={() => setShowCloudModal(true)}
        onQuickSwitchAdmin={handleQuickSwitchAdmin}
        onOpenActivityDrawer={() => {
          setUnreadActivity(0);
          setShowActivityDrawer(true);
        }}
        onOpenWeeksModal={() => setShowWeeksModal(true)}
        onOpenCloseWeekModal={() => setShowCloseWeekModal(true)}
        onOpenNewProduct={() =>
          setProductModalState({
            open: true,
            product: null,
            defaultCategory:
              selectedCategory !== 'ALL' ? selectedCategory : 'Condimentos',
          })
        }
        onOpenInstallModal={() => setShowInstallModal(true)}
        onExportExcel={() => handleExportExcel(activeWeek)}
        onPrint={() => window.print()}
        onToggleWeekLock={() =>
          activeWeek &&
          handleToggleLockWeek(
            activeWeek.id,
            activeWeek.status === 'closed' ? 'open' : 'closed'
          )
        }
      />

      {/* 1-Tap Enable System Notifications Prompt Bar */}
      {notifPermission === 'default' && !hideNotifPromptBar && (
        <div className="no-print bg-[#2A0A0C] text-stone-100 border-b border-red-500/40 px-3.5 py-2">
          <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-red-400 animate-bounce shrink-0" />
              <span>
                <strong className="text-red-300">Avisos en tu pantalla:</strong>{' '}
                Activa las notificaciones para ver cambios al instante y tocar para entrar a la app.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleEnableSystemNotifications}
                className="px-3 py-1 rounded-lg bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-extrabold cursor-pointer shadow-xs"
              >
                🔔 Activar Notificaciones
              </button>
              <button
                type="button"
                onClick={() => setHideNotifPromptBar(true)}
                className="p-1 text-stone-400 hover:text-white cursor-pointer"
                title="Ocultar aviso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {!userProfile?.name && (
        <div className="no-print bg-emerald-50 border-b border-emerald-200 px-3.5 py-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (quickNameDraft.trim()) {
                handleUpdateUserProfile({ name: quickNameDraft.trim() });
              }
            }}
            className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 text-emerald-950 font-medium">
              <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                <strong>¡Hola!</strong> Escribe tu nombre para aparecer en <em>Conectados</em>:
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                required
                value={quickNameDraft}
                onChange={(e) => setQuickNameDraft(e.target.value)}
                placeholder="Ej. Sofía, Carlos, Ana..."
                className="px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white text-stone-900 font-semibold focus:outline-none focus:border-emerald-600"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
              >
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {showIosBanner && (
        <div className="no-print bg-red-100 border-b border-red-300 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-stone-900">
          <button
            type="button"
            onClick={() => setShowInstallModal(true)}
            className="flex items-center gap-2 text-left font-medium cursor-pointer"
          >
            <Share className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>Instálala en tu iPhone:</strong> Toca <strong>Compartir</strong> →{' '}
              <strong>&ldquo;Agregar a pantalla de inicio&rdquo;</strong>.
            </span>
          </button>
          <button
            type="button"
            onClick={() => setShowIosBanner(false)}
            className="p-1 text-stone-500 hover:text-stone-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <StatsBar
        categories={categories}
        stats={stats}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        quickFilter={quickFilter}
        setQuickFilter={setQuickFilter}
        activeDay={activeDay}
        onLoadDemo={handleLoadDemo}
        onClearWeek={handleClearWeek}
        onOpenDailyCloseModal={() => setShowDailyCloseModal(true)}
        isWeekClosed={isWeekClosed}
        isAdmin={isAdmin}
        showFilters={viewMode === 'table' || viewMode === 'mobile'}
      />

      {viewMode === 'table' && (
        <DesktopTableView
          categories={categories}
          groupedProducts={groupedProducts}
          records={records}
          activeDay={activeDay}
          setActiveDay={setActiveDay}
          isWeekClosed={isWeekClosed}
          isAdmin={isAdmin}
          blindCountMode={blindCountMode}
          themeId={themeId}
          nowTick={nowTick}
          onUpdateField={handleUpdateField}
          onCopyPreviousToDay={handleCopyPreviousToDay}
          onEditProduct={(prod) =>
            setProductModalState({
              open: true,
              product: prod,
              defaultCategory: prod.category,
            })
          }
          onAddProductInCategory={(catId) =>
            setProductModalState({
              open: true,
              product: null,
              defaultCategory: catId,
            })
          }
          onToggleCriticalDaily={handleToggleCriticalDaily}
          onOpenWasteEntry={handleOpenWasteEntry}
        />
      )}

      {viewMode === 'mobile' && (
        <MobileCountView
          groupedProducts={groupedProducts}
          records={records}
          activeDay={activeDay}
          setActiveDay={setActiveDay}
          isWeekClosed={isWeekClosed}
          isAdmin={isAdmin}
          blindCountMode={blindCountMode}
          themeId={themeId}
          totalProductsCount={activeProducts.length}
          allProducts={activeProducts}
          onUpdateField={handleUpdateField}
          onCopyPreviousToDay={handleCopyPreviousToDay}
          onEditProduct={(prod) =>
            setProductModalState({
              open: true,
              product: prod,
              defaultCategory: prod.category,
            })
          }
          onAddProductInCategory={(catId) =>
            setProductModalState({
              open: true,
              product: null,
              defaultCategory: catId,
            })
          }
          onToggleCriticalDaily={handleToggleCriticalDaily}
          onOpenWasteEntry={handleOpenWasteEntry}
        />
      )}

      {viewMode === 'alerts' && (
        <AlertsShoppingView
          categories={categories}
          products={activeProducts}
          records={records}
          activeWeek={activeWeek}
          isAdmin={isAdmin}
          brandConfig={brandConfig}
          onUpdateProductFields={handleUpdateProductFields}
          onUpdateProductMinStock={handleUpdateProductMinStock}
          onExportExcel={() => handleExportExcel(activeWeek)}
        />
      )}

      {viewMode === 'analytics' && isAdmin && (
        <ExecutiveAnalyticsView
          products={activeProducts}
          weeks={weeks}
          activeWeek={activeWeek}
          records={records}
          currency={brandConfig?.currency || 'L'}
          blindCountMode={blindCountMode}
          onToggleBlindCountMode={handleToggleBlindCountMode}
          onUpdateField={handleUpdateField}
        />
      )}

      {viewMode === 'catalog' && isAdmin && (
        <CatalogManagerView
          categories={categories}
          allProducts={products}
          records={records}
          isWeekClosed={isWeekClosed}
          onOpenNewProduct={(catId) =>
            setProductModalState({
              open: true,
              product: null,
              defaultCategory: catId || 'Condimentos',
            })
          }
          onEditProduct={(prod) =>
            setProductModalState({
              open: true,
              product: prod,
              defaultCategory: prod.category,
            })
          }
          onQuickSaveProduct={handleSaveProduct}
          onDeleteProduct={handleDeleteProduct}
          onRestoreProduct={handleRestoreProduct}
          onUpdateField={handleUpdateField}
          onImportPreviousData={handleImportBackupJson}
        />
      )}

      {/* Prominent Top-Center Push-Style Notification Banner */}
      {liveToast && (
        <div className="no-print fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[94vw] max-w-md bg-[#0A0A0C]/95 backdrop-blur-md text-white border-2 border-red-500 shadow-[0_12px_40px_rgba(0,0,0,0.65)] rounded-2xl p-3.5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const isZero =
                liveToast.action === 'count' &&
                (liveToast.value === 0 || liveToast.value === '0');
              setLiveToast(null);
              setUnreadActivity(0);
              if (isZero) {
                setViewMode('alerts');
              } else {
                setShowActivityDrawer(true);
              }
            }}
            className="flex-1 flex items-center gap-3 text-left min-w-0 cursor-pointer"
          >
            <div className="relative shrink-0">
              <img
                src={logoRound}
                alt="Country Wings"
                className="w-11 h-11 rounded-full ring-2 ring-red-500 object-cover bg-black"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 ring-2 ring-black" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-red-600 text-white">
                  En Vivo
                </span>
                <span className="font-extrabold text-red-300 text-xs sm:text-sm truncate">
                  {liveToast.action === 'join'
                    ? `${liveToast.user} se conectó`
                    : `${liveToast.user} actualizó`}
                </span>
              </div>
              <div className="text-xs sm:text-sm font-semibold text-white truncate mt-0.5">
                {liveToast.productName}
                {liveToast.fieldLabel
                  ? ` · ${liveToast.fieldLabel}: ${liveToast.value}`
                  : ''}
              </div>
              <div className="inline-flex items-center gap-1 text-[11px] font-bold text-red-400 mt-0.5">
                <span>Toca aquí para ver en la app</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setLiveToast(null)}
            className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
            title="Cerrar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <PrintSheetView
        categories={categories}
        products={activeProducts}
        records={records}
        activeWeek={activeWeek}
        brandConfig={brandConfig}
      />

      <CloseWeekModal
        isOpen={showCloseWeekModal}
        onClose={() => setShowCloseWeekModal(false)}
        activeWeek={activeWeek}
        stats={stats}
        onConfirmCloseAndNext={handleCloseAndNextWeek}
      />

      <WeeksHistoryModal
        isOpen={showWeeksModal}
        onClose={() => setShowWeeksModal(false)}
        weeks={weeks}
        activeWeekId={activeWeek?.id}
        onSelectWeek={handleSelectWeek}
        onCreateBlankWeek={handleCreateBlankWeek}
        onToggleLockWeek={handleToggleLockWeek}
        onDeleteWeek={handleDeleteWeek}
        onUpdateWeekDate={handleUpdateWeekDate}
        onExportWeekExcel={handleExportExcel}
        onDownloadBackupJson={handleDownloadBackupJson}
        onImportBackupJson={handleImportBackupJson}
      />

      <ProductModal
        isOpen={productModalState.open}
        onClose={() =>
          setProductModalState({
            open: false,
            product: null,
            defaultCategory: 'Condimentos',
          })
        }
        product={productModalState.product}
        defaultCategory={productModalState.defaultCategory}
        categories={categories}
        record={
          productModalState.product?.id
            ? records[productModalState.product.id] || {}
            : {}
        }
        isWeekClosed={isWeekClosed}
        onSave={handleSaveProduct}
        onDelete={handleDeleteProduct}
        onUpdateRecordFields={handleUpdateRecordFields}
      />

      <InstallIphoneModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
      />

      <CloudSyncModal
        isOpen={showCloudModal}
        onClose={() => setShowCloudModal(false)}
        userProfile={userProfile}
        onUpdateProfile={handleUpdateUserProfile}
        roomCode={roomCode}
        onChangeRoomCode={handleChangeRoomCode}
        liveConnected={liveConnected}
        onlineUsers={onlineUsers}
        adminPin={adminPin}
        onSaveAdminPin={handleSaveAdminPin}
        cloudUrl={cloudUrl}
        onConnectCloudUrl={handleConnectCloudUrl}
        onDisconnectCloud={handleDisconnectCloud}
      />

      <LiveActivityDrawer
        isOpen={showActivityDrawer}
        onClose={() => setShowActivityDrawer(false)}
        onlineUsers={onlineUsers}
        activityList={activityList}
        onOpenCloudModal={() => setShowCloudModal(true)}
      />

      <NotificationsThemeModal
        isOpen={showNotifThemeModal}
        onClose={() => setShowNotifThemeModal(false)}
        notifPermission={notifPermission}
        notifPrefs={notifPrefs}
        onEnableSystemNotifications={handleEnableSystemNotifications}
        onToggleNotifPref={handleToggleNotifPref}
        onSendTestNotification={handleSendTestNotification}
        themeId={themeId}
        onSelectTheme={handleSelectTheme}
      />

      <WasteEntryModal
        isOpen={wasteModalState.open}
        mode={wasteModalState.mode}
        product={wasteModalState.product}
        record={
          wasteModalState.product?.id
            ? records[wasteModalState.product.id] || {}
            : {}
        }
        userName={userProfile?.name}
        onClose={() =>
          setWasteModalState({ open: false, product: null, mode: 'merma' })
        }
        onConfirm={({ productId, field, value, meta }) =>
          handleUpdateField(
            productId,
            field,
            value,
            wasteModalState.product?.name,
            meta
          )
        }
      />

      <DailyCloseReportModal
        isOpen={showDailyCloseModal}
        onClose={() => setShowDailyCloseModal(false)}
        activeWeek={activeWeek}
        activeDay={activeDay}
        products={activeProducts}
        records={records}
        userProfile={userProfile}
        brandConfig={brandConfig}
      />

      <BrandCustomizerModal
        isOpen={showBrandModal}
        onClose={() => setShowBrandModal(false)}
        brandConfig={brandConfig}
        onSaveBrandConfig={handleSaveBrandConfig}
        blindCountMode={blindCountMode}
        onToggleBlindCountMode={handleToggleBlindCountMode}
        themeId={themeId}
        onSelectTheme={handleSelectTheme}
      />
    </div>
  );
}
