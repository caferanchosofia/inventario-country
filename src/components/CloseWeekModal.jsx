import React, { useState, useEffect } from 'react';
import { X, ArrowRight, CheckCircle2 } from 'lucide-react';
import { addDaysISO, formatSpanishDateLabel } from '../utils/inventoryMath';

export default function CloseWeekModal({
  isOpen,
  onClose,
  activeWeek,
  stats,
  onConfirmCloseAndNext,
}) {
  const defaultNextISO = activeWeek?.startDate
    ? addDaysISO(activeWeek.startDate, 7)
    : '2026-12-07';

  const [nextStartDate, setNextStartDate] = useState(defaultNextISO);
  const [carryOver, setCarryOver] = useState(true);
  const [closeCurrent, setCloseCurrent] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (activeWeek?.startDate) {
      setNextStartDate(addDaysISO(activeWeek.startDate, 7));
    }
  }, [activeWeek]);

  if (!isOpen || !activeWeek) return null;

  const nextLabel = formatSpanishDateLabel(nextStartDate);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onConfirmCloseAndNext({
        sourceWeekId: activeWeek.id,
        nextStartDate,
        nextDateLabel: nextLabel,
        closeSource: closeCurrent,
        carryOver,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-stone-200 overflow-hidden">
        <div className="bg-[#0A0A0C] text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <h3 className="font-bold text-base">Cerrar Semana e Iniciar Nueva</h3>
          </div>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-sm">
          {/* Transition visualization */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <div className="text-stone-500 font-medium">Semana actual</div>
              <div className="font-bold text-stone-900 truncate">
                {activeWeek.dateLabel}
              </div>
              <div className="text-stone-600 mt-0.5">
                {stats.countedAny} prod. con conteo
              </div>
            </div>
            <ArrowRight className="w-5 h-5 text-amber-600 shrink-0" />
            <div className="min-w-0 text-right">
              <div className="text-emerald-700 font-semibold">Nueva semana</div>
              <div className="font-bold text-stone-900 truncate">{nextLabel}</div>
              <div className="text-emerald-700 mt-0.5">
                Recibe Inv. Final → Inicial
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Fecha de inicio de la nueva semana
            </label>
            <input
              type="date"
              required
              value={nextStartDate}
              onChange={(e) => setNextStartDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-medium focus:outline-none focus:border-amber-500"
            />
            <p className="text-xs text-stone-500 mt-1">
              Etiqueta en hoja: <strong className="text-rose-700">{nextLabel}</strong>
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={carryOver}
                onChange={(e) => setCarryOver(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-emerald-600 rounded"
              />
              <span className="text-xs sm:text-sm text-stone-700">
                <strong>Trasladar Inventario Final automáticamente</strong> como{' '}
                <span className="text-emerald-700 font-semibold">Inventario Inicial</span> de la nueva semana.
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={closeCurrent}
                onChange={(e) => setCloseCurrent(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-emerald-600 rounded"
              />
              <span className="text-xs sm:text-sm text-stone-700">
                <strong>Guardar y bloquear la semana actual</strong> en el historial para evitar modificaciones accidentales (podrás reabrirla cuando quieras).
              </span>
            </label>
          </div>

          <div className="pt-3 border-t border-stone-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Procesando...' : 'Confirmar y Abrir Nueva Semana'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
