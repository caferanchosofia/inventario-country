import ExcelJS from 'exceljs';
import { DAYS, computeRowMetrics, isNum, round2 } from './inventoryMath';

const THIN_BORDER = {
  top: { style: 'thin', color: { argb: 'FF000000' } },
  left: { style: 'thin', color: { argb: 'FF000000' } },
  bottom: { style: 'thin', color: { argb: 'FF000000' } },
  right: { style: 'thin', color: { argb: 'FF000000' } },
};

export async function generateColoredExcelBuffer({ week, products, categories }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Inventario Cocina — Rancho Sofía';
  workbook.created = new Date();

  const ws = workbook.addWorksheet('Inventario Cocina', {
    pageSetup: {
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  ws.columns = [
    { key: 'desc', width: 35 },
    { key: 'unit', width: 11 },
    { key: 'inv', width: 12 },
    { key: 'lun', width: 7 },
    { key: 'mar', width: 7 },
    { key: 'mie', width: 7 },
    { key: 'jue', width: 7 },
    { key: 'vie', width: 7 },
    { key: 'sab', width: 7 },
    { key: 'dom', width: 7 },
    { key: 'perdida', width: 10 },
    { key: 'venta', width: 10 },
    { key: 'final', width: 14 },
  ];

  ws.mergeCells('A1:M1');
  const dateCell = ws.getCell('A1');
  dateCell.value = {
    richText: [
      { text: 'Fecha: ', font: { name: 'Arial', size: 10, bold: true, color: { argb: 'FF000000' } } },
      { text: week?.dateLabel || week?.startDate || '', font: { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFF0000' } } },
    ],
  };
  ws.getRow(1).height = 18;

  ws.mergeCells('A2:M2');
  const titleCell = ws.getCell('A2');
  titleCell.value = 'Inventario Cocina';
  titleCell.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FF000000' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(2).height = 22;

  const headerLabels = [
    'Description',
    'Presenta',
    'Inventario',
    ...DAYS.map((d) => d.short),
    'Perdida',
    'VENTA',
    'Inv. Final',
  ];
  const headerRow = ws.addRow(headerLabels);
  headerRow.height = 20;

  headerRow.eachCell((cell, colNumber) => {
    cell.border = THIN_BORDER;
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF1F2937' } };

    if (colNumber >= 1 && colNumber <= 3) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2EFDA' } };
    } else if (colNumber >= 4 && colNumber <= 10) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFA9D08E' } };
    } else if (colNumber === 11) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFF0000' } };
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    } else if (colNumber === 12) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB4C6E7' } };
    } else if (colNumber === 13) {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE699' } };
    }
  });

  ws.pageSetup.printTitlesRow = '1:3';

  const activeProducts = products
    .filter((p) => p.active !== false)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const lowStockRows = [];

  for (const cat of categories) {
    const catItems = activeProducts.filter((p) => p.category === cat.id);
    if (catItems.length === 0) continue;

    const catRow = ws.addRow([cat.excelName || cat.id]);
    catRow.height = 18;
    ws.mergeCells(`A${catRow.number}:M${catRow.number}`);
    const bannerCell = ws.getCell(`A${catRow.number}`);
    bannerCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC6E0B4' } };
    bannerCell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF000000' } };
    bannerCell.alignment = { horizontal: 'center', vertical: 'middle' };
    for (let c = 1; c <= 13; c++) {
      ws.getCell(catRow.number, c).border = THIN_BORDER;
    }

    for (const prod of catItems) {
      const rec = (week?.records && week.records[prod.id]) || {};
      const m = computeRowMetrics(rec, prod);

      if (m.stockStatus === 'out' || m.stockStatus === 'low') {
        lowStockRows.push({
          category: cat.name,
          name: prod.name,
          unit: prod.unit,
          final: m.inventarioFinal,
          minStock: m.minStock,
          status: m.stockStatus === 'out' ? 'AGOTADO' : 'STOCK BAJO',
          suggested: m.suggestedOrder,
        });
      }

      const r = ws.addRow([
        prod.name,
        prod.unit,
        m.inicialVal !== null ? m.inicialVal : '',
        isNum(rec.lun) ? round2(rec.lun) : '',
        isNum(rec.mar) ? round2(rec.mar) : '',
        isNum(rec.mie) ? round2(rec.mie) : '',
        isNum(rec.jue) ? round2(rec.jue) : '',
        isNum(rec.vie) ? round2(rec.vie) : '',
        isNum(rec.sab) ? round2(rec.sab) : '',
        isNum(rec.dom) ? round2(rec.dom) : '',
        isNum(rec.perdida) ? round2(rec.perdida) : '',
        m.venta !== null ? m.venta : '',
        m.inventarioFinal !== null ? m.inventarioFinal : '',
      ]);
      r.height = 18;

      r.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.border = THIN_BORDER;
        if (colNumber === 1) {
          cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FF1F2937' } };
          cell.alignment = { horizontal: 'left', vertical: 'middle' };
          if (prod.highlight === 'salmon') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4B084' } };
          } else if (prod.highlight === 'yellow') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
          }
        } else if (colNumber === 2) {
          cell.font = { name: 'Arial', size: 10, color: { argb: 'FF111827' } };
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        } else {
          cell.font = {
            name: 'Arial',
            size: 10,
            bold: colNumber >= 11,
            color: {
              argb:
                colNumber === 11
                  ? 'FFB91C1C'
                  : colNumber === 12
                  ? 'FF1D4ED8'
                  : 'FF111827',
            },
          };
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        }
      });
    }
  }

  const ws2 = workbook.addWorksheet('Lista de Compras');
  ws2.columns = [
    { header: 'Categoría', key: 'category', width: 24 },
    { header: 'Producto', key: 'name', width: 34 },
    { header: 'Presentación', key: 'unit', width: 14 },
    { header: 'Existencia Actual', key: 'final', width: 18 },
    { header: 'Stock Mínimo', key: 'minStock', width: 15 },
    { header: 'Estado', key: 'status', width: 16 },
    { header: 'Sugerido a Comprar', key: 'suggested', width: 20 },
  ];

  ws2.getRow(1).eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = THIN_BORDER;
  });
  ws2.getRow(1).height = 22;

  for (const item of lowStockRows) {
    const r = ws2.addRow(item);
    r.height = 19;
    r.eachCell((cell, colNum) => {
      cell.border = THIN_BORDER;
      cell.alignment = { horizontal: colNum <= 2 ? 'left' : 'center', vertical: 'middle' };
    });
  }

  return workbook.xlsx.writeBuffer();
}

export async function downloadOrShareExcelOnDevice({ week, products, categories }) {
  const buffer = await generateColoredExcelBuffer({ week, products, categories });
  const safeDate = String(week?.startDate || 'semana').replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `Inventario_Cocina_${safeDate}.xlsx`;
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const blob = new Blob([buffer], { type: mime });

  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  if (isIOS && navigator.canShare) {
    try {
      const file = new File([blob], filename, { type: mime });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Inventario Cocina',
          text: `Inventario Cocina — ${week?.dateLabel || ''}`,
        });
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
