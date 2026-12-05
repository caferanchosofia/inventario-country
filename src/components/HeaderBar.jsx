import React from 'react';
import {
  Table2,
  Smartphone,
  ShoppingCart,
  CalendarDays,
  CheckCircle2,
  Plus,
  FileSpreadsheet,
  Printer,
  Lock,
  Unlock,
  QrCode,
  Users,
  Activity,
  UserCircle2,
  Package,
  Shield,
  Bell,
  BellRing,
  Palette,
  Send,
  BarChart3,
  EyeOff,
  Sparkles,
} from 'lucide-react';
import logoRound from '../assets/logo-round.png';
import { COLOR_THEMES } from '../utils/themePresets';

export default function HeaderBar({
  activeWeek,
  viewMode,
  setViewMode,
  alertCount,
  savingStatus,
  userProfile,
  cloudConnected,
  cloudConfigured,
  onlineCount,
  unreadActivity,
  themeId = 'cw_rojo',
  notifActive = false,
  brandConfig,
  blindCountMode = false,
  onOpenBrandModal,
  onOpenNotifThemeModal,
  onOpenDailyCloseModal,
  onOpenCloudModal,
  onQuickSwitchAdmin,
  onOpenActivityDrawer,
  onOpenWeeksModal,
  onOpenCloseWeekModal,
  onOpenNewProduct,
  onOpenInstallModal,
  onExportExcel,
  onPrint,
  onToggleWeekLock,
}) {
  const isClosed = activeWeek?.status === 'closed';
  const isAdmin = userProfile?.role !== 'staff';
  const theme = COLOR_THEMES[themeId] || COLOR_THEMES.cw_rojo;
  const activeLogo = brandConfig?.customLogoDataUrl || logoRound;
  const displayTitle = brandConfig?.businessName || 'Country Wings · Cocina';

  return (
    <header
      className={`no-print ios-safe-header ${theme.headerBg} text-stone-100 shadow-lg sticky top-0 z-30 transition-colors`}
    >
      <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-2.5">
        {/* Top Row: Brand + Week selector + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand & Active Week */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => isAdmin && onOpenBrandModal?.()}
              className={`w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-black ring-2 ring-amber-400/75 shadow-lg overflow-hidden flex items-center justify-center shrink-0 ${
                isAdmin ? 'cursor-pointer hover:ring-amber-300' : 'cursor-default'
              }`}
              title={
                isAdmin
                  ? 'Clic para personalizar Logo, Nombre, Moneda o Conteo Ciego'
                  : displayTitle
              }
            >
              <img
                src={activeLogo}
                alt={displayTitle}
                className="w-full h-full object-cover rounded-full"
              />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1
                  onClick={() => isAdmin && onOpenBrandModal?.()}
                  className={`text-base sm:text-lg font-extrabold tracking-tight ${theme.brandTitle} leading-none ${
                    isAdmin ? 'cursor-pointer hover:opacity-90' : ''
                  }`}
                >
                  {displayTitle}
                </h1>

                {blindCountMode && (
                  <span
                    onClick={() => isAdmin && onOpenBrandModal?.()}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/25 text-rose-200 border border-rose-400/40 ${
                      isAdmin ? 'cursor-pointer' : ''
                    }`}
                    title="Modo Conteo Ciego activo para empleados"
                  >
                    <EyeOff className="w-2.5 h-2.5" />
                    <span>Ciego ON</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={onOpenCloudModal}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/10 hover:bg-white/15 text-amber-200 border border-white/15 cursor-pointer"
                  title="Cambiar tu nombre o permisos"
                >
                  <UserCircle2 className="w-3 h-3 text-amber-400" />
                  <span className="max-w-[100px] truncate">
                    {userProfile?.name || 'Tu nombre'}
                  </span>
                </button>

                {isAdmin ? (
                  <button
                    type="button"
                    onClick={onOpenCloudModal}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-400/35 cursor-pointer"
                    title="Estás en Modo Administrador (puedes editar productos y ventas)"
                  >
                    <span>👑 Admin</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onQuickSwitchAdmin}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/25 hover:bg-amber-500 text-blue-200 hover:text-stone-950 border border-blue-400/30 transition cursor-pointer"
                    title="Toca para pasar a Modo Administrador y editar productos o ventas"
                  >
                    <Shield className="w-2.5 h-2.5" />
                    <span>Empleado · Pasar a Admin</span>
                  </button>
                )}

                {savingStatus === 'saving' && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 animate-pulse">
                    Sincronizando...
                  </span>
                )}
                {savingStatus === 'saved' && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                    Sincronizado
                  </span>
                )}
              </div>

              <button
                onClick={() => isAdmin && onOpenWeeksModal()}
                className={`mt-1 inline-flex items-center gap-1.5 text-xs sm:text-sm ${theme.brandSub} transition group ${
                  isAdmin ? 'hover:text-white cursor-pointer' : 'cursor-default'
                }`}
                title={isAdmin ? 'Cambiar de semana o ver historial' : 'Semana activa'}
              >
                <CalendarDays className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate font-medium underline decoration-amber-500/50 underline-offset-2">
                  {activeWeek?.dateLabel || 'Seleccionar semana'}
                </span>
                <span
                  className={`ml-1 px-1.5 py-0.5 text-[10px] font-semibold uppercase rounded ${
                    isClosed
                      ? 'bg-rose-500/25 text-rose-200 border border-rose-400/30'
                      : 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/30'
                  }`}
                >
                  {isClosed ? 'Cerrada' : 'En curso'}
                </span>
              </button>
            </div>
          </div>

          {/* Right Action Toolbar */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {/* Real-Time Team / Cloud Button */}
            <button
              onClick={onOpenCloudModal}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer shadow-xs ${
                cloudConnected
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : cloudConfigured
                  ? 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                  : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
              }`}
              title="Ver personas conectadas en tiempo real e invitar empleados"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  cloudConnected ? 'bg-emerald-200 animate-ping' : 'bg-stone-900/50'
                }`}
              />
              <Users className="w-3.5 h-3.5" />
              <span>
                {cloudConnected
                  ? `En Vivo (${Math.max(1, onlineCount)})`
                  : 'Equipo en Vivo'}
              </span>
            </button>

            {/* Brand & Blind Mode Customizer Button (Admin) */}
            {isAdmin && onOpenBrandModal && (
              <button
                onClick={onOpenBrandModal}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition cursor-pointer ${
                  blindCountMode
                    ? 'bg-rose-600/90 hover:bg-rose-500 text-white border-rose-400'
                    : 'bg-white/10 hover:bg-white/15 text-amber-300 border-amber-400/50'
                }`}
                title="Personalizar Marca/Logo en 10s y activar Modo Conteo Ciego"
              >
                {blindCountMode ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                )}
                <span className="hidden sm:inline">
                  {blindCountMode ? 'Ciego ON · Marca' : 'Marca / Ciego'}
                </span>
              </button>
            )}

            {/* Notifications & Color Theme Button */}
            <button
              onClick={onOpenNotifThemeModal}
              className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                notifActive
                  ? 'bg-white/10 hover:bg-white/15 text-amber-300 border-amber-500/50'
                  : 'bg-gradient-to-r from-amber-500/25 to-yellow-500/20 hover:from-amber-500/35 hover:to-yellow-500/30 text-amber-300 border-amber-400/60'
              }`}
              title="Activar notificaciones y cambiar colores de la app"
            >
              {notifActive ? (
                <BellRing className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Bell className="w-3.5 h-3.5 text-amber-400 animate-bounce" />
              )}
              <Palette className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">
                {notifActive ? 'Avisos y Color' : 'Activar Avisos'}
              </span>
            </button>

            {/* Live Activity Feed Button */}
            <button
              onClick={onOpenActivityDrawer}
              className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 text-stone-100 border border-white/15 transition cursor-pointer"
              title="Ver quién está conectado y qué datos han ingresado"
            >
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden md:inline">Actividad</span>
              {unreadActivity > 0 && (
                <span className="px-1.5 py-0.2 text-[10px] font-extrabold rounded-full bg-amber-400 text-stone-950">
                  {unreadActivity}
                </span>
              )}
            </button>

            {/* Daily Close Report to WhatsApp */}
            {onOpenDailyCloseModal && (
              <button
                onClick={onOpenDailyCloseModal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold bg-[#25D366] hover:bg-[#1EBE5D] text-stone-950 shadow-xs transition cursor-pointer"
                title="Generar y enviar Reporte de Cierre del Día por WhatsApp"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Cierre Día</span>
              </button>
            )}

            {isAdmin && (
              <button
                onClick={onOpenNewProduct}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-extrabold ${theme.primaryBtn} transition cursor-pointer`}
                title="Agregar nuevo producto al catálogo"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Producto</span>
              </button>
            )}

            {isAdmin &&
              (isClosed ? (
                <button
                  onClick={onToggleWeekLock}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-stone-950 transition cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Reabrir</span>
                </button>
              ) : (
                <button
                  onClick={onOpenCloseWeekModal}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 text-emerald-300 border border-white/15 transition cursor-pointer"
                  title="Cerrar esta semana y pasar el Inventario Final a la nueva semana"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Cerrar Semana</span>
                </button>
              ))}

            {isAdmin && (
              <button
                onClick={onOpenWeeksModal}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 text-stone-200 border border-white/15 transition cursor-pointer"
                title="Ver historial de semanas"
              >
                <CalendarDays className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden xl:inline">Historial</span>
              </button>
            )}

            <button
              onClick={onOpenInstallModal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 text-amber-200 border border-white/15 transition cursor-pointer"
              title="Pasos para instalar como App en iPhone"
            >
              <QrCode className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden lg:inline">iPhone</span>
            </button>

            <button
              onClick={onExportExcel}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#1D6F42] hover:bg-[#185C37] text-white shadow-sm transition cursor-pointer"
              title="Descargar o compartir archivo Excel (.xlsx)"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel</span>
            </button>

            <button
              onClick={onPrint}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 text-stone-200 border border-white/15 transition cursor-pointer"
              title="Imprimir formato físico o guardar en PDF"
            >
              <Printer className="w-3.5 h-3.5 text-stone-300" />
            </button>
          </div>
        </div>

        {/* Bottom Navigation Tabs: View Switcher */}
        <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
          <div className="inline-flex bg-black/50 p-1 rounded-xl border border-white/10 gap-1 shrink-0">
            <button
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                viewMode === 'table'
                  ? theme.activeTab
                  : 'text-stone-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Table2 className="w-4 h-4" />
              <span>Hoja Completa</span>
            </button>

            <button
              onClick={() => setViewMode('mobile')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                viewMode === 'mobile'
                  ? theme.activeTab
                  : 'text-stone-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>Conteo Rápido</span>
            </button>

            <button
              onClick={() => setViewMode('alerts')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                viewMode === 'alerts'
                  ? theme.activeTab
                  : 'text-stone-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Alertas y Compras</span>
              {alertCount > 0 && (
                <span
                  className={`ml-0.5 px-1.5 py-0.2 text-[11px] font-bold rounded-full ${
                    viewMode === 'alerts'
                      ? 'bg-stone-950 text-amber-400'
                      : 'bg-rose-600 text-white'
                  }`}
                >
                  {alertCount}
                </span>
              )}
            </button>

            {isAdmin && (
              <button
                onClick={() => setViewMode('analytics')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  viewMode === 'analytics'
                    ? theme.activeTab
                    : 'text-emerald-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span>Fugas y Resumen</span>
              </button>
            )}

            {isAdmin && (
              <button
                onClick={() => setViewMode('catalog')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
                  viewMode === 'catalog'
                    ? theme.activeTab
                    : 'text-amber-300/90 hover:text-white hover:bg-white/10'
                }`}
              >
                <Package className="w-4 h-4" />
                <span>Productos y Ventas</span>
              </button>
            )}
          </div>

          <div className="hidden lg:flex items-center gap-2 text-xs text-stone-400">
            {isClosed ? (
              <span className="inline-flex items-center gap-1 text-rose-300">
                <Lock className="w-3.5 h-3.5" /> Semana cerrada
              </span>
            ) : (
              <span>
                {cloudConnected
                  ? '🟢 Sincronización y avisos en tiempo real activos'
                  : 'Conectando sala en tiempo real...'}
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
