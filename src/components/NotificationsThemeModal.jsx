import React from 'react';
import {
  X,
  Bell,
  BellRing,
  Volume2,
  VolumeX,
  Palette,
  Check,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { COLOR_THEMES } from '../utils/themePresets';
import { isIosSafariNotStandalone } from '../utils/notificationsEngine';
import logoRound from '../assets/logo-round.png';

export default function NotificationsThemeModal({
  isOpen,
  onClose,
  notifPermission,
  notifPrefs,
  onEnableSystemNotifications,
  onToggleNotifPref,
  onSendTestNotification,
  themeId,
  onSelectTheme,
}) {
  if (!isOpen) return null;

  const isIosTab = isIosSafariNotStandalone();

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl border border-amber-500/30 overflow-hidden">
        {/* Header */}
        <div className="bg-[#0A0A0C] text-white px-5 py-4 flex items-center justify-between border-b border-amber-500/40 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src={logoRound}
              alt="Country Wings"
              className="w-9 h-9 rounded-full bg-black ring-1 ring-amber-400 object-cover"
            />
            <div>
              <h3 className="font-extrabold text-amber-400 text-base leading-tight">
                Notificaciones y Colores
              </h3>
              <p className="text-[11px] text-stone-300">
                Country Wings · Inventario Cocina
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

        <div className="p-5 overflow-y-auto space-y-5 text-sm">
          {/* 1. System Notifications Section */}
          <div className="bg-stone-950 text-stone-100 rounded-2xl p-4 border border-amber-500/40 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing className="w-5 h-5 text-amber-400" />
                <span className="font-extrabold text-amber-300">
                  Notificaciones para Entrar a la App
                </span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                  notifPermission === 'granted' && notifPrefs.enabled
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}
              >
                {notifPermission === 'granted' && notifPrefs.enabled
                  ? '🟢 Activas'
                  : 'Pendiente activar'}
              </span>
            </div>

            <p className="text-xs text-stone-300 leading-relaxed">
              Recibe avisos visibles arriba de tu pantalla cada vez que alguien del equipo se conecte, registre un conteo o un producto quede agotado. <strong>Al tocar la notificación entrarás directo al inventario.</strong>
            </p>

            {isIosTab && (
              <div className="bg-amber-500/15 border border-amber-400/40 rounded-xl p-3 flex items-start gap-2.5 text-xs text-amber-200">
                <Smartphone className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong>Tip para iPhone:</strong> Para que las notificaciones te caigan en la pantalla de bloqueo de tu iPhone, instala primero esta página con <strong>Compartir → Agregar a pantalla de inicio</strong> y actívalas desde el ícono instalado.
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {notifPermission !== 'granted' ? (
                <button
                  type="button"
                  onClick={onEnableSystemNotifications}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-stone-950 font-extrabold text-xs shadow-md cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  <span>Activar Notificaciones Ahora</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onToggleNotifPref({ enabled: !notifPrefs.enabled })
                  }
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    notifPrefs.enabled
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'bg-stone-800 hover:bg-stone-700 text-stone-300'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                  <span>
                    {notifPrefs.enabled
                      ? 'Avisos del Sistema: Encendidos'
                      : 'Avisos del Sistema: Apagados'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleNotifPref({ sound: !notifPrefs.sound })}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  notifPrefs.sound
                    ? 'bg-stone-900 border-amber-500/50 text-amber-300'
                    : 'bg-stone-900 border-stone-700 text-stone-400'
                }`}
              >
                {notifPrefs.sound ? (
                  <Volume2 className="w-4 h-4 text-amber-400" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
                <span>Sonido: {notifPrefs.sound ? 'Sí' : 'No'}</span>
              </button>

              <button
                type="button"
                onClick={onSendTestNotification}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-stone-800 hover:bg-stone-700 text-amber-200 border border-stone-700 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Probar Notificación</span>
              </button>
            </div>
          </div>

          {/* 2. Color Theme Picker */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-stone-700">
              <Palette className="w-4 h-4 text-amber-600" />
              <span>Color y Estilo de la Aplicación</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.values(COLOR_THEMES).map((t) => {
                const selected = themeId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectTheme(t.id)}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                      selected
                        ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/30'
                        : 'border-stone-200 bg-white hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex items-center -space-x-1.5 shrink-0">
                        <span
                          className="w-6 h-6 rounded-full border border-white shadow-xs"
                          style={{ backgroundColor: t.swatch[0] }}
                        />
                        <span
                          className="w-6 h-6 rounded-full border border-white shadow-xs"
                          style={{ backgroundColor: t.swatch[1] }}
                        />
                      </div>
                      <span className="text-xs font-bold text-stone-900 truncate">
                        {t.name}
                      </span>
                    </div>
                    {selected && (
                      <span className="w-5 h-5 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-stone-50 border-t border-stone-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-extrabold bg-[#0A0A0C] text-amber-400 hover:bg-stone-900 cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
