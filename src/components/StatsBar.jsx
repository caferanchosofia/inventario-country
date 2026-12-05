import React from 'react';
import {
  Search,
  X,
  AlertTriangle,
  TrendingUp,
  PackageCheck,
  Flame,
  Star,
  Sparkles,
  RotateCcw,
  Send,
} from 'lucide-react';
import { DAYS } from '../utils/inventoryMath';

export default function StatsBar({
  categories,
  stats,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  quickFilter,
  setQuickFilter,
  activeDay,
  onLoadDemo,
  onClearWeek,
  onOpenDailyCloseModal,
  isWeekClosed,
  isAdmin = true,
  showFilters = true,
}) {
  const activeDayLabel =
    activeDay === 'inicial'
      ? 'Inv. Inicial'
      : DAYS.find((d) => d.key === activeDay)?.full || 'Lunes';

  return (
    <div className="no-print max-w-[1600px] mx-auto px-3 sm:px-5 pt-3 pb-2 space-y-3">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-white rounded-xl p-3 border border-stone-200/90 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Contados ({activeDayLabel})
            </p>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-xl sm:text-2xl font-bold text-stone-900">
                {stats.countedActiveDay}
              </span>
              <span className="text-xs text-stone-500 font-medium">
                / {stats.totalProducts} prod.
              </span>
            </div>
            <div className="mt-1.5 w-28 sm:w-36 h-1.5 bg-stone-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{
                  width: `${
                    stats.totalProducts
                      ? Math.min(100, Math.round((stats.countedActiveDay / stats.totalProducts) * 100))
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <PackageCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-3 border border-stone-200/90 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Venta Calculada
            </p>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-xl sm:text-2xl font-bold text-blue-700">
                {stats.totalVenta}
              </span>
              <span className="text-xs text-stone-500">uds/lbs salidas</span>
            </div>
            <p className="mt-1 text-[11px] text-stone-400">
              {stats.countedAny} productos con movimiento
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-xl p-3 border border-stone-200/90 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Pérdida / Merma
            </p>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-xl sm:text-2xl font-bold text-rose-600">
                {stats.totalPerdida}
              </span>
              <span className="text-xs text-stone-500">registradas</span>
            </div>
            <p className="mt-1 text-[11px] text-stone-400">
              Entradas extra: +{stats.totalEntradas}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" />
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setQuickFilter(quickFilter === 'low_stock' ? 'all' : 'low_stock')
          }
          className={`text-left bg-white rounded-xl p-3 border transition shadow-xs flex items-center justify-between cursor-pointer ${
            quickFilter === 'low_stock'
              ? 'border-amber-500 ring-2 ring-amber-500/20'
              : 'border-stone-200/90 hover:border-amber-300'
          }`}
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Alertas de Stock
            </p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-bold text-amber-600">
                {stats.outCount + stats.lowCount}
              </span>
              <span className="text-xs text-stone-500">
                ({stats.outCount} agotados · {stats.lowCount} bajos)
              </span>
            </div>
            <p className="mt-1 text-[11px] text-amber-700 font-medium">
              {quickFilter === 'low_stock' ? 'Mostrando alertas (clic quitar)' : 'Clic para filtrar alertas'}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </button>
      </div>

      {/* Empty-week quick demo / reset helper */}
      {isAdmin && !isWeekClosed && stats.countedAny === 0 && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Hoja lista para capturar</strong> los {stats.totalProducts} productos de tu inventario de Cocina. ¿Quieres ver cómo funcionan las fórmulas automáticas, alertas y lista de compras?
            </span>
          </div>
          <button
            onClick={onLoadDemo}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold transition cursor-pointer shrink-0"
          >
            Cargar ejemplo de prueba
          </button>
        </div>
      )}

      {/* Search + Filters */}
      {showFilters && (
        <div className="bg-white rounded-xl p-2.5 sm:p-3 border border-stone-200/90 shadow-xs space-y-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* Search input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar producto (ej. Romero, Queso mozzarella, Rib-eye, Camarón, Tomate, Vino)..."
                className="w-full pl-9 pr-8 py-2 text-sm bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quick status filter pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              <button
                onClick={() => setQuickFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  quickFilter === 'all'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                Todos
              </button>
              <button
                onClick={() =>
                  setQuickFilter(quickFilter === 'critical' ? 'all' : 'critical')
                }
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition cursor-pointer shadow-xs ${
                  quickFilter === 'critical'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-stone-950 ring-2 ring-stone-900/20'
                    : 'bg-[#0A0A0C] text-amber-400 hover:bg-stone-900 border border-amber-500/50'
                }`}
                title="Conteo rápido solo de Cortes, Mariscos, Quesos, Gas y productos críticos"
              >
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>
                  Nocturno Express ({stats.criticalCountedToday || 0}/
                  {stats.criticalTotal || 0})
                </span>
              </button>
              <button
                onClick={() =>
                  setQuickFilter(quickFilter === 'priority' ? 'all' : 'priority')
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  quickFilter === 'priority'
                    ? 'bg-amber-500 text-stone-950'
                    : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
                }`}
              >
                <Star className="w-3.5 h-3.5 fill-current" />
                <span>Prioritarios ({stats.priorityCount})</span>
              </button>
              <button
                onClick={() =>
                  setQuickFilter(quickFilter === 'pending_today' ? 'all' : 'pending_today')
                }
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  quickFilter === 'pending_today'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                Faltan ({activeDayLabel})
              </button>
              <button
                onClick={() =>
                  setQuickFilter(quickFilter === 'low_stock' ? 'all' : 'low_stock')
                }
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  quickFilter === 'low_stock'
                    ? 'bg-rose-600 text-white'
                    : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                }`}
              >
                Stock Bajo ({stats.outCount + stats.lowCount})
              </button>

              {isAdmin && !isWeekClosed && stats.countedAny > 0 && (
                <button
                  onClick={onClearWeek}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                  title="Vaciar todos los conteos de esta semana"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Limpiar semana</span>
                </button>
              )}
            </div>
          </div>

          {/* Category filter pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
            <button
              onClick={() => setSelectedCategory('ALL')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                selectedCategory === 'ALL'
                  ? 'bg-[#0A0A0C] text-amber-400 ring-1 ring-amber-500/60 shadow-xs'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              Todas las categorías ({stats.totalProducts})
            </button>
            {categories.map((cat) => {
              const count = stats.byCategory[cat.id] || 0;
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() =>
                    setSelectedCategory(isSelected ? 'ALL' : cat.id)
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#FFC000] text-stone-950 shadow-xs ring-1 ring-amber-500'
                      : 'bg-stone-100 text-stone-700 hover:bg-amber-50 hover:text-stone-900'
                  }`}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.name}</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                      isSelected ? 'bg-stone-950/15 text-stone-950' : 'bg-stone-200/80 text-stone-600'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Nocturno Express Progress Banner when active */}
          {quickFilter === 'critical' && (
            <div className="bg-[#0A0A0C] text-stone-100 rounded-xl p-3 border border-amber-500/50 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 flex-1 min-w-[220px]">
                <div className="flex items-center gap-2 text-xs font-extrabold text-amber-400">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  <span>
                    MODO CONTEO NOCTURNO EXPRESS · {activeDayLabel.toUpperCase()}
                  </span>
                </div>
                <p className="text-[11px] text-stone-300">
                  Mostrando únicamente <strong>Cortes, Mariscos, Quesos, Gas y Críticos ({stats.criticalTotal || 0} productos)</strong> para cerrar turno en menos de 3 minutos.
                </p>
                <div className="w-full max-w-sm h-2 bg-stone-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
                    style={{
                      width: `${
                        stats.criticalTotal
                          ? Math.min(
                              100,
                              Math.round(
                                ((stats.criticalCountedToday || 0) /
                                  stats.criticalTotal) *
                                  100
                              )
                            )
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-amber-300">
                  {stats.criticalCountedToday || 0} / {stats.criticalTotal || 0} listos
                </span>
                {onOpenDailyCloseModal && (
                  <button
                    type="button"
                    onClick={onOpenDailyCloseModal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-stone-950 text-xs font-extrabold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Enviar Cierre WhatsApp</span>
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
