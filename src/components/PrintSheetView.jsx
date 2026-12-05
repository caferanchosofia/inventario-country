import React from 'react';
import { DAYS, computeRowMetrics, formatQty } from '../utils/inventoryMath';

export default function PrintSheetView({
  categories,
  products,
  records,
  activeWeek,
  brandConfig,
}) {
  const activeProducts = products
    .filter((p) => p.active !== false)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  const printBrand =
    brandConfig?.businessSubtitle ||
    brandConfig?.businessName ||
    'Country Wings';

  return (
    <div className="hidden print-only">
      <div style={{ fontFamily: 'Arial, sans-serif', marginBottom: '6px' }}>
        <div style={{ fontSize: '9pt', fontWeight: 'bold' }}>
          Fecha:{' '}
          <span style={{ color: '#FF0000' }}>
            {activeWeek?.dateLabel || activeWeek?.startDate}
          </span>
        </div>
        <div
          style={{
            textAlign: 'center',
            fontSize: '14pt',
            fontWeight: 'bold',
            margin: '2px 0 4px 0',
          }}
        >
          {printBrand} — Inventario Cocina
        </div>
      </div>

      <table className="print-sheet">
        <thead>
          <tr>
            <th style={{ background: '#E2EFDA', textAlign: 'center', width: '26%' }}>
              Description
            </th>
            <th style={{ background: '#E2EFDA', textAlign: 'center', width: '7%' }}>
              Presenta
            </th>
            <th style={{ background: '#E2EFDA', textAlign: 'center', width: '7%' }}>
              Inventario
            </th>
            {DAYS.map((d) => (
              <th
                key={d.key}
                style={{ background: '#A9D08E', textAlign: 'center', width: '5.5%' }}
              >
                {d.short}
              </th>
            ))}
            <th
              style={{
                background: '#FF0000',
                color: '#FFFFFF',
                textAlign: 'center',
                width: '6.5%',
              }}
            >
              Perdida
            </th>
            <th style={{ background: '#B4C6E7', textAlign: 'center', width: '6.5%' }}>
              VENTA
            </th>
            <th style={{ background: '#FFE699', textAlign: 'center', width: '8.5%' }}>
              Inv. Final
            </th>
          </tr>
        </thead>
        <tbody>
          {categories.map((cat) => {
            const items = activeProducts.filter((p) => p.category === cat.id);
            if (items.length === 0) return null;
            return (
              <React.Fragment key={cat.id}>
                <tr>
                  <td
                    colSpan={13}
                    style={{
                      background: '#C6E0B4',
                      fontWeight: 'bold',
                      textAlign: 'center',
                    }}
                  >
                    {cat.excelName || cat.id}
                  </td>
                </tr>
                {items.map((prod) => {
                  const rec = records[prod.id] || {};
                  const m = computeRowMetrics(rec, prod);
                  const bg =
                    prod.highlight === 'salmon'
                      ? '#F4B084'
                      : prod.highlight === 'yellow'
                      ? '#FFFF00'
                      : '#FFFFFF';
                  return (
                    <tr key={prod.id}>
                      <td style={{ background: bg, fontWeight: 'bold' }}>{prod.name}</td>
                      <td style={{ textAlign: 'center' }}>{prod.unit}</td>
                      <td style={{ textAlign: 'center' }}>{formatQty(rec.inicial)}</td>
                      {DAYS.map((d) => (
                        <td key={d.key} style={{ textAlign: 'center' }}>
                          {formatQty(rec[d.key])}
                        </td>
                      ))}
                      <td style={{ textAlign: 'center' }}>{formatQty(rec.perdida)}</td>
                      <td style={{ textAlign: 'center' }}>
                        {m.venta !== null ? formatQty(m.venta) : ''}
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 'bold' }}>
                        {m.inventarioFinal !== null ? formatQty(m.inventarioFinal) : ''}
                      </td>
                    </tr>
                  );
                })}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
