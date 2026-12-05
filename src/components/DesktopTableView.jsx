import React, { useState, useEffect } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Pencil,
  CopyCheck,
  RotateCcw,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { DAYS, computeRowMetrics, formatQty, isNum } from '../utils/inventoryMath';
import { COLOR_THEMES } from '../utils/themePresets';
import { isCriticalDailyProduct } from '../utils/cocinaSmartHelpers';

function NumericCellInput({
  value,
  onCommit,
  disabled,
  placeholder = '',
  rowIdx,
  colKey,
  className = '',
  title = '',
}) {
  const formatted = formatQty(value);
  const [draft, setDraft] = useState(formatted);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setDraft(formatQty(value));
    }
  }, [value, focused]);

  const commitValue = (raw) => {
    const trimmed = String(raw ?? '').trim().replace(',', '.');
    if (trimmed === '') {
      if (value !== null && value !== undefined && value !== '') {
        onCommit(null);
      }
      return;
    }
    const num = Number(trimmed);
    if (!Number.isNaN(num) && num >= 0) {
      if (num !== value) {
        onCommit(num);
      }
    } else {
      setDraft(formatted);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      commitValue(draft);
      const next = document.querySelector(
        `input[data-col="${colKey}"][data-row="${rowIdx + 1}"]`
      );
      if (next) {
        next.focus();
        next.select();
      } else {
        e.currentTarget.blur();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      commitValue(draft);
      const prev = document.querySelector(
        `input[data-col="${colKey}"][data-row="${rowIdx - 1}"]`
      );
      if (prev) {
        prev.focus();
        prev.select();
      }
    } else if (e.key === 'Escape') {
      setDraft(formatted);
      e.currentTarget.blur();
    }
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      disabled={disabled}
      data-row={rowIdx}
      data-col={colKey}
      value={focused ? draft : formatted}
      placeholder={placeholder}
      title={title}
      onFocus={(e) => {
        setFocused(true);
        setDraft(formatQty(value));
        e.target.select();
      }}
      onChange={(e) => {
        const v = e.target.value;
        if (/^[0-9]*[.,]?[0-9]*$/.test(v)) {
          setDraft(v);
          if (v === '') {
            onCommit(null);
          } else if (!v.endsWith('.') && !v.endsWith(',')) {
            const parsed = Number(v.replace(',', '.'));
            if (!Number.isNaN(parsed)) {
              onCommit(parsed);
            }
          }
        }
      }}
      onBlur={() => {
        setFocused(false);
        commitValue(draft);
      }}
      onKeyDown={handleKeyDown}
      className={`w-full h-8 text-center text-xs sm:text-[13px] bg-transparent focus:bg-amber-50/90 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-amber-500 transition disabled:cursor-not-allowed ${className}`}
    />
  );
}

export default function DesktopTableView({
  categories,
  groupedProducts,
  records,
  activeDay,
  setActiveDay,
  isWeekClosed,
  isAdmin = true,
  blindCountMode = false,
  themeId = 'cw_rojo',
  nowTick = 0,
  onUpdateField,
  onCopyPreviousToDay,
  onEditProduct,
  onAddProductInCategory,
  onToggleCriticalDaily,
  onOpenWasteEntry,
}) {
  const [collapsedCats, setCollapsedCats] = useState({});
  const theme = COLOR_THEMES[themeId] || COLOR_THEMES.cw_rojo;
  const isBlindForStaff = !isAdmin && Boolean(blindCountMode);

  const toggleCat = (catId) => {
    setCollapsedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  let runningRowIdx = 0;

  const totalVisible = groupedProducts.reduce((acc, g) => acc + g.items.length, 0);

  if (totalVisible === 0) {
    return (
      <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-8">
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center">
          <p className="text-stone-600 font-medium">
            No se encontraron productos con los filtros actuales.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="no-print max-w-[1600px] mx-auto px-2 sm:px-5 pb-12">
      <div className="bg-white rounded-xl border border-stone-300 shadow-sm overflow-hidden">
        {/* Helpful hint bar */}
        <div className="px-3 py-2 bg-stone-50 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
          <div className="flex items-center gap-3 flex-wrap">
            <span>
              💡 <strong>Tip rápido:</strong> Usa <kbd className="px-1.5 py-0.5 bg-white border border-stone-300 rounded text-[11px] font-mono">Enter</kbd> o <kbd className="px-1.5 py-0.5 bg-white border border-stone-300 rounded text-[11px] font-mono">↓</kbd> para bajar al siguiente producto como en Excel.
            </span>
            {isAdmin && (
              <>
                <span className="hidden md:inline text-stone-400">|</span>
                <span className="text-blue-800 font-semibold">
                  👑 Admin: Haz clic en <strong>✏️</strong> junto a cualquier producto para editarlo, o escribe directo en <strong>VENTA</strong>.
                </span>
              </>
            )}
            {isBlindForStaff && (
              <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-900 font-extrabold border border-rose-200">
                🔒 Modo Conteo Ciego: los conteos anteriores están ocultos para asegurar conteo físico real.
              </span>
            )}
          </div>
          <div className="text-[11px] text-stone-500">
            Haz clic en el encabezado de un día (Lun–Dom) para marcarlo como columna activa
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[1090px] text-xs">
            <thead>
              <tr className="border-b-2 border-stone-800 select-none">
                <th
                  className={`sticky left-0 z-20 ${theme.tableDescHeader} border-r px-3 py-2.5 text-left font-bold w-[250px] min-w-[215px] shadow-[1px_0_0_0_#57534e]`}
                >
                  Description
                </th>
                <th
                  className={`${theme.tableDescHeader} border-r px-2 py-2.5 text-center font-bold w-[74px]`}
                >
                  Presenta
                </th>
                <th
                  onClick={() => setActiveDay('inicial')}
                  className={`${theme.tableDescHeader} border-r px-1.5 py-2 text-center font-bold w-[82px] cursor-pointer transition ${
                    activeDay === 'inicial' ? 'ring-2 ring-inset ring-amber-400' : ''
                  }`}
                  title="Inventario Inicial de la semana"
                >
                  <div className="font-extrabold">Inventario</div>
                  <div className="text-[10px] font-normal opacity-80">Inicial</div>
                </th>

                {DAYS.map((d) => {
                  const isAct = activeDay === d.key;
                  return (
                    <th
                      key={d.key}
                      onClick={() => setActiveDay(d.key)}
                      className={`border-r border-stone-400 px-1 py-1.5 text-center font-bold w-[68px] cursor-pointer transition ${
                        isAct ? theme.tableDayActive : theme.tableDayHeader
                      }`}
                      title={`Conteo físico de ${d.full} (clic para activar)`}
                    >
                      <div className="flex items-center justify-center gap-0.5">
                        <span>{d.short}</span>
                      </div>
                      <div className="flex items-center justify-center gap-1 mt-0.5">
                        {isAct && (
                          <span className="text-[9px] px-1 rounded bg-stone-900 text-amber-300 font-bold">
                            ACTIVO
                          </span>
                        )}
                        {!isWeekClosed && !isBlindForStaff && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCopyPreviousToDay(d.key, d.full);
                            }}
                            className="text-stone-800/70 hover:text-stone-950 p-0.5 rounded hover:bg-white/40 cursor-pointer"
                            title={`Rellenar vacíos de ${d.full} con el conteo anterior`}
                          >
                            <CopyCheck className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </th>
                  );
                })}

                <th
                  className="bg-emerald-100 border-r border-stone-400 px-1.5 py-2 text-center font-bold w-[66px] text-emerald-950"
                  title="Entradas o compras recibidas durante la semana (opcional)"
                >
                  <div>+Entr.</div>
                  <div className="text-[9px] font-normal text-emerald-800">Surtido</div>
                </th>

                <th
                  className="bg-[#FF0000] text-white border-r border-stone-400 px-1.5 py-2 text-center font-bold w-[72px]"
                  title="Pérdidas, merma o producto dañado"
                >
                  Perdida
                </th>

                <th
                  className="bg-[#B4C6E7] text-stone-950 border-r border-stone-400 px-1.5 py-2 text-center font-bold w-[90px]"
                  title={
                    isAdmin
                      ? 'Administrador: escribe aquí para editar la Venta manualmente o déjala automática'
                      : 'Venta / Salida calculada (Inicial + Entradas - Final - Pérdida)'
                  }
                >
                  <div>VENTA</div>
                  <div className="text-[9px] font-normal text-stone-700">
                    {isAdmin ? 'Admin / Auto' : 'Auto'}
                  </div>
                </th>

                <th
                  className="bg-[#FFE699] text-stone-950 border-r border-stone-400 px-2 py-2 text-center font-bold w-[108px]"
                  title="Inventario Final (último conteo físico registrado)"
                >
                  <div>Inv. Final</div>
                  <div className="text-[9px] font-normal text-stone-600">Existencia</div>
                </th>

                {isAdmin && (
                  <th className="bg-stone-100 px-2 py-2 text-center font-semibold text-stone-600 w-[44px]">
                    Edit
                  </th>
                )}
              </tr>
            </thead>

            <tbody>
              {groupedProducts.map(({ category, items }) => {
                const isCollapsed = !!collapsedCats[category.id];
                const countedInCat = items.filter((p) => {
                  const rec = records[p.id] || {};
                  return isNum(rec[activeDay]);
                }).length;

                return (
                  <React.Fragment key={category.id}>
                    {/* Category Banner Row */}
                    <tr
                      onClick={() => toggleCat(category.id)}
                      className={`${theme.catBanner} cursor-pointer select-none transition`}
                    >
                      <td
                        colSpan={isAdmin ? 15 : 14}
                        className="px-3 py-1.5 font-extrabold text-xs sm:text-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {isCollapsed ? (
                              <ChevronRight className="w-4 h-4 opacity-85" />
                            ) : (
                              <ChevronDown className="w-4 h-4 opacity-85" />
                            )}
                            <span>{category.icon}</span>
                            <span>{category.excelName || category.name}</span>
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded-full ${theme.catBadge}`}
                            >
                              {items.length} productos
                            </span>
                          </div>

                          <div className="flex items-center gap-2.5">
                            {isAdmin && onAddProductInCategory && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onAddProductInCategory(category.id);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 text-[11px] font-extrabold transition cursor-pointer"
                                title={`Agregar nuevo producto en ${category.name}`}
                              >
                                <Plus className="w-3 h-3" />
                                <span className="hidden sm:inline">Producto</span>
                              </button>
                            )}
                            <span className={`text-xs font-semibold ${theme.catCountText}`}>
                              Contados (
                              {activeDay === 'inicial'
                                ? 'Inicial'
                                : DAYS.find((d) => d.key === activeDay)?.mobile}
                              ):{' '}
                              <strong>
                                {countedInCat}/{items.length}
                              </strong>
                            </span>
                          </div>
                        </div>
                      </td>
                    </tr>

                    {!isCollapsed &&
                      items.map((prod) => {
                        const rowIdx = runningRowIdx++;
                        const rec = records[prod.id] || {};
                        const m = computeRowMetrics(rec, prod);
                        const isJustEdited =
                          rec.lastAt && (nowTick || Date.now()) - rec.lastAt < 9000;

                        const nameCellBg =
                          prod.highlight === 'salmon'
                            ? 'bg-[#F4B084]'
                            : prod.highlight === 'yellow'
                            ? 'bg-[#FFFF00]'
                            : isJustEdited
                            ? 'bg-emerald-100'
                            : 'bg-white group-hover:bg-stone-50';

                        return (
                          <tr
                            key={prod.id}
                            className={`border-b border-stone-300 group transition-colors ${
                              isJustEdited ? 'bg-emerald-50/90' : 'hover:bg-amber-50/30'
                            }`}
                          >
                            {/* Sticky Product Name Cell with Direct Admin Edit Button */}
                            <td
                              onDoubleClick={() => isAdmin && onEditProduct(prod)}
                              className={`sticky left-0 z-10 ${nameCellBg} border-r border-stone-300 px-2.5 py-1 font-bold text-stone-900 shadow-[1px_0_0_0_#d6d3d1]`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-1 min-w-0">
                                  {isAdmin && onToggleCriticalDaily ? (
                                    <button
                                      type="button"
                                      onClick={() => onToggleCriticalDaily(prod)}
                                      className="text-[11px] leading-none shrink-0 cursor-pointer"
                                      title="Marcar / desmarcar como Crítico Nocturno Express"
                                    >
                                      {isCriticalDailyProduct(prod) ? '⭐' : '☆'}
                                    </button>
                                  ) : (
                                    isCriticalDailyProduct(prod) && (
                                      <span
                                        className="text-[11px] leading-none shrink-0"
                                        title="Control Diario Nocturno Express"
                                      >
                                        ⭐
                                      </span>
                                    )
                                  )}
                                  {isAdmin && (
                                    <button
                                      type="button"
                                      onClick={() => onEditProduct(prod)}
                                      className="p-0.5 rounded text-stone-400 hover:text-stone-950 hover:bg-black/10 transition shrink-0 cursor-pointer"
                                      title={`Editar "${prod.name}" o su venta`}
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                  )}
                                  <span
                                    className="truncate"
                                    title={
                                      isAdmin
                                        ? `${prod.name} (doble clic para editar)`
                                        : prod.name
                                    }
                                  >
                                    {prod.name}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  {rec.lastBy && (
                                    <span
                                      className="px-1 py-0.2 rounded text-[9px] font-semibold bg-stone-900/10 text-stone-700 max-w-[68px] truncate"
                                      title={`Última captura por: ${rec.lastBy}`}
                                    >
                                      {rec.lastBy}
                                    </span>
                                  )}
                                  {m.stockStatus === 'out' && (
                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-extrabold bg-rose-600 text-white">
                                      0
                                    </span>
                                  )}
                                  {m.stockStatus === 'low' && (
                                    <span
                                      className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-500/90 text-stone-950"
                                      title={`Stock bajo (Mínimo: ${m.minStock})`}
                                    >
                                      Bajo
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Presenta (Unit) */}
                            <td
                              onDoubleClick={() => isAdmin && onEditProduct(prod)}
                              className="border-r border-stone-300 px-1.5 py-1 text-center text-stone-700 bg-stone-50/40"
                            >
                              {prod.unit}
                            </td>

                            {/* Inventario Inicial */}
                            <td
                              className={`border-r border-stone-300 p-0 ${
                                activeDay === 'inicial' ? 'bg-emerald-50/60' : ''
                              }`}
                            >
                              {isBlindForStaff ? (
                                <div
                                  className="h-8 flex items-center justify-center text-[11px] text-stone-300 select-none"
                                  title="Oculto en Modo Conteo Ciego"
                                >
                                  🔒
                                </div>
                              ) : (
                                <NumericCellInput
                                  value={rec.inicial}
                                  disabled={isWeekClosed}
                                  rowIdx={rowIdx}
                                  colKey="inicial"
                                  className="font-semibold text-emerald-900"
                                  onCommit={(val) => onUpdateField(prod.id, 'inicial', val)}
                                />
                              )}
                            </td>

                            {/* Lunes .. Domingo */}
                            {DAYS.map((d) => {
                              const delta = m.dailyDeltas[d.key];
                              const isAct = activeDay === d.key;
                              const isLatest = m.lastDayKey === d.key && !m.isFinalManual;
                              const maskOtherDay = isBlindForStaff && !isAct;
                              return (
                                <td
                                  key={d.key}
                                  className={`relative border-r border-stone-300 p-0 ${
                                    isAct
                                      ? 'bg-emerald-50/80'
                                      : isLatest && !isBlindForStaff
                                      ? 'bg-amber-50/40'
                                      : ''
                                  }`}
                                >
                                  {maskOtherDay ? (
                                    <div
                                      onClick={() => setActiveDay(d.key)}
                                      className="h-8 flex items-center justify-center text-[11px] text-stone-300 cursor-pointer select-none"
                                      title={`Haz clic en el encabezado ${d.full} para capturar ese día`}
                                    >
                                      {isNum(rec[d.key]) ? '✓' : '·'}
                                    </div>
                                  ) : (
                                    <>
                                      <NumericCellInput
                                        value={rec[d.key]}
                                        disabled={isWeekClosed}
                                        rowIdx={rowIdx}
                                        colKey={d.key}
                                        title={
                                          !isBlindForStaff && delta !== undefined && delta !== 0
                                            ? `Variación vs conteo anterior: ${
                                                delta > 0 ? `+${delta}` : delta
                                              }`
                                            : `Conteo físico ${d.full}`
                                        }
                                        className="font-medium text-stone-900"
                                        onCommit={(val) => onUpdateField(prod.id, d.key, val)}
                                      />
                                      {!isBlindForStaff &&
                                        delta !== undefined &&
                                        delta !== 0 && (
                                          <span
                                            className={`pointer-events-none absolute bottom-0.5 right-1 text-[9px] font-semibold leading-none ${
                                              delta < 0
                                                ? 'text-stone-400'
                                                : 'text-emerald-600'
                                            }`}
                                          >
                                            {delta > 0 ? `+${delta}` : delta}
                                          </span>
                                        )}
                                    </>
                                  )}
                                </td>
                              );
                            })}

                            {/* +Entradas / Surtido */}
                            <td className="relative border-r border-stone-300 p-0 bg-emerald-50/25">
                              <NumericCellInput
                                value={rec.entradas}
                                disabled={isWeekClosed}
                                rowIdx={rowIdx}
                                colKey="entradas"
                                placeholder={
                                  m.needsRestockEntry > 0 ? `+${m.needsRestockEntry}?` : ''
                                }
                                className="font-semibold text-emerald-700 placeholder:text-amber-600 placeholder:font-bold"
                                title="Unidades ingresadas por compra/surtido en la semana"
                                onCommit={(val) => onUpdateField(prod.id, 'entradas', val)}
                              />
                              {!isWeekClosed &&
                                m.needsRestockEntry > 0 &&
                                !isNum(rec.entradas) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateField(
                                        prod.id,
                                        'entradas',
                                        m.needsRestockEntry
                                      )
                                    }
                                    className="absolute -top-1 right-0.5 bg-amber-500 text-stone-950 text-[9px] font-extrabold px-1 rounded shadow cursor-pointer hover:bg-amber-400"
                                    title={`El conteo subió +${m.needsRestockEntry}. Clic para registrar como entrada.`}
                                  >
                                    +{m.needsRestockEntry}
                                  </button>
                                )}
                            </td>

                            {/* Perdida */}
                            <td className="relative border-r border-stone-300 p-0 bg-rose-50/30 group/merma">
                              <NumericCellInput
                                value={rec.perdida}
                                disabled={isWeekClosed}
                                rowIdx={rowIdx}
                                colKey="perdida"
                                title={
                                  rec.mermaReason
                                    ? `Merma: ${rec.mermaReason}${
                                        rec.mermaNote ? ` · ${rec.mermaNote}` : ''
                                      }`
                                    : 'Pérdida / Merma (clic en 📝 para indicar motivo)'
                                }
                                className="font-bold text-rose-700"
                                onCommit={(val) => onUpdateField(prod.id, 'perdida', val)}
                              />
                              {!isWeekClosed && onOpenWasteEntry && (
                                <button
                                  type="button"
                                  onClick={() => onOpenWasteEntry(prod, 'merma')}
                                  className={`absolute bottom-0.5 right-0.5 text-[9px] font-bold px-1 rounded cursor-pointer transition ${
                                    rec.mermaReason
                                      ? 'bg-rose-600 text-white'
                                      : 'opacity-0 group-hover/merma:opacity-100 bg-rose-200 text-rose-900'
                                  }`}
                                  title={
                                    rec.mermaReason
                                      ? `Motivo: ${rec.mermaReason} (clic para ver/editar)`
                                      : 'Registrar merma con motivo'
                                  }
                                >
                                  {rec.mermaReason ? '📝' : '+Motivo'}
                                </button>
                              )}
                            </td>

                            {/* VENTA: Editable directly for Admin, Read-only for Staff */}
                            <td
                              className={`relative border-r border-stone-300 p-0 ${
                                m.isVentaManual ? 'bg-blue-100/80' : 'bg-blue-50/45'
                              }`}
                            >
                              {isAdmin ? (
                                <div className="flex items-center">
                                  <NumericCellInput
                                    value={m.isVentaManual ? rec.ventaManual : m.venta}
                                    disabled={isWeekClosed}
                                    rowIdx={rowIdx}
                                    colKey="ventaManual"
                                    placeholder="—"
                                    title={
                                      m.isVentaManual
                                        ? 'Venta fijada manualmente por Administrador'
                                        : 'Calculada automáticamente (escribe para editar la venta manualmente)'
                                    }
                                    className={`font-extrabold text-[13px] ${
                                      m.isVentaManual
                                        ? 'text-blue-950 underline decoration-blue-500 decoration-dotted'
                                        : m.venta !== null
                                        ? 'text-blue-800'
                                        : 'text-stone-400'
                                    }`}
                                    onCommit={(val) => {
                                      if (val === null) {
                                        onUpdateField(prod.id, 'ventaManual', null);
                                      } else if (val !== m.venta || m.isVentaManual) {
                                        onUpdateField(prod.id, 'ventaManual', val);
                                      }
                                    }}
                                  />
                                  {m.isVentaManual && !isWeekClosed && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateField(prod.id, 'ventaManual', null)
                                      }
                                      className="pr-1 text-blue-600 hover:text-blue-950 cursor-pointer shrink-0"
                                      title="Volver al cálculo automático de Venta"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                    </button>
                                  )}
                                  {!m.isVentaManual && m.needsRestockEntry > 0 && (
                                    <AlertCircle
                                      className="w-3.5 h-3.5 pr-0.5 text-amber-600 shrink-0"
                                      title={`El conteo final supera al inicial por +${m.needsRestockEntry}. Registra la compra en +Entr. o escribe la venta manual.`}
                                    />
                                  )}
                                </div>
                              ) : isBlindForStaff ? (
                                <div className="px-1.5 py-1 text-center flex items-center justify-center h-8 text-[11px] text-stone-300 select-none">
                                  🔒
                                </div>
                              ) : (
                                <div className="px-1.5 py-1 text-center flex items-center justify-center gap-1 h-8">
                                  <span
                                    className={`font-extrabold text-[13px] ${
                                      m.venta !== null ? 'text-blue-800' : 'text-stone-300'
                                    }`}
                                  >
                                    {m.venta !== null ? formatQty(m.venta) : '—'}
                                  </span>
                                  {m.needsRestockEntry > 0 && (
                                    <AlertCircle
                                      className="w-3.5 h-3.5 text-amber-600 shrink-0"
                                      title={`El conteo final supera al inicial por +${m.needsRestockEntry}.`}
                                    />
                                  )}
                                </div>
                              )}
                            </td>

                            {/* Inventario Final (Automático del último conteo o manual) */}
                            <td
                              className={`relative border-r border-stone-300 p-0 ${
                                m.stockStatus === 'out'
                                  ? 'bg-rose-100/80'
                                  : m.stockStatus === 'low'
                                  ? 'bg-amber-100/70'
                                  : 'bg-amber-50/30'
                              }`}
                            >
                              <div className="flex items-center">
                                {isBlindForStaff ? (
                                  <div className="w-full h-8 flex items-center justify-center text-[11px] text-stone-300 select-none">
                                    🔒
                                  </div>
                                ) : (
                                  <NumericCellInput
                                    value={
                                      m.isFinalManual ? rec.finalManual : m.inventarioFinal
                                    }
                                    disabled={isWeekClosed || !isAdmin}
                                    rowIdx={rowIdx}
                                    colKey="finalManual"
                                    title={
                                      m.isFinalManual
                                        ? 'Inventario Final fijado manualmente'
                                        : 'Calculado automáticamente del último día contado'
                                    }
                                    className={`font-extrabold ${
                                      m.stockStatus === 'out'
                                        ? 'text-rose-700'
                                        : m.stockStatus === 'low'
                                        ? 'text-amber-900'
                                        : 'text-stone-900'
                                    }`}
                                    onCommit={(val) => {
                                      if (val === null) {
                                        onUpdateField(prod.id, 'finalManual', null);
                                      } else if (val !== m.lastDayVal) {
                                        onUpdateField(prod.id, 'finalManual', val);
                                      }
                                    }}
                                  />
                                )}
                                {isAdmin && m.isFinalManual && !isWeekClosed && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateField(prod.id, 'finalManual', null)
                                    }
                                    className="pr-1 text-stone-400 hover:text-stone-800 cursor-pointer"
                                    title="Volver a cálculo automático según último día contado"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </td>

                            {/* Edit Product Action */}
                            {isAdmin && (
                              <td className="px-1 py-1 text-center">
                                <button
                                  type="button"
                                  onClick={() => onEditProduct(prod)}
                                  className="p-1 rounded hover:bg-stone-200 text-stone-500 hover:text-stone-900 transition cursor-pointer"
                                  title="Editar producto o venta"
                                >
                                  <Pencil className="w-3.5 h-3.5 mx-auto" />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
