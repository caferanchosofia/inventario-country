export const DAYS = [
  { key: 'lun', short: 'Lu', mobile: 'Lu', full: 'Lunes' },
  { key: 'mar', short: 'Ma', mobile: 'Ma', full: 'Martes' },
  { key: 'mie', short: 'Mie', mobile: 'Mié', full: 'Miércoles' },
  { key: 'jue', short: 'Ju', mobile: 'Jue', full: 'Jueves' },
  { key: 'vie', short: 'Vie', mobile: 'Vie', full: 'Viernes' },
  { key: 'sab', short: 'Sab', mobile: 'Sáb', full: 'Sábado' },
  { key: 'dom', short: 'Do', mobile: 'Dom', full: 'Domingo' },
];

export function isNum(val) {
  return val !== null && val !== undefined && val !== '' && !Number.isNaN(Number(val));
}

export function round2(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

export function formatQty(val) {
  if (!isNum(val)) return '';
  const n = round2(val);
  return Number.isInteger(n) ? String(n) : String(n);
}

export function normalizeText(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function getPrevCountForField(record = {}, fieldKey) {
  const order = ['inicial', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
  const idx = order.indexOf(fieldKey);
  if (idx <= 0) return null;
  for (let i = idx - 1; i >= 0; i--) {
    const k = order[i];
    if (isNum(record[k])) {
      const label = k === 'inicial' ? 'Inicial' : DAYS.find((d) => d.key === k)?.mobile || k;
      return { key: k, label, value: round2(record[k]) };
    }
  }
  return null;
}

export function computeRowMetrics(record = {}, product = {}) {
  let lastDayKey = null;
  let lastDayVal = null;
  let firstDayKey = null;
  let firstDayVal = null;

  for (const d of DAYS) {
    if (isNum(record[d.key])) {
      const v = round2(record[d.key]);
      if (firstDayKey === null) {
        firstDayKey = d.key;
        firstDayVal = v;
      }
      lastDayKey = d.key;
      lastDayVal = v;
    }
  }

  const hasInicial = isNum(record.inicial);
  const inicialVal = hasInicial ? round2(record.inicial) : null;
  const baseRefVal = hasInicial ? inicialVal : firstDayVal;

  const isFinalManual = isNum(record.finalManual);
  let inventarioFinal = null;
  if (isFinalManual) {
    inventarioFinal = round2(record.finalManual);
  } else if (lastDayVal !== null) {
    inventarioFinal = lastDayVal;
  } else if (hasInicial) {
    inventarioFinal = inicialVal;
  }

  const entradasVal = isNum(record.entradas) ? round2(record.entradas) : 0;
  const perdidaVal = isNum(record.perdida) ? round2(record.perdida) : 0;

  // Detect positive jumps across sequential counts
  const seq = [];
  if (hasInicial) seq.push(inicialVal);
  for (const d of DAYS) {
    if (isNum(record[d.key])) seq.push(round2(record[d.key]));
  }
  if (isFinalManual) seq.push(round2(record.finalManual));

  let positiveJumps = 0;
  for (let i = 1; i < seq.length; i++) {
    if (seq[i] > seq[i - 1]) {
      positiveJumps = round2(positiveJumps + (seq[i] - seq[i - 1]));
    }
  }
  const unrecordedIncrease = positiveJumps > entradasVal ? round2(positiveJumps - entradasVal) : 0;

  const isVentaManual = isNum(record.ventaManual);
  let venta = null;
  let needsRestockEntry = 0;

  if (isVentaManual) {
    venta = round2(record.ventaManual);
  } else if (baseRefVal !== null && inventarioFinal !== null) {
    const raw = round2(baseRefVal + entradasVal - inventarioFinal - perdidaVal);
    if (raw >= 0) {
      venta = raw;
    } else {
      venta = 0;
      needsRestockEntry = round2(Math.abs(raw));
    }
  }

  const minStock = isNum(product.minStock) ? Number(product.minStock) : 2;
  let stockStatus = 'uncounted'; // 'uncounted' | 'out' | 'low' | 'ok'
  if (inventarioFinal !== null) {
    if (inventarioFinal <= 0) {
      stockStatus = 'out';
    } else if (inventarioFinal <= minStock) {
      stockStatus = 'low';
    } else {
      stockStatus = 'ok';
    }
  }

  // Daily deltas (change vs immediately previous recorded count)
  const dailyDeltas = {};
  let prev = hasInicial ? inicialVal : null;
  for (const d of DAYS) {
    if (isNum(record[d.key])) {
      const curr = round2(record[d.key]);
      if (prev !== null) {
        dailyDeltas[d.key] = round2(curr - prev);
      }
      prev = curr;
    }
  }

  const suggestedOrder =
    inventarioFinal !== null && inventarioFinal <= minStock
      ? Math.max(1, round2(minStock * 2 - inventarioFinal))
      : 0;

  return {
    inicialVal,
    lastDayKey,
    lastDayVal,
    inventarioFinal,
    isFinalManual,
    entradasVal,
    perdidaVal,
    venta,
    isVentaManual,
    unrecordedIncrease,
    needsRestockEntry,
    stockStatus,
    minStock,
    dailyDeltas,
    suggestedOrder,
  };
}

const MONTHS_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const WEEKDAYS_ES = [
  'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado',
];

export function formatSpanishDateLabel(isoDate = '2026-11-30') {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  const wd = WEEKDAYS_ES[dt.getDay()];
  const month = MONTHS_ES[m - 1];
  return `${wd} ${d} ${month} del ${y}`;
}

export function addDaysISO(isoDate = '2026-11-30', days = 7) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}
