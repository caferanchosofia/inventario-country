import React, { useState, useMemo } from 'react';
import { X, Activity, Users, Clock } from 'lucide-react';

function formatRelativeOrTime(ts) {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 10) return 'Justo ahora';
  if (diffSec < 60) return `Hace ${diffSec} seg`;
  if (diffSec < 3600) return `Hace ${Math.floor(diffSec / 60)} min`;
  const d = new Date(ts);
  return d.toLocaleTimeString('es-HN', { hour: '2-digit', minute: '2-digit' });
}

export default function LiveActivityDrawer({
  isOpen,
  onClose,
  onlineUsers = [],
  activityList = [],
  onOpenCloudModal,
}) {
  const [selectedUser, setSelectedUser] = useState('ALL');

  const uniqueActors = useMemo(() => {
    const s = new Set();
    for (const a of activityList) {
      if (a.user) s.add(a.user);
    }
    return Array.from(s);
  }, [activityList]);

  const filteredActivity = useMemo(() => {
    if (selectedUser === 'ALL') return activityList;
    return activityList.filter((a) => a.user === selectedUser);
  }, [activityList, selectedUser]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end">
      <div className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col border-l border-stone-200">
        {/* Header */}
        <div className="bg-[#0A0A0C] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-bold text-base leading-tight">
                Actividad en Tiempo Real
              </h3>
              <p className="text-[11px] text-amber-200/80">
                Mira quién está conectado y cada conteo registrado al instante
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Online Presence Strip */}
        <div className="p-4 bg-stone-50 border-b border-stone-200 shrink-0 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-stone-600 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              Conectados ahora ({onlineUsers.length})
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCloudModal();
              }}
              className="text-xs font-bold text-amber-700 hover:underline cursor-pointer"
            >
              + Invitar personal
            </button>
          </div>

          {onlineUsers.length === 0 ? (
            <p className="text-xs text-stone-500">
              Conectando a la sala en tiempo real...
            </p>
          ) : (
            <div className="flex items-center gap-1.5 flex-wrap">
              {onlineUsers.map((u) => (
                <div
                  key={u.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-emerald-300 text-xs font-semibold text-stone-800 shadow-2xs"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{u.name || 'Conectado'}</span>
                  {u.isSelf && (
                    <span className="text-[10px] px-1.5 rounded bg-amber-100 text-amber-900 font-bold">
                      Tú
                    </span>
                  )}
                  <span className="text-[10px] text-stone-400">({u.device})</span>
                </div>
              ))}
            </div>
          )}

          {/* Filter by person */}
          {uniqueActors.length > 1 && (
            <div className="pt-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedUser('ALL')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                  selectedUser === 'ALL'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-200 text-stone-700'
                }`}
              >
                Todos
              </button>
              {uniqueActors.map((actor) => (
                <button
                  key={actor}
                  type="button"
                  onClick={() => setSelectedUser(actor)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                    selectedUser === actor
                      ? 'bg-amber-500 text-stone-950'
                      : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  {actor}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Activity Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {filteredActivity.length === 0 ? (
            <div className="text-center py-12 text-xs text-stone-500 space-y-1">
              <Clock className="w-8 h-8 text-stone-300 mx-auto mb-2" />
              <p className="font-semibold text-stone-700">
                Aún no hay movimientos registrados
              </p>
              <p>
                En cuanto alguien ingrese un conteo, merma o entrada, aparecerá aquí en vivo.
              </p>
            </div>
          ) : (
            filteredActivity.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-stone-200 bg-white p-3 shadow-2xs flex items-start justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-950 font-extrabold">
                      {item.user || 'Personal'}
                    </span>
                    {item.action === 'bulk' ? (
                      <span className="text-stone-700 font-semibold">
                        {item.productName}
                      </span>
                    ) : (
                      <>
                        <span className="text-stone-500">actualizó</span>
                        <strong className="text-stone-900 truncate">
                          {item.productName}
                        </strong>
                      </>
                    )}
                  </div>

                  {item.action !== 'bulk' && (
                    <div className="text-stone-600 pl-0.5 pt-0.5">
                      Columna <strong>{item.fieldLabel}</strong>:{' '}
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 font-extrabold">
                        {String(item.value)}
                      </span>
                    </div>
                  )}
                </div>

                <span className="text-[11px] text-stone-400 whitespace-nowrap shrink-0">
                  {formatRelativeOrTime(item.ts)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
