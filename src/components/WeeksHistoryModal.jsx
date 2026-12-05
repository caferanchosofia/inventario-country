import React, { useState, useRef } from 'react';
import {
  X,
  CalendarDays,
  FileSpreadsheet,
  Plus,
  Trash2,
  Lock,
  Unlock,
  Download,
  Upload,
} from 'lucide-react';
import { formatSpanishDateLabel } from '../utils/inventoryMath';

export default function WeeksHistoryModal({
  isOpen,
  onClose,
  weeks,
  activeWeekId,
  onSelectWeek,
  onCreateBlankWeek,
  onToggleLockWeek,
  onDeleteWeek,
  onUpdateWeekDate,
  onExportWeekExcel,
  onDownloadBackupJson,
  onImportBackupJson,
}) {
  const [newStartDate, setNewStartDate] = useState('2026-11-30');
  const [editingWeekId, setEditingWeekId] = useState(null);
  const [editDateVal, setEditDateVal] = useState('');
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden">
        <div className="bg-[#0A0A0C] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-amber-400" />
            <h3 className="font-bold text-base">Historial y Gestión de Semanas</h3>
          </div>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Create new blank week */}
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Crear semana nueva en blanco
              </label>
              <input
                type="date"
                value={newStartDate}
                onChange={(e) => setNewStartDate(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs sm:text-sm font-medium"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                await onCreateBlankWeek({
                  startDate: newStartDate,
                  dateLabel: formatSpanishDateLabel(newStartDate),
                });
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Crear Semana Vacía</span>
            </button>
          </div>

          {/* Weeks list */}
          <div className="space-y-2.5">
            {weeks.map((w) => {
              const isAct = w.id === activeWeekId;
              const recordCount = Object.keys(w.records || {}).length;
              const isClosed = w.status === 'closed';

              return (
                <div
                  key={w.id}
                  className={`rounded-xl border p-3.5 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isAct
                      ? 'border-amber-500 bg-amber-50/40 ring-1 ring-amber-500/30'
                      : 'border-stone-200 bg-white hover:border-stone-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {editingWeekId === w.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="date"
                            value={editDateVal}
                            onChange={(e) => setEditDateVal(e.target.value)}
                            className="px-2 py-1 text-xs border border-stone-300 rounded"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateWeekDate(w.id, editDateVal);
                              setEditingWeekId(null);
                            }}
                            className="px-2 py-1 text-xs font-bold bg-emerald-600 text-white rounded cursor-pointer"
                          >
                            Guardar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onSelectWeek(w.id);
                            onClose();
                          }}
                          className="font-bold text-sm text-stone-900 hover:text-amber-700 text-left cursor-pointer"
                        >
                          {w.dateLabel}
                        </button>
                      )}

                      {isAct && (
                        <span className="px-2 py-0.5 text-[10px] font-extrabold uppercase rounded-full bg-amber-500 text-stone-950">
                          Activa
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-full ${
                          isClosed
                            ? 'bg-stone-200 text-stone-700'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {isClosed ? 'Cerrada' : 'En curso'}
                      </span>
                    </div>

                    <div className="mt-1 flex items-center gap-3 text-xs text-stone-500">
                      <span>{recordCount} productos registrados</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingWeekId(w.id);
                          setEditDateVal(w.startDate || '2026-11-30');
                        }}
                        className="underline hover:text-stone-800 cursor-pointer"
                      >
                        Cambiar fecha
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!isAct && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectWeek(w.id);
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-stone-900 text-white hover:bg-stone-800 cursor-pointer"
                      >
                        Abrir
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onExportWeekExcel(w)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#1D6F42] text-white hover:bg-[#185C37] cursor-pointer"
                      title="Descargar o compartir Excel de esta semana"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Excel</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onToggleLockWeek(w.id, isClosed ? 'open' : 'closed')
                      }
                      className="p-1.5 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 cursor-pointer"
                      title={isClosed ? 'Reabrir semana' : 'Cerrar/Bloquear semana'}
                    >
                      {isClosed ? (
                        <Unlock className="w-4 h-4 text-amber-600" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                    </button>

                    {weeks.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `¿Seguro que deseas eliminar la semana "${w.dateLabel}"?`
                            )
                          ) {
                            onDeleteWeek(w.id);
                          }
                        }}
                        className="p-1.5 rounded-lg border border-stone-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Eliminar semana"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer with Local / Cloud Backup JSON & Excel Import */}
        <div className="px-5 py-3 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 shrink-0">
          <span>Trae datos de una versión anterior (.xlsx o .json):</span>
          <div className="flex items-center gap-2.5 flex-wrap">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.json,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackupJson(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar Excel (.xlsx) o Respaldo (.json)</span>
            </button>
            <button
              type="button"
              onClick={onDownloadBackupJson}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white font-semibold text-stone-700 hover:text-stone-950 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Guardar Respaldo (.json)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
