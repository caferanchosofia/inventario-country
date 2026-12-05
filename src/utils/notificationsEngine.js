const NOTIF_PREFS_KEY = 'inventario_cocina_notif_prefs_v1';

export function loadNotifPrefs() {
  try {
    const raw = localStorage.getItem(NOTIF_PREFS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {
    enabled: true,
    sound: true,
  };
}

export function saveNotifPrefs(patch) {
  const next = { ...loadNotifPrefs(), ...patch };
  try {
    localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getBrowserNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

export function isIosSafariNotStandalone() {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isStandalone =
    window.navigator.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)')?.matches;
  return isIOS && !isStandalone;
}

let sharedAudioCtx = null;

export function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const now = sharedAudioCtx.currentTime;

    // Pleasant two-tone golden chime (A5 -> E6)
    const freqs = [880, 1318.5];
    freqs.forEach((f, idx) => {
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.11);

      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.28);

      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.3);
    });
  } catch {
    // ignore audio restrictions
  }
}

export async function requestSystemNotificationPermission() {
  // Warm up audio context on user gesture
  playNotificationChime();

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      saveNotifPrefs({ enabled: true });
      await triggerSystemNotification({
        title: '🔔 Notificaciones Activas — Country Wings',
        body: 'Recibirás avisos aquí cuando el personal capture inventario. Toca cualquier alerta para entrar directo a la app.',
        tag: 'cw-welcome',
      });
    }
    return result;
  } catch {
    return getBrowserNotificationPermission();
  }
}

export async function triggerSystemNotification({
  title,
  body,
  tag = 'inventario-live',
  data = {},
}) {
  const prefs = loadNotifPrefs();
  if (!prefs.enabled) return false;
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const options = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag,
    renotify: true,
    vibrate: [180, 80, 180],
    data: {
      url: window.location.href,
      ...data,
    },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // fallback to window Notification below
  }

  try {
    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus?.();
      n.close?.();
      window.dispatchEvent(new CustomEvent('app-notification-click', { detail: data }));
    };
    return true;
  } catch {
    return false;
  }
}

export function updateAppIconBadge(unreadCount = 0) {
  try {
    if (typeof navigator === 'undefined') return;
    if (unreadCount > 0 && 'setAppBadge' in navigator) {
      navigator.setAppBadge(unreadCount).catch(() => {});
    } else if ('clearAppBadge' in navigator) {
      navigator.clearAppBadge().catch(() => {});
    }
  } catch {
    // ignore
  }
}
