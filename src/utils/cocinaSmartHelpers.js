export const SUPPLIER_PRESETS = [
  { id: 'Carnicería (Cortes)', icon: '🥩', short: 'Carnicería' },
  { id: 'Mariscos y Pescadería', icon: '🦐', short: 'Mariscos' },
  { id: 'Lácteos y Quesos', icon: '🧀', short: 'Lácteos/Quesos' },
  { id: 'Verduras y Mercado', icon: '🥬', short: 'Verduras' },
  { id: 'Abarrotes y Salsas', icon: '🥫', short: 'Abarrotes' },
  { id: 'Panadería', icon: '🍞', short: 'Panadería' },
  { id: 'Limpieza e Higiene', icon: '🧽', short: 'Limpieza' },
  { id: 'Gas e Insumos', icon: '🔥', short: 'Gas' },
];

export const WASTE_REASONS = [
  { id: 'Se dañó / Mal estado', icon: '🦠', short: 'Se dañó', color: '#E11D48' },
  { id: 'Error de cocina / Se quemó', icon: '🍳', short: 'Error cocina', color: '#EA580C' },
  { id: 'Caducó / Vencido', icon: '📅', short: 'Caducó', color: '#D97706' },
  { id: 'Cortesía / Personal', icon: '🍽️', short: 'Cortesía', color: '#7C3AED' },
  { id: 'Accidente / Derrame', icon: '📦', short: 'Accidente', color: '#2563EB' },
  { id: 'Otro motivo', icon: '📝', short: 'Otro', color: '#64748B' },
];

export const CURRENCY_OPTIONS = [
  { id: 'L', label: 'L — Lempiras (Honduras)' },
  { id: '$', label: '$ — Dólares (USD)' },
  { id: 'Q', label: 'Q — Quetzales (Guatemala)' },
  { id: 'C$', label: 'C$ — Córdobas (Nicaragua)' },
  { id: '₡', label: '₡ — Colones (Costa Rica)' },
  { id: 'MX$', label: 'MX$ — Pesos Mexicanos' },
];

export const DEFAULT_BRAND_CONFIG = {
  businessName: 'Country Wings · Cocina',
  businessSubtitle: 'Country Wings',
  currency: 'L',
  customLogoDataUrl: '',
};

const BRAND_STORAGE_KEY = 'country_wings_brand_v1';

export function loadSavedBrandConfig() {
  try {
    const raw = localStorage.getItem(BRAND_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_BRAND_CONFIG, ...parsed };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_BRAND_CONFIG };
}

export function saveBrandConfigLocal(patch) {
  const next = { ...loadSavedBrandConfig(), ...patch };
  try {
    localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function compressLogoFileToDataUrl(file, maxSize = 180) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('Sin archivo'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Error al leer imagen'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagen no válida'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#0A0A0C';
        ctx.fillRect(0, 0, maxSize, maxSize);

        // Center-crop square
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const CRITICAL_KEYWORDS = [
  'tanque de gas',
  'gas anafre',
  'aceite para freidora',
  'huevos',
  'tosino',
];

export function isCriticalDailyProduct(prod) {
  if (!prod) return false;
  if (typeof prod.criticalDaily === 'boolean') {
    return prod.criticalDaily;
  }
  if (
    prod.category === 'Cortes' ||
    prod.category === 'Mariscos' ||
    prod.category === 'Quesos'
  ) {
    return true;
  }
  const lower = String(prod.name || '').toLowerCase();
  return CRITICAL_KEYWORDS.some((kw) => lower.includes(kw));
}

export function getProductSupplier(prod) {
  if (!prod) return 'Abarrotes y Salsas';
  if (prod.supplier && String(prod.supplier).trim()) {
    return String(prod.supplier).trim();
  }
  const lower = String(prod.name || '').toLowerCase();
  if (lower.includes('gas')) return 'Gas e Insumos';
  if (
    lower.includes('leche') ||
    lower.includes('mantequilla') ||
    prod.category === 'Quesos'
  ) {
    return 'Lácteos y Quesos';
  }
  if (
    prod.category === 'Cortes' ||
    lower.includes('tosino') ||
    lower.includes('chorizo') ||
    lower.includes('jamon')
  ) {
    return 'Carnicería (Cortes)';
  }
  if (prod.category === 'Mariscos') return 'Mariscos y Pescadería';
  if (prod.category === 'Verduras') return 'Verduras y Mercado';
  if (prod.category === 'Panes') return 'Panadería';
  if (prod.category === 'Limpieza') return 'Limpieza e Higiene';
  return 'Abarrotes y Salsas';
}

export function getSupplierIcon(supplierName) {
  const found = SUPPLIER_PRESETS.find((s) => s.id === supplierName);
  return found ? found.icon : '🏪';
}

export function getProductUnitCost(prod) {
  const n = Number(prod?.unitCost);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function formatMoney(val, currencySymbol = null) {
  const sym = currencySymbol || loadSavedBrandConfig().currency || 'L';
  const n = Number(val);
  if (!Number.isFinite(n) || n === 0) return `${sym} 0.00`;
  return (
    `${sym} ` +
    n.toLocaleString('es-HN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

const PHONES_STORAGE_KEY = 'country_wings_whatsapp_phones_v1';

export function loadSavedPhones() {
  try {
    const raw = localStorage.getItem(PHONES_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { owner: '', suppliers: {} };
}

export function savePhonesConfig(next) {
  try {
    localStorage.setItem(PHONES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function openWhatsAppWithText(text, rawPhone = '') {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  const normalizedPhone =
    digits.length === 8 ? `504${digits}` : digits.length >= 10 ? digits : '';
  const encoded = encodeURIComponent(text);
  const url = normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
