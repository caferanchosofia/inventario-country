import React, { useMemo } from 'react';
import {
  BarChart3,
  Flame,
  TrendingUp,
  ShieldAlert,
  EyeOff,
  Eye,
  Wallet,
  ArrowUpRight,
  CheckCircle2,
  Star,
} from 'lucide-react';
import { DAYS, computeRowMetrics, formatQty, isNum, round2 } from '../utils/inventoryMath';
import {
  WASTE_REASONS,
  getProductUnitCost,
  isCriticalDailyProduct,
  formatMoney,
} from '../utils/cocinaSmartHelpers';

export default function ExecutiveAnalyticsView({
  products,
  weeks,
  activeWeek,
  records,
  currency = 'L',
  blindCountMode = false,
  onToggleBlindCountMode,
  onUpdateField,
}) {
  // Find previous week (if any) to compare consumption spikes
  const prevWeek = useMemo(() => {
    if (!Array.isArray(weeks) || weeks.length < 2 || !activeWeek) return null;
    const idx = weeks.findIndex((w) => w.id === activeWeek.id);
    if (idx >= 0 && idx + 1 < weeks.length) return weeks[idx + 1];
    return weeks.find((w) => w.id !== activeWeek.id) || null;
  }, [weeks, activeWeek]);

  const analytics = useMemo(() => {
    const activeProds = (products || []).filter((p) => p.active !== false);

    let inventoryValue = 0;
    let totalMermaQty = 0;
    let totalMermaCost = 0;
    let totalConsumoQty = 0;
    let totalConsumoCost = 0;

    const reasonMap = new Map();
    for (const r of WASTE_REASONS) {
      reasonMap.set(r.id, { ...r, qty: 0, cost: 0, count: 0 });
    }
    const uncategorizedReason = {
      id: 'Sin motivo especificado',
      icon: '❓',
      short: 'Sin motivo',
      color: '#94A3B8',
      qty: 0,
      cost: 0,
      count: 0,
    };

    const mermaRows = [];
    const consumptionRows = [];
    const auditFlags = [];

    for (const prod of activeProds) {
      const rec = records?.[prod.id] || {};
      const m = computeRowMetrics(rec, prod);
      const unitCost = getProductUnitCost(prod);
      const isCrit = isCriticalDailyProduct(prod);

      if (m.inventarioFinal !== null && unitCost > 0) {
        inventoryValue += m.inventarioFinal * unitCost;
      }

      if (m.perdidaVal > 0) {
        const lineCost = m.perdidaVal * unitCost;
        totalMermaQty = round2(totalMermaQty + m.perdidaVal);
        totalMermaCost += lineCost;

        const rKey = rec.mermaReason || '';
        if (reasonMap.has(rKey)) {
          const bucket = reasonMap.get(rKey);
          bucket.qty = round2(bucket.qty + m.perdidaVal);
          bucket.cost += lineCost;
          bucket.count += 1;
        } else {
          uncategorizedReason.qty = round2(uncategorizedReason.qty + m.perdidaVal);
          uncategorizedReason.cost += lineCost;
          uncategorizedReason.count += 1;
        }

        mermaRows.push({
          prod,
          qty: m.perdidaVal,
          cost: lineCost,
          reason: rec.mermaReason || 'Sin motivo especificado',
          note: rec.mermaNote || '',
          by: rec.mermaBy || rec.lastBy || 'Personal',
        });
      }

      if (m.venta !== null && m.venta > 0) {
        const lineConsumoCost = m.venta * unitCost;
        totalConsumoQty = round2(totalConsumoQty + m.venta);
        totalConsumoCost += lineConsumoCost;

        // Compare against previous week if available
        let prevVenta = null;
        let spikePct = null;
        if (prevWeek?.records?.[prod.id]) {
          const pm = computeRowMetrics(prevWeek.records[prod.id], prod);
          if (pm.venta !== null && pm.venta > 0) {
            prevVenta = pm.venta;
            spikePct = Math.round(((m.venta - pm.venta) / pm.venta) * 100);
          }
        }

        consumptionRows.push({
          prod,
          isCrit,
          venta: m.venta,
          cost: lineConsumoCost,
          prevVenta,
          spikePct,
        });
      }

      // Audit Check 1: Count increased without +Entrada
      if (m.needsRestockEntry > 0 && !isNum(rec.entradas)) {
        auditFlags.push({
          id: `restock-${prod.id}`,
          type: 'unlogged_entry',
          severity: 'amber',
          prod,
          title: `El conteo subió +${formatQty(m.needsRestockEntry)} ${prod.unit} sin registrar +Entrada`,
          detail: `Revisa si ingresó mercancía de proveedor y faltó anotarla en +Entradas para que la venta cuadre.`,
          suggestedEntry: m.needsRestockEntry,
        });
      }

      // Audit Check 2: Sharp single-day drop (>55% drop in a critical item)
      if (isCrit) {
        let prevVal = isNum(rec.inicial) ? Number(rec.inicial) : null;
        for (const d of DAYS) {
          if (isNum(rec[d.key])) {
            const cur = Number(rec[d.key]);
            if (prevVal !== null && prevVal >= 4) {
              const drop = prevVal - cur;
              if (drop / prevVal >= 0.55 && drop >= 3) {
                auditFlags.push({
                  id: `drop-${prod.id}-${d.key}`,
                  type: 'sharp_drop',
                  severity: 'rose',
                  prod,
                  title: `Caída fuerte en ${d.full}: de ${prevVal} a ${cur} ${prod.unit} (-${round2(drop)})`,
                  detail: `Insumo crítico ★ bajó más del 55% en un solo día${
                    rec.lastBy ? ` (capturado por ${rec.lastBy})` : ''
                  }. Confirma con ventas de caja.`,
                });
                break;
              }
            }
            prevVal = cur;
          }
        }
      }
    }

    const reasonList = Array.from(reasonMap.values());
    if (uncategorizedReason.qty > 0) {
      reasonList.push(uncategorizedReason);
    }
    reasonList.sort((a, b) => b.qty - a.qty);

    consumptionRows.sort((a, b) => {
      if (b.cost !== a.cost) return b.cost - a.cost;
      return b.venta - a.venta;
    });

    mermaRows.sort((a, b) => b.qty - a.qty);

    return {
      inventoryValue,
      totalMermaQty,
      totalMermaCost,
      totalConsumoQty,
      totalConsumoCost,
      reasonList,
      mermaRows,
      topConsumption: consumptionRows.slice(0, 10),
      auditFlags,
    };
  }, [products, records, prevWeek]);

  const maxConsumo = Math.max(
    1,
    ...analytics.topConsumption.map((x) => x.venta || 0)
  );

  return (
    <div className="no-print max-w-[1450px] mx-auto px-3 sm:px-5 pb-14 space-y-4 mt-3">
      {/* Top Executive Header + Blind Mode Quick Control */}
      <div className="bg-[#0A0A0C] text-white rounded-2xl p-4 sm:p-5 border border-amber-500/40 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Panel Ejecutivo del Dueño</span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-white">
            Control de Fugas, Mermas y Consumo Semanal
          </h2>
          <p className="text-xs text-stone-300 mt-0.5">
            Semana analizada: <strong className="text-amber-300">{activeWeek?.dateLabel}</strong>
            {prevWeek ? ` · Comparando contra ${prevWeek.dateLabel}` : ''}
          </p>
        </div>

        {/* Blind Count Mode Switch right on the Owner's Dashboard */}
        <div className="bg-white/5 border border-white/15 rounded-xl p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {blindCountMode ? (
              <div className="w-9 h-9 rounded-lg bg-amber-500 text-stone-950 flex items-center justify-center shrink-0">
                <EyeOff className="w-5 h-5" />
              </div>
            ) : (
              <div className="w-9 h-9 rounded-lg bg-stone-800 text-stone-300 flex items-center justify-center shrink-0">
                <Eye className="w-5 h-5" />
              </div>
            )}
            <div>
              <div className="text-xs font-extrabold text-amber-300">
                Modo Conteo Ciego: {blindCountMode ? 'ENCENDIDO' : 'APAGADO'}
              </div>
              <div className="text-[11px] text-stone-400">
                {blindCountMode
                  ? 'Empleados no ven conteos previos al contar'
                  : 'Empleados pueden ver el conteo anterior'}
              </div>
            </div>
          </div>

          {onToggleBlindCountMode && (
            <button
              type="button"
              onClick={() => onToggleBlindCountMode(!blindCountMode)}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer shrink-0 ${
                blindCountMode
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
                  : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
              }`}
            >
              {blindCountMode ? '🔒 Activo' : 'Activar Ciego'}
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
            <span>VALOR EN BODEGA</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-stone-900 mt-1">
            {formatMoney(analytics.inventoryValue, currency)}
          </div>
          <p className="text-[11px] text-stone-500 mt-1">
            Según existencias actuales y costos cargados
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-rose-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-rose-700">
            <span>MERMAS SEMANA</span>
            <Flame className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-rose-700 mt-1">
            {analytics.totalMermaCost > 0
              ? formatMoney(analytics.totalMermaCost, currency)
              : `${analytics.totalMermaQty} uds`}
          </div>
          <p className="text-[11px] text-stone-500 mt-1">
            {analytics.totalMermaQty} uds/lbs perdidas en {analytics.mermaRows.length} prod.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-blue-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-blue-800">
            <span>CONSUMO / SALIDA</span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-blue-900 mt-1">
            {analytics.totalConsumoQty} <span className="text-xs font-bold">uds/lbs</span>
          </div>
          <p className="text-[11px] text-stone-500 mt-1">
            Costo insumo salido: {formatMoney(analytics.totalConsumoCost, currency)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-amber-800">
            <span>ALERTAS AUDITORÍA</span>
            <ShieldAlert className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-stone-900 mt-1">
            {analytics.auditFlags.length}
          </div>
          <p className="text-[11px] text-stone-500 mt-1">
            Variaciones inusuales o entradas sin anotar
          </p>
        </div>
      </div>

      {/* Main 2-Column Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Left: Waste Breakdown by Reason */}
        <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-xs space-y-4">
          <div>
            <h3 className="font-extrabold text-stone-900 text-sm sm:text-base flex items-center gap-2">
              <Flame className="w-4 h-4 text-rose-600" />
              <span>¿Por qué se está perdiendo producto? (Mermas por Motivo)</span>
            </h3>
            <p className="text-xs text-stone-500">
              Distribución acumulada de pérdidas reportadas esta semana.
            </p>
          </div>

          {analytics.totalMermaQty === 0 ? (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-6 text-center space-y-1">
              <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
              <div className="text-sm font-extrabold text-emerald-950">
                ¡Cero mermas registradas en esta semana!
              </div>
              <p className="text-xs text-emerald-800">
                Cuando el personal descuente una pérdida con motivo, aparecerá desglosada aquí.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                {analytics.reasonList
                  .filter((r) => r.qty > 0)
                  .map((r) => {
                    const pct = Math.round(
                      (r.qty / Math.max(0.001, analytics.totalMermaQty)) * 100
                    );
                    return (
                      <div key={r.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-stone-800">
                            {r.icon} {r.id}
                          </span>
                          <span className="font-extrabold text-stone-900">
                            {r.qty} uds ({pct}%)
                            {r.cost > 0 ? ` · ${formatMoney(r.cost, currency)}` : ''}
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(4, pct)}%`,
                              backgroundColor: r.color || '#E11D48',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div className="pt-3 border-t border-stone-100 space-y-1.5 max-h-48 overflow-y-auto">
                <div className="text-[11px] font-extrabold uppercase text-stone-500">
                  Detalle por Producto y Responsable:
                </div>
                {analytics.mermaRows.map((row) => (
                  <div
                    key={row.prod.id}
                    className="flex items-center justify-between gap-2 text-xs bg-rose-50/50 border border-rose-100 rounded-lg px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <strong className="text-stone-900">{row.prod.name}</strong>{' '}
                      <span className="text-rose-700 font-bold">
                        (-{row.qty} {row.prod.unit})
                      </span>
                      <div className="text-[11px] text-stone-600 truncate">
                        {row.reason}
                        {row.note ? ` · "${row.note}"` : ''} · Por:{' '}
                        <strong>{row.by}</strong>
                      </div>
                    </div>
                    {row.cost > 0 && (
                      <span className="font-extrabold text-rose-800 shrink-0">
                        {formatMoney(row.cost, currency)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Right: Top 10 Consumption + Week-over-Week Comparison */}
        <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-xs space-y-4">
          <div>
            <h3 className="font-extrabold text-stone-900 text-sm sm:text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              <span>Top 10 Insumos de Mayor Salida / Consumo</span>
            </h3>
            <p className="text-xs text-stone-500">
              Insumos con mayor movimiento esta semana y alerta si subió el gasto vs. la semana pasada.
            </p>
          </div>

          {analytics.topConsumption.length === 0 ? (
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-6 text-center text-xs text-stone-500">
              Captura Inventario Inicial y al menos un día de conteo para visualizar el ranking de consumo semanal.
            </div>
          ) : (
            <div className="space-y-2.5">
              {analytics.topConsumption.map((item, idx) => {
                const widthPct = Math.round((item.venta / maxConsumo) * 100);
                const isHighSpike = item.spikePct !== null && item.spikePct >= 25;
                return (
                  <div key={item.prod.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-stone-900 text-amber-400 text-[10px] font-extrabold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        {item.isCrit && (
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500 shrink-0" />
                        )}
                        <span className="font-bold text-stone-900 truncate">
                          {item.prod.name}
                        </span>
                        {isHighSpike && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 text-[10px] font-extrabold shrink-0">
                            <ArrowUpRight className="w-3 h-3" />+{item.spikePct}% vs ant.
                          </span>
                        )}
                      </div>

                      <span className="font-extrabold text-blue-900 shrink-0">
                        {formatQty(item.venta)} {item.prod.unit}
                        {item.cost > 0
                          ? ` (${formatMoney(item.cost, currency)})`
                          : ''}
                      </span>
                    </div>

                    <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isHighSpike ? 'bg-rose-500' : 'bg-blue-600'
                        }`}
                        style={{ width: `${Math.max(5, widthPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Audit Section: Suspicious Variations & Unlogged Restocks */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold text-stone-900 text-sm sm:text-base flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <span>Auditoría Anti-Fugas y Variaciones Inusuales</span>
            </h3>
            <p className="text-xs text-stone-500">
              Detecta automáticamente caídas bruscas en cortes/mariscos o conteos que subieron sin anotar factura de entrada.
            </p>
          </div>
        </div>

        {analytics.auditFlags.length === 0 ? (
          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex items-center gap-3 text-xs text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <strong>Todo cuadra en orden:</strong> No se detectan saltos sin entrada ni caídas anormales en productos críticos esta semana.
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {analytics.auditFlags.map((flag) => (
              <div
                key={flag.id}
                className={`rounded-xl p-3 border flex items-start justify-between gap-3 text-xs ${
                  flag.severity === 'rose'
                    ? 'bg-rose-50/70 border-rose-200 text-rose-950'
                    : 'bg-amber-50/70 border-amber-200 text-amber-950'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-extrabold">
                    {flag.severity === 'rose' ? '🔴 ' : '🟠 '}
                    {flag.prod.name}: {flag.title}
                  </div>
                  <p className="text-[11px] opacity-85">{flag.detail}</p>
                </div>

                {flag.suggestedEntry && onUpdateField && activeWeek?.status !== 'closed' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateField(
                        flag.prod.id,
                        'entradas',
                        flag.suggestedEntry,
                        flag.prod.name
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold whitespace-nowrap cursor-pointer shrink-0"
                  >
                    +{flag.suggestedEntry} Entrada
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
