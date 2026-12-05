import ExcelJS from 'exceljs';
import { isNum, normalizeText, round2 } from './inventoryMath';

function cellToNumber(cellVal) {
  if (cellVal === null || cellVal === undefined || cellVal === '') return null;
  if (typeof cellVal === 'number') return Number.isNaN(cellVal) ? null : round2(cellVal);
  if (typeof cellVal === 'object') {
    if (cellVal.result !== undefined) return cellToNumber(cellVal.result);
    if (Array.isArray(cellVal.richText)) {
      return cellToNumber(cellVal.richText.map((t) => t.text).join(''));
    }
    if (cellVal.text !== undefined) return cellToNumber(cellVal.text);
  }
  const cleaned = String(cellVal).trim().replace(',', '.');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isNaN(n) ? null : round2(n);
}

function cellToText(cellVal) {
  if (cellVal === null || cellVal === undefined) return '';
  if (typeof cellVal === 'object') {
    if (Array.isArray(cellVal.richText)) {
      return cellVal.richText.map((t) => t.text).join('').trim();
    }
    if (cellVal.text !== undefined) return String(cellVal.text).trim();
    if (cellVal.result !== undefined) return String(cellVal.result).trim();
  }
  return String(cellVal).trim();
}

export async function parseExcelInventoryFile(file, existingProducts = [], categories = []) {
  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const ws = workbook.worksheets[0];
  if (!ws) {
    throw new Error('El archivo Excel no contiene hojas.');
  }

  const catByNorm = new Map();
  for (const c of categories) {
    catByNorm.set(normalizeText(c.id), c.id);
    catByNorm.set(normalizeText(c.name), c.id);
    if (c.excelName) catByNorm.set(normalizeText(c.excelName), c.id);
  }

  const prodByNormName = new Map();
  for (const p of existingProducts) {
    prodByNormName.set(normalizeText(p.name), p);
  }

  let currentCategory = categories[0]?.id || 'Condimentos';
  const importedRecords = {};
  const newProducts = [];
  let matchedRows = 0;

  // Detect whether row 3 has 12 columns (Inv. Final in col 12) or 13 columns (VENTA in col 12, Inv. Final in col 13)
  const hdr12 = normalizeText(cellToText(ws.getRow(3)?.getCell(12)?.value));
  const is12ColFormat = hdr12.includes('final');

  ws.eachRow((row, rowNumber) => {
    if (rowNumber <= 3) return; // Title / Date / Column headers

    const colA = cellToText(row.getCell(1).value);
    if (!colA) return;

    const normA = normalizeText(colA);
    if (
      normA === 'description' ||
      normA === 'inventario cocina' ||
      normA === 'inventario cafe'
    ) {
      return;
    }

    // Check if this is a Category Banner row
    if (catByNorm.has(normA) && !cellToText(row.getCell(2).value)) {
      currentCategory = catByNorm.get(normA);
      return;
    }

    const unitText = cellToText(row.getCell(2).value) || 'Unidad';
    let prod = prodByNormName.get(normA);

    if (!prod) {
      // Create new product if user added custom products in their previous Excel
      prod = {
        id: `prod-imp-${Date.now().toString(36)}-${rowNumber}`,
        order: existingProducts.length + newProducts.length + 1,
        name: colA,
        unit: unitText,
        category: currentCategory,
        highlight: null,
        minStock: 2,
        active: true,
      };
      newProducts.push(prod);
      prodByNormName.set(normA, prod);
    }

    const rec = {};
    const inicial = cellToNumber(row.getCell(3).value);
    const lun = cellToNumber(row.getCell(4).value);
    const mar = cellToNumber(row.getCell(5).value);
    const mie = cellToNumber(row.getCell(6).value);
    const jue = cellToNumber(row.getCell(7).value);
    const vie = cellToNumber(row.getCell(8).value);
    const sab = cellToNumber(row.getCell(9).value);
    const dom = cellToNumber(row.getCell(10).value);
    const perdida = cellToNumber(row.getCell(11).value);
    const ventaCol = is12ColFormat ? null : cellToNumber(row.getCell(12).value);
    const finalCol = is12ColFormat
      ? cellToNumber(row.getCell(12).value)
      : cellToNumber(row.getCell(13).value);

    if (isNum(inicial)) rec.inicial = inicial;
    if (isNum(lun)) rec.lun = lun;
    if (isNum(mar)) rec.mar = mar;
    if (isNum(mie)) rec.mie = mie;
    if (isNum(jue)) rec.jue = jue;
    if (isNum(vie)) rec.vie = vie;
    if (isNum(sab)) rec.sab = sab;
    if (isNum(dom)) rec.dom = dom;
    if (isNum(perdida)) rec.perdida = perdida;

    // Determine last counted day to check if finalCol or ventaCol were manual overrides
    const dayOrder = [dom, sab, vie, jue, mie, mar, lun];
    const lastDayCount = dayOrder.find((v) => isNum(v)) ?? null;
    const autoFinal = lastDayCount !== null ? lastDayCount : isNum(inicial) ? inicial : null;

    if (isNum(finalCol) && finalCol !== autoFinal) {
      rec.finalManual = finalCol;
    }

    const effectiveFinal = isNum(rec.finalManual) ? rec.finalManual : autoFinal;
    const baseRef = isNum(inicial)
      ? inicial
      : [lun, mar, mie, jue, vie, sab, dom].find((v) => isNum(v)) ?? null;

    if (isNum(ventaCol)) {
      const autoVenta =
        baseRef !== null && effectiveFinal !== null
          ? Math.max(0, round2(baseRef - effectiveFinal - (perdida || 0)))
          : null;
      if (autoVenta === null || Math.abs(ventaCol - autoVenta) > 0.01) {
        rec.ventaManual = ventaCol;
      }
    }

    if (Object.keys(rec).length > 0) {
      rec.lastAt = Date.now();
      importedRecords[prod.id] = rec;
      matchedRows++;
    }
  });

  return {
    importedRecords,
    newProducts,
    matchedRows,
  };
}
