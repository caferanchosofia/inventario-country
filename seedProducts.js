// Catálogo completo transcrito fielmente de las 2 páginas del cuaderno "Inventario" de Country Wings
// (88 productos en 8 categorías) con los conteos del cuaderno como Inventario Inicial.

const CATEGORIES = [
  { id: 'Salsa de Alitas', name: 'Salsa de Alitas', excelName: 'Salsa de Alitas', icon: '🍗', defaultMin: 2 },
  { id: 'Lácteos', name: 'Lácteos', excelName: 'Lácteos', icon: '🧈', defaultMin: 2 },
  { id: 'Congelados', name: 'Congelados', excelName: 'Congelados', icon: '🧊', defaultMin: 5 },
  { id: 'Condimentos', name: 'Condimentos', excelName: 'Condimentos', icon: '🧂', defaultMin: 2 },
  { id: 'Plástico', name: 'Plástico', excelName: 'Plástico', icon: '🥡', defaultMin: 4 },
  { id: 'Verduras', name: 'Verduras', excelName: 'Verduras', icon: '🥬', defaultMin: 4 },
  { id: 'Limpieza', name: 'Limpieza', excelName: 'Limpieza', icon: '🧽', defaultMin: 2 },
  { id: 'Abarrotes', name: 'Abarrotes', excelName: 'Abarrotes', icon: '🛒', defaultMin: 3 },
];

// initial = conteo anotado en el cuaderno (Inventario Inicial de la semana)
const RAW_ITEMS = [
  // === 1. Salsa de Alitas (8) ===
  { name: 'Barbacoa', category: 'Salsa de Alitas', initial: 2 },
  { name: 'Búfalo Pequeña', category: 'Salsa de Alitas', initial: 3 },
  { name: 'Búfalo Bote Grande', category: 'Salsa de Alitas', initial: 1 },
  { name: 'Miel Mostaza', category: 'Salsa de Alitas', initial: 1 },
  { name: 'Chipotle', category: 'Salsa de Alitas', initial: 1 },
  { name: 'Mango Habanero', category: 'Salsa de Alitas', initial: 0 },
  { name: 'Ajo Parmesano', category: 'Salsa de Alitas', initial: 1 },
  { name: 'Teriyaki', category: 'Salsa de Alitas', initial: 1 },

  // === 2. Lácteos (5) ===
  { name: 'Quesillo', category: 'Lácteos', initial: 0 },
  { name: 'Queso', category: 'Lácteos', initial: 0 },
  { name: 'Mantequilla', category: 'Lácteos', initial: 0 },
  { name: 'Aceite', category: 'Lácteos', initial: 0.5 },
  { name: 'Margarina', category: 'Lácteos', initial: 5 },

  // === 3. Congelados (9) ===
  { name: 'Alitas', category: 'Congelados', initial: 19 },
  { name: 'Nugget', category: 'Congelados', initial: 60 },
  { name: 'Chilli', category: 'Congelados', initial: 0 },
  { name: 'Tacos', category: 'Congelados', initial: 21 },
  { name: 'Pollo Gringas', category: 'Congelados', initial: 0 },
  { name: 'Salchichas', category: 'Congelados', initial: 1 },
  { name: 'Papas', category: 'Congelados', initial: 5 },
  { name: 'Chorizo', category: 'Congelados', initial: 6 },
  { name: 'Frijoles', category: 'Congelados', initial: 3 },

  // === 4. Condimentos (10) ===
  { name: 'Sazón Goya', category: 'Condimentos', initial: 1 },
  { name: 'Especia', category: 'Condimentos', initial: 2 },
  { name: 'Sal de Ajo', category: 'Condimentos', initial: 0 },
  { name: 'Paprica', category: 'Condimentos', initial: 6 },
  { name: 'Sal', category: 'Condimentos', initial: 2 },
  { name: 'Pimienta Negra', category: 'Condimentos', initial: 2 },
  { name: 'Consomé de Pollo', category: 'Condimentos', initial: 2 },
  { name: 'Consomé de Res', category: 'Condimentos', initial: 5 },
  { name: 'Adobo', category: 'Condimentos', initial: 1 },
  { name: 'Sazón', category: 'Condimentos', initial: 0 },

  // === 5. Plástico (20) ===
  { name: 'Bandeja 8x8', category: 'Plástico', initial: 1 },
  { name: 'Bandeja 6x6', category: 'Plástico', initial: 1 },
  { name: 'Bandeja Papa', category: 'Plástico', initial: 0 },
  { name: 'Bandeja Hot Dog', category: 'Plástico', initial: 1 },
  { name: 'Bolsa 6x10', category: 'Plástico', initial: 3 },
  { name: 'Bolsa 9x14', category: 'Plástico', initial: 2 },
  { name: 'Fósforos', category: 'Plástico', initial: 2 },
  { name: 'Papel Cuadriculado', category: 'Plástico', initial: 1 },
  { name: 'Papel Aluminio', category: 'Plástico', initial: 0 },
  { name: 'Papel Film', category: 'Plástico', initial: 0 },
  { name: 'Servilletas', category: 'Plástico', initial: 0 },
  { name: 'Papel Toalla', category: 'Plástico', initial: 0 },
  { name: 'Tenedores', category: 'Plástico', initial: 7 },
  { name: 'Candelas', category: 'Plástico', initial: 6 },
  { name: 'Bolsas de Basura', category: 'Plástico', initial: 1 },
  { name: 'Copa 40 oz', category: 'Plástico', initial: 2 },
  { name: 'Copa 20 oz', category: 'Plástico', initial: 1 },
  { name: 'Copa 10 oz', category: 'Plástico', initial: 6 },
  { name: 'Tapadera 40 oz', category: 'Plástico', initial: 2 },
  { name: 'Tapadera 10 oz', category: 'Plástico', initial: 5 },

  // === 6. Verduras (9) ===
  { name: 'Pepino', category: 'Verduras', initial: 12 },
  { name: 'Zanahoria', category: 'Verduras', initial: 4 },
  { name: 'Culantro', category: 'Verduras', initial: 2 },
  { name: 'Repollo', category: 'Verduras', initial: 0 },
  { name: 'Cebolla Roja', category: 'Verduras', initial: 5 },
  { name: 'Cebolla Blanca', category: 'Verduras', initial: 6 },
  { name: 'Chile Dulce', category: 'Verduras', initial: 3 },
  { name: 'Tomate', category: 'Verduras', initial: 5 },
  { name: 'Ajo', category: 'Verduras', initial: 2 },

  // === 7. Limpieza (6) ===
  { name: 'Cloro', category: 'Limpieza', initial: 1 },
  { name: 'Ace', category: 'Limpieza', initial: 0 },
  { name: 'Jabón de Trastes', category: 'Limpieza', initial: 1 },
  { name: 'Pastes Verdes', category: 'Limpieza', initial: 1 },
  { name: 'Pastes Alambre', category: 'Limpieza', initial: 2 },
  { name: 'Asistín', category: 'Limpieza', initial: 1 },

  // === 8. Abarrotes (21) ===
  { name: 'Harina', category: 'Abarrotes', initial: 12 },
  { name: 'Maseca', category: 'Abarrotes', initial: 4 },
  { name: 'Azúcar', category: 'Abarrotes', initial: 1 },
  { name: 'Huevos', category: 'Abarrotes', initial: 0 },
  { name: 'Frijoles/Grano', category: 'Abarrotes', initial: 0 },
  { name: 'Salsa Toscana', category: 'Abarrotes', initial: 0 },
  { name: 'Salsa Tomate', category: 'Abarrotes', initial: 6 },
  { name: 'Sofrito Criollo', category: 'Abarrotes', initial: 2 },
  { name: 'Sofrito Torcado', category: 'Abarrotes', initial: 10 },
  { name: 'Salsa Ranchera', category: 'Abarrotes', initial: 3 },
  { name: 'Salsa Queso', category: 'Abarrotes', initial: 2 },
  { name: 'Pan Hot Dog', category: 'Abarrotes', initial: 1 },
  { name: 'Tortilla de Harina', category: 'Abarrotes', initial: 0 },
  { name: 'Chips', category: 'Abarrotes', initial: 4 },
  { name: 'Lata de Jalapeños', category: 'Abarrotes', initial: 0 },
  { name: 'Lata de Queso Cheddar', category: 'Abarrotes', initial: 1 },
  { name: 'Salsa Negra', category: 'Abarrotes', initial: 0 },
  { name: 'Vinagre', category: 'Abarrotes', initial: 1 },
  { name: 'Mostaza', category: 'Abarrotes', initial: 1 },
  { name: 'Mayonesa', category: 'Abarrotes', initial: 2 },
  { name: 'Ketchup', category: 'Abarrotes', initial: 1 },
];

function buildInitialProducts() {
  const catMinMap = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.defaultMin]));
  return RAW_ITEMS.map((item, idx) => ({
    id: `cw-${String(idx + 1).padStart(3, '0')}`,
    order: idx + 1,
    name: item.name,
    unit: item.unit || 'Unidad',
    category: item.category,
    highlight: item.highlight || null,
    minStock: item.minStock ?? catMinMap[item.category] ?? 2,
    active: true,
  }));
}

// Registros iniciales con los conteos del cuaderno ya capturados en 'inicial'
function buildInitialRecords() {
  const records = {};
  const now = Date.now();
  RAW_ITEMS.forEach((item, idx) => {
    if (item.initial === undefined || item.initial === null) return;
    const id = `cw-${String(idx + 1).padStart(3, '0')}`;
    records[id] = {
      inicial: item.initial,
      lastBy: 'Inventario Inicial',
      lastField: 'inicial',
      lastAt: now,
    };
  });
  return records;
}

module.exports = {
  CATEGORIES,
  buildInitialProducts,
  buildInitialRecords,
};
