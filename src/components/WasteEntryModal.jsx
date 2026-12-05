import React, { useState, useEffect } from 'react';
import { X, Trash2, PackagePlus, Check } from 'lucide-react';
import { WASTE_REASONS, getProductSupplier } from '../utils/cocinaSmartHelpers';
import { round2 } from '../utils/inventoryMath';

export default function WasteEntryModal({
  isOpen,
  mode = 'merma', // 'merma' | 'entrada'
  product,
  record,
  userName,
  onClose,
  onConfirm,
}) {
  const [addQty, setAddQty] = useState('1');
  const [replaceTotal, setReplaceTotal] = useState(false);
  const [reason, setReason] = useState(WASTE_REASONS[0].id);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (isOpen && product) {
      setAddQty('1');
      setReplaceTotal(false);
      setReason(record?.mermaReason || WASTE_REASONS[0].id);
      setNote('');
    }
  }, [isOpen, product, mode, record?.mermaReason]);

  if (!isOpen || !product) return null;

  const isMerma = mode === 'merma';
  const currentTotal = Number(
    isMerma ? record?.perdida || 0 : record?.entradas || 0
  );
  const parsedQty = Number(addQty);
  const validQty = Number.isFinite(parsedQty) && parsedQty >= 0 ? parsedQty : 0;
  const nextTotal = replaceTotal
    ? round2(validQty)
    : round2(currentTotal + validQty);

  const existingLogs = Array.isArray(
    isMerma ? record?.mermaLog : record?.entradaLog
  )
    ? isMerma
      ? record.mermaLog
      : record.entradaLog
    : [];

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!replaceTotal && validQty <= 0) return;

    const now = Date.now();
    const author = userName || 'Personal';

    if (isMerma) {
      const entry = {
        qty: replaceTotal ? nextTotal : validQty,
        reason,
        note: note.trim(),
        by: author,
        ts: now,
      };
      const nextLog = replaceTotal && nextTotal === 0 ? [] : [entry, ...existingLogs.slice(0, 14)];
      onConfirm({
        productId: product.id,
        field: 'perdida',
        value: nextTotal === 0 ? null : nextTotal,
        meta: {
          mermaReason: nextTotal === 0 ? '' : reason,
          mermaNote: nextTotal === 0 ? '' : note.trim(),
          mermaBy: author,
          mermaAt: now,
          mermaLog: nextLog,
        },
      });
    } else {
      const entry = {
        qty: replaceTotal ? nextTotal : validQty,
        note: note.trim() || getProductSupplier(product),
        by: author,
        ts: now,
      };
      const nextLog = replaceTotal && nextTotal === 0 ? [] : [entry, ...existingLogs.slice(0, 14)];
      onConfirm({
        productId: product.id,
        field: 'entradas',
        value: nextTotal === 0 ? null : nextTotal,
        meta: {
          entradaNote: nextTotal === 0 ? '' : entry.note,
          entradaBy: author,
          entradaAt: now,
          entradaLog: nextLog,
        },
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-stone-200 overflow-hidden">
        <div
          className={`px-5 py-4 text-white flex items-center justify-between ${
            isMerma
              ? 'bg-gradient-to-r from-rose-950 via-[#22090C] to-[#0A0A0C] border-b border-rose-500/40'
              : 'bg-gradient-to-r from-emerald-950 via-[#0B2218] to-[#0A0A0C] border-b border-emerald-500/40'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {isMerma ? (
              <Trash2 className="w-5 h-5 text-rose-400 shrink-0" />
            ) : (
              <PackagePlus className="w-5 h-5 text-emerald-400 shrink-0" />
            )}
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base truncate">
                {isMerma
                  ? 'Registrar Merma / Pérdida'
                  : 'Registrar +Entrada de Mercancía'}
              </h3>
              <p className="text-xs text-amber-300 font-semibold truncate">
                {product.name} ({product.unit})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-sm">
          {/* Quantity input + mode */}
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-stone-600">
                Acumulado en la semana:{' '}
                <strong className="text-stone-900">
                  {currentTotal} {product.unit}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  const nextMode = !replaceTotal;
                  setReplaceTotal(nextMode);
                  setAddQty(nextMode ? String(currentTotal) : '1');
                }}
                className="text-amber-700 hover:text-amber-900 underline font-bold cursor-pointer"
              >
                {replaceTotal ? 'Modo: Sumar cantidad' : 'Corregir total'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label className="block text-[11px] font-bold uppercase text-stone-500 mb-1">
                  {replaceTotal
                    ? `Nuevo total (${product.unit})`
                    : `Cantidad a ${isMerma ? 'descontar por merma' : 'ingresar'} (${product.unit})`}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  autoFocus
                  value={addQty}
                  onChange={(e) => setAddQty(e.target.value)}
                  className="w-full px-3 py-2 text-lg font-extrabold rounded-xl border-2 border-stone-300 focus:outline-none focus:border-amber-500 bg-white text-stone-900"
                />
              </div>
              <div className="flex flex-col gap-1 pt-4">
                <div className="flex gap-1">
                  {[0.5, 1, 2, 5].map(( preset ) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAddQty(String(preset))}
                      className="px-2 py-1.5 rounded-lg bg-stone-200 hover:bg-amber-200 text-stone-800 text-xs font-extrabold cursor-pointer"
                    >
                      +{preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-xs font-semibold text-stone-600 flex items-center justify-between pt-1 border-t border-stone-200/80">
              <span>Nuevo acumulado semanal:</span>
              <span
                className={`font-extrabold text-sm ${
                  isMerma ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {nextTotal} {product.unit}
              </span>
            </div>
          </div>

          {/* 1-Tap Reason Picker for Merma */}
          {isMerma && (
            <div className="space-y-2">
              <label className="block text-xs font-extrabold uppercase tracking-wider text-stone-700">
                Motivo de la merma (1 toque):
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {WASTE_REASONS.map((r) => {
                  const active = reason === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setReason(r.id)}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-bold text-left flex items-center justify-between gap-1.5 transition cursor-pointer ${
                        active
                          ? 'bg-rose-50 border-rose-500 text-rose-950 ring-1 ring-rose-500/40'
                          : 'bg-white border-stone-200 text-stone-700 hover:border-stone-300'
                      }`}
                    >
                      <span className="truncate">
                        {r.icon} {r.short}
                      </span>
                      {active && <Check className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Note */}
          <div>
            <label className="block text-xs font-bold text-stone-600 mb-1">
              {isMerma
                ? 'Detalle opcional (ej. mesa, corte dañado, quién autorizó)'
                : 'Proveedor o factura opcional (ej. Carnicería, factura #104)'}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isMerma
                  ? 'Ej. Llegó con mal olor / Se pasó de cocción...'
                  : `Ej. Recibido de ${getProductSupplier(product)}`
              }
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-amber-500"
            />
          </div>

          {/* Recent Logs */}
          {existingLogs.length > 0 && (
            <div className="bg-stone-50 rounded-xl p-2.5 border border-stone-200 max-h-28 overflow-y-auto space-y-1">
              <div className="text-[10px] font-extrabold uppercase text-stone-500">
                Historial esta semana:
              </div>
              {existingLogs.slice(0, 5).map((lg, i) => (
                <div
                  key={i}
                  className="text-[11px] text-stone-700 flex items-center justify-between gap-2"
                >
                  <span className="truncate">
                    <strong>+{lg.qty}</strong> · {lg.reason || lg.note || 'Registro'}
                    {lg.reason && lg.note ? ` (${lg.note})` : ''}
                  </span>
                  <span className="text-stone-400 shrink-0">{lg.by}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold text-white shadow-sm cursor-pointer ${
                isMerma
                  ? 'bg-rose-600 hover:bg-rose-500'
                  : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
            >
              {isMerma ? 'Guardar Merma' : 'Guardar +Entrada'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
