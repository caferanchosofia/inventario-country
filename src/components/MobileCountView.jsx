import React, { useState } from 'react';
import {
  Minus,
  Plus,
  Check,
  Equal,
  PackagePlus,
  Flame,
  Pencil,
  CopyCheck,
  TrendingUp,
  RotateCcw,
  EyeOff,
} from 'lucide-react';
import {
  DAYS,
  computeRowMetrics,
  getPrevCountForField,
  isNum,
  round2,
  formatQty,
} from '../utils/inventoryMath';
import { COLOR_THEMES } from '../utils/themePresets';
import { isCriticalDailyProduct } from '../utils/cocinaSmartHelpers';

function TouchCounterCard({
  product,
  record = {},
  activeDay,
  isWeekClosed,
  isAdmin = true,
  isBlindForStaff = false,
  onUpdateField,
  onEditProduct,
  onToggleCriticalDaily,
  onOpenWasteEntry,
}) {
  const [showExtras, setShowExtras] = useState(false);

  const m = computeRowMetrics(record, product);
  const currentVal = isNum(record[activeDay]) ? round2(record[activeDay]) : null;
  const prev = isBlindForStaff ? null : getPrevCountForField(record, activeDay);
  const isLbs = String(product.unit || '').toLowerCase().includes('lb');
  const step = isLbs ? 0.5 : 1;

  const adjustValue = (delta) => {
    if (isWeekClosed) return;
    const base =
      currentVal !== null
        ? currentVal
        : !isBlindForStaff && prev
        ? prev.value
        : 0;
    const next = Math.max(0, round2(base + delta));
    onUpdateField(product.id, activeDay, next);
  };

  const highlightRing =
    product.highlight === 'salmon'
      ? 'border-l-4 border-l-[#EA7A3B] bg-orange-50/20'
      : product.highlight === 'yellow'
      ? 'border-l-4 border-l-yellow-400 bg-yellow-50/25'
      : 'border-l-4 border-l-transparent bg-white';

  return (
    <div
      className={`rounded-xl border border-stone-200 shadow-xs p-3.5 transition ${highlightRing} ${
        currentVal !== null ? 'ring-1 ring-emerald-500/25' : ''
      }`}
    >
      {/* Top row: Name + Badges + Edit */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {isAdmin && onToggleCriticalDaily ? (
              <button
                type="button"
                onClick={() => onToggleCriticalDaily(product)}
                className="cursor-pointer"
                title="Marcar / desmarcar como Crítico Nocturno Express"
              >
                <span className="text-sm">
                  {isCriticalDailyProduct(product) ? '⭐' : '☆'}
                </span>
              </button>
            ) : (
              isCriticalDailyProduct(product) && (
                <span title="Control Diario Nocturno Express">⭐</span>
              )
            )}
            <h3 className="font-bold text-stone-900 text-sm sm:text-base leading-snug">
              {product.name}
            </h3>
            <span className="px-1.5 py-0.5 text-[11px] font-medium rounded bg-stone-100 text-stone-600">
              {product.unit}
            </span>
            {currentVal !== null && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-100 text-emerald-800">
                <Check className="w-3 h-3" /> Contado
              </span>
            )}
            {m.stockStatus === 'out' && (
              <span className="px-1.5 py-0.5 text-[10px] font-extrabold rounded bg-rose-600 text-white">
                AGOTADO
              </span>
            )}
            {m.stockStatus === 'low' && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-400 text-stone-950">
                STOCK BAJO (≤{m.minStock})
              </span>
            )}
            {m.perdida > 0 && record.mermaReason && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-rose-100 text-rose-800">
                🗑️ {record.mermaReason}
              </span>
            )}
          </div>

          {/* Reference metrics (hidden in Blind Count Mode for Staff) */}
          <div className="mt-1 flex items-center gap-2.5 text-xs text-stone-500 flex-wrap">
            {isBlindForStaff ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                <EyeOff className="w-3 h-3 text-rose-500" />
                <span>Conteo físico ciego</span>
              </span>
            ) : (
              <>
                <span>
                  Inicial: <strong className="text-stone-700">{m.inicialVal ?? '—'}</strong>
                </span>
                {prev && (
                  <span>
                    Ant. ({prev.label}): <strong className="text-stone-800">{prev.value}</strong>
                  </span>
                )}
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setShowExtras((s) => !s)}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold cursor-pointer"
                    title="Toca para editar la Venta de este producto"
                  >
                    <span>
                      Venta: {m.venta ?? '—'}
                      {m.isVentaManual ? '*' : ''}
                    </span>
                    <Pencil className="w-2.5 h-2.5" />
                  </button>
                ) : (
                  <span>
                    Venta: <strong className="text-blue-700">{m.venta ?? '—'}</strong>
                  </span>
                )}
                <span>
                  Final: <strong className="text-stone-900">{m.inventarioFinal ?? '—'}</strong>
                </span>
              </>
            )}
            {record.lastBy && (
              <span className="text-emerald-800 font-semibold">
                · Por: {record.lastBy}
              </span>
            )}
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => onEditProduct(product)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-stone-600 hover:text-stone-950 bg-stone-100 hover:bg-amber-100 cursor-pointer shrink-0"
            title="Editar producto y ventas"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Editar</span>
          </button>
        )}
      </div>

      {/* Main Touch Stepper Row */}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          disabled={isWeekClosed}
          onClick={() => adjustValue(-step)}
          className="w-12 h-11 rounded-xl bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-800 flex items-center justify-center font-bold transition disabled:opacity-40 cursor-pointer shrink-0"
          aria-label="Restar"
        >
          <Minus className="w-5 h-5" />
        </button>

        <div className="relative flex-1">
          <input
            type="number"
            step="any"
            min="0"
            disabled={isWeekClosed}
            value={currentVal !== null ? currentVal : ''}
            placeholder={
              isBlindForStaff
                ? 'Contar físico'
                : prev
                ? `Ant: ${prev.value}`
                : 'Sin contar'
            }
            onChange={(e) => {
              const raw = e.target.value;
              onUpdateField(product.id, activeDay, raw === '' ? null : Number(raw));
            }}
            className={`w-full h-11 text-center text-lg font-extrabold rounded-xl border transition focus:outline-none focus:ring-2 focus:ring-amber-500 ${
              currentVal !== null
                ? 'bg-emerald-50/60 border-emerald-400 text-stone-950'
                : 'bg-stone-50 border-stone-200 text-stone-900 placeholder:text-stone-400 placeholder:text-xs placeholder:font-normal'
            }`}
          />
        </div>

        <button
          type="button"
          disabled={isWeekClosed}
          onClick={() => adjustValue(step)}
          className="w-12 h-11 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-stone-950 flex items-center justify-center font-bold shadow-xs transition disabled:opacity-40 cursor-pointer shrink-0"
          aria-label="Sumar"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Quick Action Bar: "= Igual que anterior", "+ Surtir | - Merma | Venta" */}
      <div className="mt-2.5 flex items-center justify-between gap-1.5 flex-wrap">
        <div className="flex items-center gap-1.5">
          {!isWeekClosed && prev && currentVal !== prev.value && (
            <button
              type="button"
              onClick={() => onUpdateField(product.id, activeDay, prev.value)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-stone-100 hover:bg-emerald-100 text-stone-700 hover:text-emerald-900 transition cursor-pointer"
            >
              <Equal className="w-3.5 h-3.5" />
              <span>Igual ({prev.value})</span>
            </button>
          )}
          {!isWeekClosed && currentVal === null && !prev && (
            <button
              type="button"
              onClick={() => onUpdateField(product.id, activeDay, 0)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-stone-100 hover:bg-rose-100 text-stone-600 hover:text-rose-800 transition cursor-pointer"
            >
              Marcar 0 (Agotado)
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {!isWeekClosed && onOpenWasteEntry && (
            <>
              <button
                type="button"
                onClick={() => onOpenWasteEntry(product, 'entrada')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-pointer"
                title="Registrar entrada de mercancía"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                <span>+{m.entradasVal || 0}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenWasteEntry(product, 'merma')}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 cursor-pointer"
                title="Registrar pérdida o merma con motivo"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>-{m.perdidaVal || 0}</span>
              </button>
            </>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowExtras((s) => !s)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 cursor-pointer"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>V:{m.venta ?? 0}</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable Restock, Waste & Admin Sales Mini Panel */}
      {(showExtras || m.needsRestockEntry > 0) && (
        <div className="mt-2.5 pt-2.5 border-t border-stone-200 space-y-2 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-2">
              <label className="block text-[11px] font-bold text-emerald-900 mb-1">
                + Entrada / Surtido
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  step="any"
                  disabled={isWeekClosed}
                  value={formatQty(record.entradas)}
                  placeholder="0"
                  onChange={(e) =>
                    onUpdateField(
                      product.id,
                      'entradas',
                      e.target.value === '' ? null : Number(e.target.value)
                    )
                  }
                  className="w-full px-2 py-1 rounded bg-white border border-emerald-300 text-center font-bold text-emerald-900"
                />
                {!isWeekClosed && m.needsRestockEntry > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateField(
                        product.id,
                        'entradas',
                        round2((m.entradasVal || 0) + m.needsRestockEntry)
                      )
                    }
                    className="px-2 py-1 rounded bg-amber-500 text-stone-950 font-bold whitespace-nowrap cursor-pointer"
                  >
                    +{m.needsRestockEntry}
                  </button>
                )}
              </div>
            </div>

            <div className="bg-rose-50/70 border border-rose-200 rounded-lg p-2">
              <label className="block text-[11px] font-bold text-rose-900 mb-1">
                - Pérdida / Merma
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  step="any"
                  disabled={isWeekClosed}
                  value={formatQty(record.perdida)}
                  placeholder="0"
                  onChange={(e) =>
                    onUpdateField(
                      product.id,
                      'perdida',
                      e.target.value === '' ? null : Number(e.target.value)
                    )
                  }
                  className="w-full px-2 py-1 rounded bg-white border border-rose-300 text-center font-bold text-rose-800"
                />
                {!isWeekClosed && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateField(
                        product.id,
                        'perdida',
                        round2((m.perdidaVal || 0) + 1)
                      )
                    }
                    className="px-2 py-1 rounded bg-rose-600 text-white font-bold cursor-pointer"
                  >
                    +1
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Admin Sales Editor */}
          {isAdmin && (
            <div className="bg-blue-50/80 border border-blue-200 rounded-lg p-2.5">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-extrabold text-blue-950 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-blue-700" />
                  <span>
                    Venta Semana {m.isVentaManual ? '(Manual Admin)' : '(Auto)'}
                  </span>
                </label>
                {m.isVentaManual && !isWeekClosed && (
                  <button
                    type="button"
                    onClick={() => onUpdateField(product.id, 'ventaManual', null)}
                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-blue-700 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Volver a Auto
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0"
                  step="any"
                  disabled={isWeekClosed}
                  value={
                    m.isVentaManual
                      ? formatQty(record.ventaManual)
                      : formatQty(m.venta)
                  }
                  placeholder="0"
                  onChange={(e) =>
                    onUpdateField(
                      product.id,
                      'ventaManual',
                      e.target.value === '' ? null : Number(e.target.value)
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-white border border-blue-300 text-center font-extrabold text-blue-900"
                />
                {!isWeekClosed && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateField(
                        product.id,
                        'ventaManual',
                        round2((m.venta || 0) + step)
                      )
                    }
                    className="px-2.5 py-1.5 rounded bg-blue-600 text-white font-bold cursor-pointer shrink-0"
                  >
                    +{step}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function MobileCountView({
  groupedProducts,
  records,
  activeDay,
  setActiveDay,
  isWeekClosed,
  isAdmin = true,
  blindCountMode = false,
  themeId = 'cw_rojo',
  totalProductsCount,
  allProducts,
  onUpdateField,
  onCopyPreviousToDay,
  onEditProduct,
  onAddProductInCategory,
  onToggleCriticalDaily,
  onOpenWasteEntry,
}) {
  const theme = COLOR_THEMES[themeId] || COLOR_THEMES.cw_rojo;
  const isBlindForStaff = !isAdmin && Boolean(blindCountMode);
  const dayOptions = isBlindForStaff
    ? DAYS.map((d) => ({ key: d.key, label: d.mobile, full: d.full }))
    : [
        { key: 'inicial', label: 'Inicial', full: 'Inventario Inicial' },
        ...DAYS.map((d) => ({ key: d.key, label: d.mobile, full: d.full })),
      ];

  const countForColumn = (colKey) =>
    allProducts.filter((p) => isNum((records[p.id] || {})[colKey])).length;

  const activeObj = dayOptions.find((d) => d.key === activeDay) || dayOptions[1];

  return (
    <div className="no-print max-w-[1600px] mx-auto px-3 sm:px-5 pb-14 space-y-4">
      {/* Sticky Day Pill Selector */}
      <div className="sticky top-[104px] z-20 bg-[#FAF7F2]/95 backdrop-blur-xs py-2 border-b border-stone-200">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-xs sm:text-sm font-bold text-stone-800">
            Capturando columna:{' '}
            <span className="text-emerald-800 underline decoration-amber-500 decoration-2">
              {activeObj.full}
            </span>
          </div>
          {!isWeekClosed && activeDay !== 'inicial' && !isBlindForStaff && (
            <button
              type="button"
              onClick={() => onCopyPreviousToDay(activeDay, activeObj.full)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white border border-stone-300 hover:bg-stone-100 text-stone-700 cursor-pointer"
            >
              <CopyCheck className="w-3.5 h-3.5 text-emerald-700" />
              <span>Copiar anterior a vacíos</span>
            </button>
          )}
          {isBlindForStaff && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-extrabold bg-rose-100 text-rose-900 border border-rose-200">
              <EyeOff className="w-3.5 h-3.5" />
              <span>Modo Conteo Ciego Activo</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {dayOptions.map((d) => {
            const c = countForColumn(d.key);
            const isSelected = activeDay === d.key;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => setActiveDay(d.key)}
                className={`flex flex-col items-center min-w-[66px] px-2.5 py-1.5 rounded-xl border text-xs transition cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-[#0A0A0C] text-amber-400 border-amber-500 shadow-sm'
                    : 'bg-white text-stone-700 border-stone-200 hover:border-amber-400'
                }`}
              >
                <span className="font-bold">{d.label}</span>
                <span
                  className={`text-[10px] mt-0.5 ${
                    isSelected ? 'text-stone-300' : 'text-stone-400'
                  }`}
                >
                  {c}/{totalProductsCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grouped Touch Cards */}
      {groupedProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-stone-600">
          No hay productos que coincidan con la búsqueda o filtro seleccionado.
        </div>
      ) : (
        groupedProducts.map(({ category, items }) => (
          <section key={category.id} className="space-y-2.5">
            <div
              className={`${theme.mobileCatBanner} px-3.5 py-2 rounded-xl font-extrabold text-sm flex items-center justify-between shadow-xs`}
            >
              <div className="flex items-center gap-2">
                <span>{category.icon}</span>
                <span>{category.name}</span>
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && onAddProductInCategory && (
                  <button
                    type="button"
                    onClick={() => onAddProductInCategory(category.id)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-extrabold transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Producto</span>
                  </button>
                )}
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${theme.catBadge}`}>
                  {items.length} prod.
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {items.map((prod) => (
                <TouchCounterCard
                  key={prod.id}
                  product={prod}
                  record={records[prod.id]}
                  activeDay={activeDay}
                  isWeekClosed={isWeekClosed}
                  isAdmin={isAdmin}
                  isBlindForStaff={isBlindForStaff}
                  onUpdateField={onUpdateField}
                  onEditProduct={onEditProduct}
                  onToggleCriticalDaily={onToggleCriticalDaily}
                  onOpenWasteEntry={onOpenWasteEntry}
                />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
