import React, { useState, useMemo } from 'react';
import {
  Copy,
  Check,
  ShoppingCart,
  FileSpreadsheet,
  SlidersHorizontal,
  Send,
  Truck,
  DollarSign,
  Phone,
  Star,
} from 'lucide-react';
import { computeRowMetrics, formatQty } from '../utils/inventoryMath';
import {
  SUPPLIER_PRESETS,
  getProductSupplier,
  getSupplierIcon,
  getProductUnitCost,
  isCriticalDailyProduct,
  formatMoney,
  loadSavedPhones,
  savePhonesConfig,
  openWhatsAppWithText,
} from '../utils/cocinaSmartHelpers';

export default function AlertsShoppingView({
  categories,
  products,
  records,
  activeWeek,
  isAdmin = true,
  brandConfig,
  onUpdateProductFields,
  onUpdateProductMinStock,
  onExportExcel,
}) {
  const currency = brandConfig?.currency || 'L';
  const brandTitleUpper = (
    brandConfig?.businessSubtitle ||
    brandConfig?.businessName ||
    'RESTAURANTE EL TORAZO'
  ).toUpperCase();
  const [showAllCatalog, setShowAllCatalog] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState('ALL');
  const [customOrderQty, setCustomOrderQty] = useState({});
  const [copiedKey, setCopiedKey] = useState(null);
  const [phones, setPhones] = useState(() => loadSavedPhones());
  const [showPhonesBar, setShowPhonesBar] = useState(false);

  const enriched = useMemo(() => {
    return (products || [])
      .filter((p) => p.active !== false)
      .map((prod) => {
        const rec = records[prod.id] || {};
        const m = computeRowMetrics(rec, prod);
        const cat = categories.find((c) => c.id === prod.category);
        const supplier = getProductSupplier(prod);
        const unitCost = getProductUnitCost(prod);
        const critical = isCriticalDailyProduct(prod);
        return {
          prod,
          catName: cat ? cat.name : prod.category,
          catIcon: cat ? cat.icon : '📦',
          supplier,
          supplierIcon: getSupplierIcon(supplier),
          unitCost,
          critical,
          metrics: m,
        };
      });
  }, [products, records, categories]);

  const alertItems = useMemo(
    () =>
      enriched.filter(
        (x) => x.metrics.stockStatus === 'out' || x.metrics.stockStatus === 'low'
      ),
    [enriched]
  );

  const getOrderQty = (item) => {
    if (customOrderQty[item.prod.id] !== undefined) {
      return customOrderQty[item.prod.id];
    }
    return item.metrics.suggestedOrder;
  };

  // Group alert items by supplier for 1-tap WhatsApp per supplier!
  const supplierOrders = useMemo(() => {
    const map = new Map();
    for (const item of alertItems) {
      const qty = Number(getOrderQty(item)) || 0;
      if (qty <= 0) continue;
      if (!map.has(item.supplier)) {
        map.set(item.supplier, {
          supplier: item.supplier,
          icon: item.supplierIcon,
          items: [],
          estimatedTotal: 0,
        });
      }
      const group = map.get(item.supplier);
      const lineTotal = qty * item.unitCost;
      group.items.push({ ...item, orderQty: qty, lineTotal });
      group.estimatedTotal += lineTotal;
    }
    return Array.from(map.values());
  }, [alertItems, customOrderQty]);

  // Inventory value & total order estimate
  const totals = useMemo(() => {
    let inventoryValue = 0;
    let totalOrderCost = 0;
    for (const item of enriched) {
      if (item.metrics.inventarioFinal !== null && item.unitCost > 0) {
        inventoryValue += item.metrics.inventarioFinal * item.unitCost;
      }
    }
    for (const grp of supplierOrders) {
      totalOrderCost += grp.estimatedTotal;
    }
    return { inventoryValue, totalOrderCost };
  }, [enriched, supplierOrders]);

  const displayedItems = useMemo(() => {
    const base = showAllCatalog ? enriched : alertItems;
    if (selectedSupplier === 'ALL') return base;
    return base.filter((x) => x.supplier === selectedSupplier);
  }, [showAllCatalog, enriched, alertItems, selectedSupplier]);

  const buildSupplierWhatsAppText = (supplierName) => {
    const grp = supplierOrders.find((g) => g.supplier === supplierName);
    const lines = [
      `${getSupplierIcon(supplierName)} *PEDIDO — ${brandTitleUpper} (COCINA)*`,
      `🏪 *Proveedor:* ${supplierName}`,
      `📅 *Semana:* ${activeWeek?.dateLabel || ''}`,
      `────────────────────`,
    ];

    if (!grp || grp.items.length === 0) {
      lines.push('Sin productos pendientes para este proveedor.');
      return lines.join('\n');
    }

    for (const it of grp.items) {
      const costTag =
        it.unitCost > 0 ? ` — Est. ${formatMoney(it.lineTotal, currency)}` : '';
      const urg = it.metrics.stockStatus === 'out' ? ' 🔴(Urgente)' : '';
      lines.push(
        `• *${it.orderQty} ${it.prod.unit}* de *${it.prod.name}*${urg}${costTag}`
      );
    }

    if (grp.estimatedTotal > 0) {
      lines.push(`────────────────────`);
      lines.push(`💰 *Total Estimado:* ${formatMoney(grp.estimatedTotal, currency)}`);
    }
    lines.push(`\nFavor confirmar disponibilidad. ¡Gracias!`);
    return lines.join('\n');
  };

  const buildFullWhatsAppText = () => {
    const lines = [
      `🐂 *LISTA GENERAL DE COMPRAS — ${brandTitleUpper} (COCINA)*`,
      `📅 *Semana:* ${activeWeek?.dateLabel || ''}`,
      `────────────────────`,
    ];

    if (supplierOrders.length === 0) {
      lines.push('Sin productos pendientes por pedir.');
      return lines.join('\n');
    }

    for (const grp of supplierOrders) {
      lines.push(
        `\n${grp.icon} *${grp.supplier.toUpperCase()}*${
          grp.estimatedTotal > 0
            ? ` (${formatMoney(grp.estimatedTotal, currency)})`
            : ''
        }`
      );
      for (const it of grp.items) {
        const tag =
          it.metrics.stockStatus === 'out'
            ? '🔴 AGOTADO'
            : `🟠 Quedan ${formatQty(it.metrics.inventarioFinal)}`;
        lines.push(
          `• ${it.prod.name}: *Pedir ${it.orderQty} ${it.prod.unit}* (${tag})`
        );
      }
    }

    if (totals.totalOrderCost > 0) {
      lines.push(`\n────────────────────`);
      lines.push(
        `💰 *COSTO TOTAL ESTIMADO:* ${formatMoney(totals.totalOrderCost, currency)}`
      );
    }
    return lines.join('\n');
  };

  const copyToClipboard = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2300);
  };

  const handleSaveSupplierPhone = (supplierName, phoneVal) => {
    const next = savePhonesConfig({
      ...phones,
      suppliers: {
        ...(phones.suppliers || {}),
        [supplierName]: phoneVal,
      },
    });
    setPhones(next);
  };

  const handlePatchProduct = (prodId, patch) => {
    if (onUpdateProductFields) {
      onUpdateProductFields(prodId, patch);
    } else if (patch.minStock !== undefined && onUpdateProductMinStock) {
      onUpdateProductMinStock(prodId, patch.minStock);
    }
  };

  const outCount = alertItems.filter((x) => x.metrics.stockStatus === 'out').length;
  const lowCount = alertItems.filter((x) => x.metrics.stockStatus === 'low').length;

  return (
    <div className="no-print max-w-[1450px] mx-auto px-3 sm:px-5 pb-14 space-y-4 mt-3">
      {/* Header + Financial Summary */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-amber-600" />
              <span>Pedidos por Proveedor y Control de Costos</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
              Envía con <strong>1 toque</strong> el pedido separado a cada proveedor por WhatsApp y revisa cuánto costará surtir la cocina.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowPhonesBar((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                showPhonesBar
                  ? 'bg-[#0A0A0C] text-amber-400 border-amber-500'
                  : 'bg-stone-100 text-stone-700 border-stone-200 hover:bg-stone-200'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Teléfonos Proveedores</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAllCatalog((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                showAllCatalog
                  ? 'bg-[#0A0A0C] text-amber-300 border-stone-900'
                  : 'bg-stone-100 text-stone-700 border-stone-200 hover:bg-stone-200'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>
                {showAllCatalog
                  ? 'Ver solo faltantes'
                  : 'Configurar Costos / Proveedores (145)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openWhatsAppWithText(buildFullWhatsAppText())}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold bg-[#25D366] hover:bg-[#1EBE5D] text-stone-950 shadow-xs transition cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>WhatsApp Lista Completa</span>
            </button>

            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#1D6F42] hover:bg-[#165934] text-white shadow-xs transition cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>
          </div>
        </div>

        {/* KPI Cards Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
            <div className="text-[11px] font-bold uppercase text-rose-700">
              🔴 Agotados Hoy
            </div>
            <div className="text-xl font-extrabold text-rose-800 mt-0.5">
              {outCount} <span className="text-xs font-semibold">productos</span>
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
            <div className="text-[11px] font-bold uppercase text-amber-800">
              🟠 Por Agotarse
            </div>
            <div className="text-xl font-extrabold text-amber-900 mt-0.5">
              {lowCount} <span className="text-xs font-semibold">productos</span>
            </div>
          </div>

          <div className="bg-stone-950 text-white border border-amber-500/40 rounded-xl p-3">
            <div className="text-[11px] font-bold uppercase text-amber-400 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5" />
              <span>Pedido Estimado</span>
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-amber-300 mt-0.5">
              {formatMoney(totals.totalOrderCost, currency)}
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <div className="text-[11px] font-bold uppercase text-emerald-800">
              🏦 Valor en Cocina
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-emerald-900 mt-0.5">
              {formatMoney(totals.inventoryValue, currency)}
            </div>
          </div>
        </div>

        {/* Optional Supplier Phone Directory */}
        {showPhonesBar && (
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 space-y-2.5">
            <div className="text-xs font-extrabold text-stone-800">
              📞 Directorio rápido de WhatsApp de Proveedores (opcional — se guarda en este dispositivo):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {SUPPLIER_PRESETS.map((s) => (
                <div key={s.id} className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-stone-200">
                  <span className="text-sm">{s.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold text-stone-600 truncate">
                      {s.short}
                    </div>
                    <input
                      type="tel"
                      value={phones.suppliers?.[s.id] || ''}
                      onChange={(e) => handleSaveSupplierPhone(s.id, e.target.value)}
                      placeholder="Ej. 9988-7766"
                      className="w-full text-xs font-semibold text-stone-900 focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 1-Tap Supplier Order Cards */}
      {supplierOrders.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-stone-700 px-1">
            <Truck className="w-4 h-4 text-amber-600" />
            <span>Enviar Pedido Separado por Proveedor ({supplierOrders.length} proveedores con faltantes)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {supplierOrders.map((grp) => {
              const savedPhone = phones.suppliers?.[grp.supplier] || '';
              return (
                <div
                  key={grp.supplier}
                  className="bg-white rounded-2xl border border-stone-200 shadow-xs p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedSupplier(
                            selectedSupplier === grp.supplier ? 'ALL' : grp.supplier
                          )
                        }
                        className="flex items-center gap-2 text-left font-extrabold text-sm text-stone-900 hover:text-amber-700 cursor-pointer"
                      >
                        <span className="text-lg">{grp.icon}</span>
                        <span>{grp.supplier}</span>
                      </button>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900">
                        {grp.items.length} prod.
                      </span>
                    </div>

                    <ul className="mt-2.5 space-y-1 text-xs text-stone-700 max-h-32 overflow-y-auto pr-1">
                      {grp.items.map((it) => (
                        <li
                          key={it.prod.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate">
                            {it.metrics.stockStatus === 'out' ? '🔴' : '🟠'}{' '}
                            <strong>{it.prod.name}</strong>
                          </span>
                          <span className="font-extrabold text-stone-900 shrink-0">
                            Pedir {it.orderQty} {it.prod.unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2">
                    <div className="text-xs">
                      <span className="text-stone-400 font-semibold">Est.: </span>
                      <strong className="text-stone-900">
                        {grp.estimatedTotal > 0
                          ? formatMoney(grp.estimatedTotal, currency)
                          : 'Sin costo asig.'}
                      </strong>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(
                            buildSupplierWhatsAppText(grp.supplier),
                            grp.supplier
                          )
                        }
                        className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                        title="Copiar pedido de este proveedor"
                      >
                        {copiedKey === grp.supplier ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          openWhatsAppWithText(
                            buildSupplierWhatsAppText(grp.supplier),
                            savedPhone
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-stone-950 font-extrabold text-xs shadow-xs cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Pedir WhatsApp</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Supplier Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setSelectedSupplier('ALL')}
          className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
            selectedSupplier === 'ALL'
              ? 'bg-[#0A0A0C] text-amber-400 ring-1 ring-amber-500/50'
              : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
          }`}
        >
          Todos ({showAllCatalog ? enriched.length : alertItems.length})
        </button>
        {SUPPLIER_PRESETS.map((s) => {
          const count = (showAllCatalog ? enriched : alertItems).filter(
            (x) => x.supplier === s.id
          ).length;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedSupplier(s.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                selectedSupplier === s.id
                  ? 'bg-[#0A0A0C] text-amber-400 ring-1 ring-amber-500/50'
                  : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
              }`}
            >
              {s.icon} {s.short} ({count})
            </button>
          );
        })}
      </div>

      {/* Detailed Table */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
        {displayedItems.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <div className="text-3xl">✅</div>
            <h3 className="font-extrabold text-stone-800">
              Sin productos pendientes en este filtro
            </h3>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Activa el botón superior <strong>&ldquo;Configurar Costos / Proveedores (145)&rdquo;</strong> si deseas asignar precios unitarios o cambiar proveedores de cualquier producto.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-[#0A0A0C] text-amber-300 border-b border-stone-800 text-left">
                  <th className="px-3 py-2.5 font-bold">Producto</th>
                  <th className="px-3 py-2.5 font-bold">Proveedor</th>
                  <th className="px-2.5 py-2.5 font-bold text-center">Existencia</th>
                  <th className="px-2.5 py-2.5 font-bold text-center">Mínimo</th>
                  <th className="px-2.5 py-2.5 font-bold text-center">A Pedir</th>
                  <th className="px-2.5 py-2.5 font-bold text-center">
                    Costo Unit. ({currency})
                  </th>
                  <th className="px-3 py-2.5 font-bold text-right">Subtotal Est.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {displayedItems.map((item) => {
                  const orderQty = Number(getOrderQty(item)) || 0;
                  const lineTotal = orderQty * item.unitCost;
                  return (
                    <tr key={item.prod.id} className="hover:bg-amber-50/35">
                      <td className="px-3 py-2 font-bold text-stone-900">
                        <div className="flex items-center gap-1.5">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() =>
                                handlePatchProduct(item.prod.id, {
                                  criticalDaily: !item.critical,
                                })
                              }
                              title="Marcar / desmarcar como Crítico Nocturno Express"
                              className="cursor-pointer"
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  item.critical
                                    ? 'fill-amber-400 text-amber-500'
                                    : 'text-stone-300 hover:text-amber-400'
                                }`}
                              />
                            </button>
                          )}
                          <span>{item.prod.name}</span>
                          <span className="text-[11px] font-normal text-stone-400">
                            ({item.prod.unit})
                          </span>
                        </div>
                      </td>

                      <td className="px-3 py-2">
                        {isAdmin ? (
                          <select
                            value={item.supplier}
                            onChange={(e) =>
                              handlePatchProduct(item.prod.id, {
                                supplier: e.target.value,
                              })
                            }
                            className="px-2 py-1 rounded-lg border border-stone-200 bg-stone-50 text-xs font-semibold text-stone-800 focus:outline-none focus:border-amber-500"
                          >
                            {SUPPLIER_PRESETS.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.icon} {s.id}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs font-semibold text-stone-700">
                            {item.supplierIcon} {item.supplier}
                          </span>
                        )}
                      </td>

                      <td className="px-2.5 py-2 text-center">
                        {item.metrics.inventarioFinal === null ? (
                          <span className="text-stone-400">—</span>
                        ) : item.metrics.stockStatus === 'out' ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-800">
                            0 (Agotado)
                          </span>
                        ) : item.metrics.stockStatus === 'low' ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-900">
                            {formatQty(item.metrics.inventarioFinal)}
                          </span>
                        ) : (
                          <span className="font-bold text-emerald-700">
                            {formatQty(item.metrics.inventarioFinal)}
                          </span>
                        )}
                      </td>

                      <td className="px-2.5 py-2 text-center">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          disabled={!isAdmin}
                          value={item.prod.minStock ?? 0}
                          onChange={(e) =>
                            handlePatchProduct(item.prod.id, {
                              minStock: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-16 px-2 py-1 text-center rounded-lg border border-stone-200 font-bold text-stone-800 focus:outline-none focus:border-amber-500"
                        />
                      </td>

                      <td className="px-2.5 py-2 text-center">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={orderQty}
                          onChange={(e) =>
                            setCustomOrderQty((prev) => ({
                              ...prev,
                              [item.prod.id]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-18 px-2 py-1 text-center rounded-lg border-2 border-amber-300 bg-amber-50/50 font-extrabold text-stone-900 focus:outline-none focus:border-amber-600"
                        />
                      </td>

                      <td className="px-2.5 py-2 text-center">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          disabled={!isAdmin}
                          placeholder="0.00"
                          value={item.unitCost > 0 ? item.unitCost : ''}
                          onChange={(e) =>
                            handlePatchProduct(item.prod.id, {
                              unitCost:
                                e.target.value === ''
                                  ? 0
                                  : Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-22 px-2 py-1 text-center rounded-lg border border-stone-200 font-bold text-stone-800 focus:outline-none focus:border-amber-500"
                        />
                      </td>

                      <td className="px-3 py-2 text-right font-extrabold text-stone-900">
                        {lineTotal > 0 ? formatMoney(lineTotal, currency) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
