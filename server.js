const express = require('express');
const fs = require('fs');
const path = require('path');
const { CATEGORIES, buildInitialProducts, buildInitialRecords } = require('./seedProducts');
const { buildWeekExcelBuffer } = require('./excelExporter');

const app = express();
const PORT = process.env.PORT || 3001;
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');

app.use(express.json({ limit: '10mb' }));

app.use((req, res, next) => {
  res.removeHeader('X-Frame-Options');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const MONTHS_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const WEEKDAYS_ES = [
  'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado',
];

function formatDateLabel(isoDate) {
  const [y, m, d] = String(isoDate).split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  return `${WEEKDAYS_ES[dt.getDay()]} ${d} ${MONTHS_ES[m - 1]} del ${y}`;
}

function isNum(val) {
  return val !== null && val !== undefined && val !== '' && !Number.isNaN(Number(val));
}

function round2(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

function computeFinalForCarryover(rec = {}) {
  if (isNum(rec.finalManual)) return round2(rec.finalManual);
  const days = ['dom', 'sab', 'vie', 'jue', 'mie', 'mar', 'lun'];
  for (const d of days) {
    if (isNum(rec[d])) return round2(rec[d]);
  }
  if (isNum(rec.inicial)) return round2(rec.inicial);
  return null;
}

function createDefaultDB() {
  const initialWeekId = 'week-2026-11-30';
  return {
    categories: CATEGORIES,
    products: buildInitialProducts(),
    activeWeekId: initialWeekId,
    adminPin: '',
    activity: [],
    weeks: [
      {
        id: initialWeekId,
        startDate: '2026-11-30',
        dateLabel: 'Lunes 30 Noviembre del 2026',
        status: 'open',
        notes: '',
        createdAt: new Date().toISOString(),
        records: buildInitialRecords(),
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

let dbCache = null;

// Connected SSE clients for instant local real-time sync
const sseClients = new Map(); // clientId -> { res, profile }

function broadcastSSE(eventType, payload) {
  const msg = `event: ${eventType}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const [, client] of sseClients.entries()) {
    try {
      client.res.write(msg);
    } catch {
      // ignore closed socket
    }
  }
}

function getOnlinePresenceList() {
  const list = [];
  for (const [id, client] of sseClients.entries()) {
    if (client.profile) {
      list.push({ id, ...client.profile });
    }
  }
  return list;
}

function loadDB() {
  if (dbCache) return dbCache;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    dbCache = createDefaultDB();
    saveDB(dbCache, false);
    return dbCache;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    dbCache = JSON.parse(raw);
    if (!dbCache.categories) dbCache.categories = CATEGORIES;
    if (!Array.isArray(dbCache.activity)) dbCache.activity = [];
    if (dbCache.adminPin === undefined) dbCache.adminPin = '';
    if (dbCache.blindCountMode === undefined) dbCache.blindCountMode = false;
    return dbCache;
  } catch (err) {
    console.error('Error loading DB, recreating:', err);
    dbCache = createDefaultDB();
    saveDB(dbCache, false);
    return dbCache;
  }
}

function appendActivity(db, entry) {
  if (!Array.isArray(db.activity)) db.activity = [];
  db.activity.unshift({
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ts: Date.now(),
    ...entry,
  });
  if (db.activity.length > 50) {
    db.activity = db.activity.slice(0, 50);
  }
}

function saveDB(data, broadcast = true) {
  data.updatedAt = new Date().toISOString();
  dbCache = data;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
  if (broadcast) {
    broadcastSSE('state', data);
  }
}

function sanitizeNumberField(val) {
  if (val === null || val === undefined || val === '') return null;
  const parsed = Number(String(val).replace(',', '.'));
  if (Number.isNaN(parsed)) return null;
  return round2(parsed);
}

// === REAL-TIME SSE STREAM ===
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const clientId = String(req.query.deviceId || `sse-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
  const profile = {
    name: String(req.query.name || 'Conectado'),
    role: String(req.query.role || 'admin'),
    device: String(req.query.device || 'Web'),
    lastSeen: Date.now(),
  };

  sseClients.set(clientId, { res, profile });
  broadcastSSE('presence', getOnlinePresenceList());

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(clientId);
    broadcastSSE('presence', getOnlinePresenceList());
  });
});

app.post('/api/presence', (req, res) => {
  const { deviceId, name, role, device } = req.body || {};
  if (deviceId && sseClients.has(deviceId)) {
    sseClients.get(deviceId).profile = {
      name: name || 'Conectado',
      role: role || 'admin',
      device: device || 'Web',
      lastSeen: Date.now(),
    };
    broadcastSSE('presence', getOnlinePresenceList());
  }
  res.json({ ok: true, presence: getOnlinePresenceList() });
});

// === API ROUTES ===

app.get('/api/state', (req, res) => {
  const db = loadDB();
  res.json(db);
});

app.patch('/api/settings', (req, res) => {
  const db = loadDB();
  if (req.body?.adminPin !== undefined) {
    db.adminPin = String(req.body.adminPin || '');
  }
  if (typeof req.body?.blindCountMode === 'boolean') {
    db.blindCountMode = req.body.blindCountMode;
  }
  if (req.body?.brandConfig && typeof req.body.brandConfig === 'object') {
    db.brandConfig = {
      businessName: String(req.body.brandConfig.businessName || 'Country Wings · Cocina'),
      businessSubtitle: String(
        req.body.brandConfig.businessSubtitle || 'Country Wings'
      ),
      currency: String(req.body.brandConfig.currency || 'L'),
      customLogoDataUrl: String(req.body.brandConfig.customLogoDataUrl || ''),
    };
  }
  saveDB(db);
  res.json({
    adminPin: db.adminPin,
    blindCountMode: db.blindCountMode,
    brandConfig: db.brandConfig || null,
  });
});

app.post('/api/active-week', (req, res) => {
  const db = loadDB();
  const { weekId } = req.body || {};
  const found = db.weeks.find((w) => w.id === weekId);
  if (!found) return res.status(404).json({ error: 'Semana no encontrada' });
  db.activeWeekId = weekId;
  saveDB(db);
  res.json({ activeWeekId: db.activeWeekId, updatedAt: db.updatedAt });
});

app.patch('/api/weeks/:weekId/record/:productId', (req, res) => {
  const db = loadDB();
  const week = db.weeks.find((w) => w.id === req.params.weekId);
  if (!week) return res.status(404).json({ error: 'Semana no encontrada' });
  if (week.status === 'closed' && !req.body.force) {
    return res.status(400).json({ error: 'La semana está cerrada. Reábrela para editar.' });
  }

  const productId = req.params.productId;
  const prod = db.products.find((p) => p.id === productId);
  if (!week.records) week.records = {};
  const current = week.records[productId] || {};

  const numericKeys = [
    'inicial', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom',
    'entradas', 'perdida', 'ventaManual', 'finalManual',
  ];

  let changedKey = null;
  let changedVal = null;

  for (const key of numericKeys) {
    if (Object.prototype.hasOwnProperty.call(req.body, key)) {
      current[key] = sanitizeNumberField(req.body[key]);
      changedKey = key;
      changedVal = current[key];
    }
  }
  if (Object.prototype.hasOwnProperty.call(req.body, 'notas')) {
    current.notas = String(req.body.notas || '');
  }
  const metaStringKeys = ['mermaReason', 'mermaNote', 'mermaBy', 'entradaNote', 'entradaBy'];
  for (const mk of metaStringKeys) {
    if (Object.prototype.hasOwnProperty.call(req.body, mk)) {
      current[mk] = String(req.body[mk] || '');
    }
  }
  const metaNumKeys = ['mermaAt', 'entradaAt'];
  for (const mk of metaNumKeys) {
    if (Object.prototype.hasOwnProperty.call(req.body, mk)) {
      current[mk] = Number(req.body[mk]) || Date.now();
    }
  }
  if (Array.isArray(req.body.mermaLog)) {
    current.mermaLog = req.body.mermaLog.slice(0, 20);
  }
  if (Array.isArray(req.body.entradaLog)) {
    current.entradaLog = req.body.entradaLog.slice(0, 20);
  }

  const updatedBy = String(req.body.updatedBy || 'Personal');
  current.lastBy = updatedBy;
  current.lastAt = Date.now();
  if (changedKey) current.lastField = changedKey;

  week.records[productId] = current;

  if (changedKey) {
    appendActivity(db, {
      user: updatedBy,
      role: req.body.role || 'staff',
      deviceId: req.body.deviceId || '',
      action: 'count',
      productName: prod?.name || productId,
      fieldLabel: req.body.fieldLabel || changedKey,
      value: changedVal === null ? 'vacío' : changedVal,
    });
  }

  saveDB(db);
  res.json({ record: current, updatedAt: db.updatedAt });
});

app.post('/api/weeks/:weekId/bulk-records', (req, res) => {
  const db = loadDB();
  const week = db.weeks.find((w) => w.id === req.params.weekId);
  if (!week) return res.status(404).json({ error: 'Semana no encontrada' });
  if (week.status === 'closed') {
    return res.status(400).json({ error: 'La semana está cerrada. Reábrela para editar.' });
  }

  const { updates, replaceAll, updatedBy = 'Admin', summaryLabel } = req.body || {};
  const now = Date.now();

  if (replaceAll && updates && typeof updates === 'object') {
    week.records = updates;
  } else if (updates && typeof updates === 'object') {
    if (!week.records) week.records = {};
    const numericKeys = [
      'inicial', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom',
      'entradas', 'perdida', 'ventaManual', 'finalManual',
    ];
    for (const [prodId, patch] of Object.entries(updates)) {
      const cur = week.records[prodId] || {};
      for (const k of numericKeys) {
        if (Object.prototype.hasOwnProperty.call(patch, k)) {
          cur[k] = sanitizeNumberField(patch[k]);
        }
      }
      cur.lastBy = updatedBy;
      cur.lastAt = now;
      week.records[prodId] = cur;
    }
  }

  if (summaryLabel) {
    appendActivity(db, {
      user: updatedBy,
      action: 'bulk',
      productName: summaryLabel,
      fieldLabel: '',
      value: '',
    });
  }

  saveDB(db);
  res.json({ week, updatedAt: db.updatedAt });
});

app.patch('/api/weeks/:weekId', (req, res) => {
  const db = loadDB();
  const week = db.weeks.find((w) => w.id === req.params.weekId);
  if (!week) return res.status(404).json({ error: 'Semana no encontrada' });

  const { startDate, dateLabel, status, notes } = req.body || {};
  if (startDate) {
    week.startDate = startDate;
    week.dateLabel = dateLabel || formatDateLabel(startDate);
  } else if (dateLabel) {
    week.dateLabel = dateLabel;
  }
  if (status === 'open' || status === 'closed') {
    week.status = status;
  }
  if (notes !== undefined) {
    week.notes = String(notes);
  }

  saveDB(db);
  res.json({ week, updatedAt: db.updatedAt });
});

app.post('/api/weeks/close-and-next', (req, res) => {
  const db = loadDB();
  const { sourceWeekId, nextStartDate, nextDateLabel, closeSource = true, carryOver = true, updatedBy = 'Admin' } = req.body || {};

  const sourceWeek = db.weeks.find((w) => w.id === (sourceWeekId || db.activeWeekId));
  if (!sourceWeek) return res.status(404).json({ error: 'Semana origen no encontrada' });

  if (closeSource) {
    sourceWeek.status = 'closed';
    sourceWeek.closedAt = new Date().toISOString();
  }

  const startDate = nextStartDate || '2026-12-07';
  const newId = `week-${startDate}-${Date.now().toString(36).slice(-4)}`;
  const newRecords = {};

  if (carryOver && sourceWeek.records) {
    for (const prod of db.products) {
      if (prod.active === false) continue;
      const prevRec = sourceWeek.records[prod.id];
      if (!prevRec) continue;
      const finalVal = computeFinalForCarryover(prevRec);
      if (finalVal !== null) {
        newRecords[prod.id] = { inicial: finalVal, lastBy: updatedBy, lastAt: Date.now() };
      }
    }
  }

  const newWeek = {
    id: newId,
    startDate,
    dateLabel: nextDateLabel || formatDateLabel(startDate),
    status: 'open',
    notes: '',
    createdAt: new Date().toISOString(),
    carriedFromWeekId: sourceWeek.id,
    records: newRecords,
  };

  db.weeks.unshift(newWeek);
  db.activeWeekId = newWeek.id;
  appendActivity(db, {
    user: updatedBy,
    action: 'bulk',
    productName: `Cerró semana e inició ${newWeek.dateLabel}`,
    fieldLabel: '',
    value: '',
  });
  saveDB(db);

  res.json({
    newWeek,
    sourceWeek,
    weeks: db.weeks,
    activeWeekId: db.activeWeekId,
    updatedAt: db.updatedAt,
  });
});

app.post('/api/weeks', (req, res) => {
  const db = loadDB();
  const { startDate = '2026-11-30', dateLabel } = req.body || {};
  const newId = `week-${startDate}-${Date.now().toString(36).slice(-4)}`;
  const newWeek = {
    id: newId,
    startDate,
    dateLabel: dateLabel || formatDateLabel(startDate),
    status: 'open',
    notes: '',
    createdAt: new Date().toISOString(),
    records: {},
  };
  db.weeks.unshift(newWeek);
  db.activeWeekId = newWeek.id;
  saveDB(db);
  res.json({ newWeek, weeks: db.weeks, activeWeekId: db.activeWeekId });
});

app.delete('/api/weeks/:weekId', (req, res) => {
  const db = loadDB();
  if (db.weeks.length <= 1) {
    return res.status(400).json({ error: 'Debe existir al menos una semana registrada.' });
  }
  const idx = db.weeks.findIndex((w) => w.id === req.params.weekId);
  if (idx === -1) return res.status(404).json({ error: 'Semana no encontrada' });
  db.weeks.splice(idx, 1);
  if (!db.weeks.some((w) => w.id === db.activeWeekId)) {
    db.activeWeekId = db.weeks[0].id;
  }
  saveDB(db);
  res.json({ weeks: db.weeks, activeWeekId: db.activeWeekId });
});

app.post('/api/products', (req, res) => {
  const db = loadDB();
  const {
    name,
    unit = 'Unidad',
    category = 'Condimentos',
    highlight = null,
    minStock = 3,
    supplier,
    unitCost,
    criticalDaily,
  } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'El nombre del producto es obligatorio.' });
  }

  const maxOrder = db.products.reduce((m, p) => Math.max(m, p.order || 0), 0);
  const newProd = {
    id: req.body.id || `prod-${Date.now().toString(36)}`,
    order: maxOrder + 1,
    name: String(name).trim(),
    unit: String(unit || 'Unidad').trim(),
    category,
    highlight: highlight || null,
    minStock: sanitizeNumberField(minStock) ?? 2,
    ...(supplier ? { supplier: String(supplier).trim() } : {}),
    ...(unitCost !== undefined ? { unitCost: sanitizeNumberField(unitCost) ?? 0 } : {}),
    ...(typeof criticalDaily === 'boolean' ? { criticalDaily } : {}),
    active: true,
  };

  db.products.push(newProd);
  saveDB(db);
  res.json({ product: newProd, products: db.products });
});

app.patch('/api/products/:productId', (req, res) => {
  const db = loadDB();
  const prod = db.products.find((p) => p.id === req.params.productId);
  if (!prod) return res.status(404).json({ error: 'Producto no encontrado' });

  const {
    name,
    unit,
    category,
    highlight,
    minStock,
    active,
    supplier,
    unitCost,
    criticalDaily,
  } = req.body || {};
  if (name !== undefined && String(name).trim()) prod.name = String(name).trim();
  if (unit !== undefined && String(unit).trim()) prod.unit = String(unit).trim();
  if (category !== undefined) prod.category = category;
  if (highlight !== undefined) prod.highlight = highlight || null;
  if (minStock !== undefined) prod.minStock = sanitizeNumberField(minStock) ?? 0;
  if (supplier !== undefined) prod.supplier = String(supplier || '').trim();
  if (unitCost !== undefined) prod.unitCost = sanitizeNumberField(unitCost) ?? 0;
  if (typeof criticalDaily === 'boolean') prod.criticalDaily = criticalDaily;
  if (active !== undefined) prod.active = Boolean(active);

  saveDB(db);
  res.json({ product: prod, products: db.products });
});

app.delete('/api/products/:productId', (req, res) => {
  const db = loadDB();
  const prod = db.products.find((p) => p.id === req.params.productId);
  if (!prod) return res.status(404).json({ error: 'Producto no encontrado' });
  prod.active = false;
  saveDB(db);
  res.json({ products: db.products });
});

app.get('/api/weeks/:weekId/export.xlsx', async (req, res) => {
  try {
    const db = loadDB();
    const week = db.weeks.find((w) => w.id === req.params.weekId) || db.weeks[0];
    if (!week) return res.status(404).send('Semana no encontrada');

    const buffer = await buildWeekExcelBuffer({ week, products: db.products });
    const safeDate = (week.startDate || 'semana').replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `Inventario_Cocina_${safeDate}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(Buffer.from(buffer));
  } catch (err) {
    console.error('Excel export error:', err);
    res.status(500).json({ error: 'Error al generar el archivo Excel' });
  }
});

app.get('/api/backup.json', (req, res) => {
  const db = loadDB();
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="respaldo_inventario_cocina.json"');
  res.send(JSON.stringify(db, null, 2));
});

app.post('/api/restore', (req, res) => {
  const payload = req.body;
  if (!payload || !Array.isArray(payload.products) || !Array.isArray(payload.weeks)) {
    return res.status(400).json({ error: 'Archivo de respaldo inválido' });
  }
  if (!payload.categories) payload.categories = CATEGORIES;
  saveDB(payload);
  res.json({ state: payload });
});

const PUBLIC_DIR = path.join(__dirname, 'public');
app.get('/sw.js', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Service-Worker-Allowed', '/');
  next();
});
app.get('/manifest.webmanifest', (req, res, next) => {
  res.setHeader('Content-Type', 'application/manifest+json');
  next();
});
app.use(express.static(PUBLIC_DIR));

app.use((req, res) => {
  const indexFile = path.join(PUBLIC_DIR, 'index.html');
  if (fs.existsSync(indexFile)) {
    res.sendFile(indexFile);
  } else {
    res.status(200).send('Compilando interfaz de Inventario Cocina...');
  }
});

app.listen(PORT, '0.0.0.0', () => {
  loadDB();
  console.log(`Country Wings Cocina corriendo en http://0.0.0.0:${PORT}`);
});
