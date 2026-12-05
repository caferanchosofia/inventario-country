import React, { useState, useMemo, useRef } from 'react';
import {
  Package,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  ArchiveRestore,
  Search,
  X,
  Upload,
} from 'lucide-react';
import { computeRowMetrics, formatQty, normalizeText } from '../utils/inventoryMath';

export default function CatalogManagerView({
  categories,
  allProducts, // includes active and inactive
  records = {},
  isWeekClosed = false,
  onOpenNewProduct,
  onEditProduct,
  onQuickSaveProduct,
  onDeleteProduct,
  onRestoreProduct,
  onUpdateField,
  onImportPreviousData,
}) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);
  const importInputRef = useRef(null);

  const archivedCount = useMemo(
    () => allProducts.filter((p) => p.active === false).length,
    [allProducts]
  );

  const activeCount = useMemo(
    () => allProducts.filter((p) => p.active !== false).length,
    [allProducts]
  );

  const filteredProducts = useMemo(() => {
    const q = normalizeText(search.trim());
    return allProducts
      .filter((p) => (showArchived ? p.active === false : p.active !== false))
      .filter((p) => (catFilter === 'ALL' ? true : p.category === catFilter))
      .filter((p) => (!q ? true : normalizeText(p.name).includes(q)))
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  }, [allProducts, showArchived, catFilter, search]);

  return (
    <div className="no-print max-w-[1500px] mx-auto px-3 sm:px-5 pb-14 space-y-4">
      {/* Admin Catalog & Sales Header */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-amber-600" />
              <span>Administrador de Productos y Ventas</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
              Edita nombres, presentaciones, categorías, stock mínimo o ajusta manualmente las <strong>Ventas</strong> de cualquier producto.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onImportPreviousData && (
              <>
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".xlsx,.json,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportPreviousData(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs transition cursor-pointer"
                  title="Cargar Excel (.xlsx) o respaldo (.json) de tu proyecto anterior"
                >
                  <Upload className="w-4 h-4" />
                  <span>Importar Excel / Datos Anteriores</span>
                </button>
              </>
            )}

            {archivedCount > 0 && (
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  showArchived
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100'
                }`}
              >
                <ArchiveRestore className="w-4 h-4" />
                <span>
                  {showArchived
                    ? `Ver activos (${activeCount})`
                    : `Eliminados (${archivedCount})`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onOpenNewProduct(catFilter !== 'ALL' ? catFilter : 'Condimentos')
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Producto</span>
            </button>
          </div>
        </div>

        {/* Search & Category Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto para editar su nombre, presentación o venta..."
              className="w-full pl-9 pr-8 py-2 text-sm bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:bg-white focus:border-amber-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm font-semibold rounded-xl border border-stone-200 bg-stone-50 text-stone-800 focus:outline-none focus:border-amber-500"
          >
            <option value="ALL">Todas las categorías ({activeCount})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table / Responsive List */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center text-stone-500 text-sm">
          {showArchived
            ? 'No tienes productos ocultos o eliminados.'
            : 'No se encontraron productos con esa búsqueda.'}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm border-collapse min-w-[820px]">
              <thead>
                <tr className="bg-stone-100 border-b border-stone-200 text-stone-700 text-left">
                  <th className="px-3.5 py-2.5 font-bold">Nombre del Producto</th>
                  <th className="px-2.5 py-2.5 font-bold w-[170px]">Categoría</th>
                  <th className="px-2.5 py-2.5 font-bold w-[105px] text-center">
                    Presentación
                  </th>
                  <th className="px-2 py-2.5 font-bold w-[82px] text-center">
                    Stock Mín.
                  </th>
                  {!showArchived && (
                    <>
                      <th className="px-2 py-2.5 font-bold w-[88px] text-center text-emerald-900 bg-emerald-50/50">
                        Inv. Inicial
                      </th>
                      <th className="px-2 py-2.5 font-bold w-[124px] text-center text-blue-950 bg-blue-100/70">
                        💰 VENTA
                      </th>
                      <th className="px-2 py-2.5 font-bold w-[94px] text-center bg-amber-50/60">
                        Inv. Final
                      </th>
                    </>
                  )}
                  <th className="px-3 py-2.5 font-bold w-[120px] text-center">
                    Acciones
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-stone-200">
                {filteredProducts.map((prod) => {
                  const rec = records[prod.id] || {};
                  const m = computeRowMetrics(rec, prod);

                  return (
                    <tr key={prod.id} className="hover:bg-amber-50/25">
                      {/* Inline Editable Name */}
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-3 h-3 rounded-full shrink-0 border ${
                              prod.highlight === 'salmon'
                                ? 'bg-[#F4B084] border-orange-400'
                                : prod.highlight === 'yellow'
                                ? 'bg-[#FFFF00] border-amber-400'
                                : 'bg-white border-stone-300'
                            }`}
                            title="Color en hoja"
                          />
                          <input
                            type="text"
                            defaultValue={prod.name}
                            key={`${prod.id}-${prod.name}`}
                            onBlur={(e) => {
                              const nextName = e.target.value.trim();
                              if (nextName && nextName !== prod.name) {
                                onQuickSaveProduct({ ...prod, name: nextName });
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur();
                            }}
                            className="w-full px-2 py-1 rounded-lg border border-transparent hover:border-stone-300 focus:border-amber-500 focus:bg-white bg-transparent font-bold text-stone-900 focus:outline-none"
                          />
                        </div>
                      </td>

                      {/* Inline Category Selector */}
                      <td className="px-2 py-2">
                        <select
                          value={prod.category}
                          onChange={(e) =>
                            onQuickSaveProduct({ ...prod, category: e.target.value })
                          }
                          className="w-full px-2 py-1 rounded-lg border border-stone-200 bg-stone-50 text-xs font-medium text-stone-700 focus:outline-none focus:border-amber-500"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.icon} {c.name}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Inline Unit Input */}
                      <td className="px-2 py-2 text-center">
                        <input
                          type="text"
                          defaultValue={prod.unit}
                          key={`${prod.id}-unit-${prod.unit}`}
                          onBlur={(e) => {
                            const nextUnit = e.target.value.trim() || 'Unidad';
                            if (nextUnit !== prod.unit) {
                              onQuickSaveProduct({ ...prod, unit: nextUnit });
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                          }}
                          className="w-22 px-2 py-1 text-center rounded-lg border border-stone-200 bg-stone-50 focus:bg-white focus:border-amber-500 text-xs font-semibold text-stone-800 focus:outline-none"
                        />
                      </td>

                      {/* Inline Min Stock */}
                      <td className="px-2 py-2 text-center">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={prod.minStock ?? 2}
                          onChange={(e) =>
                            onQuickSaveProduct({
                              ...prod,
                              minStock:
                                e.target.value === '' ? 0 : Number(e.target.value),
                            })
                          }
                          className="w-16 px-2 py-1 text-center rounded-lg border border-stone-200 bg-stone-50 focus:bg-white focus:border-amber-500 text-xs font-bold focus:outline-none"
                        />
                      </td>

                      {!showArchived && (
                        <>
                          {/* Inicial */}
                          <td className="px-2 py-2 text-center bg-emerald-50/20">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              disabled={isWeekClosed}
                              value={formatQty(rec.inicial)}
                              placeholder="—"
                              onChange={(e) =>
                                onUpdateField(
                                  prod.id,
                                  'inicial',
                                  e.target.value === '' ? null : Number(e.target.value)
                                )
                              }
                              className="w-18 px-2 py-1 text-center rounded-lg border border-emerald-200 bg-white font-bold text-emerald-900 text-xs focus:outline-none focus:border-emerald-500"
                            />
                          </td>

                          {/* VENTA Editable */}
                          <td className="px-2 py-2 text-center bg-blue-50/40">
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                disabled={isWeekClosed}
                                value={
                                  m.isVentaManual
                                    ? formatQty(rec.ventaManual)
                                    : formatQty(m.venta)
                                }
                                placeholder="0"
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  onUpdateField(
                                    prod.id,
                                    'ventaManual',
                                    raw === '' ? null : Number(raw)
                                  );
                                }}
                                title={
                                  m.isVentaManual
                                    ? 'Venta editada manualmente por Admin'
                                    : 'Venta calculada automáticamente (escribe para editar)'
                                }
                                className={`w-20 px-2 py-1 text-center rounded-lg border font-extrabold text-xs focus:outline-none ${
                                  m.isVentaManual
                                    ? 'border-blue-500 bg-blue-100/70 text-blue-950'
                                    : 'border-blue-200 bg-white text-blue-800 focus:border-blue-500'
                                }`}
                              />
                              {m.isVentaManual && !isWeekClosed && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateField(prod.id, 'ventaManual', null)
                                  }
                                  className="p-1 text-blue-600 hover:text-blue-900 cursor-pointer"
                                  title="Volver a cálculo automático de venta"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>

                          {/* Inventario Final */}
                          <td className="px-2 py-2 text-center bg-amber-50/25 font-extrabold text-stone-900 text-xs">
                            {m.inventarioFinal !== null
                              ? formatQty(m.inventarioFinal)
                              : '—'}
                          </td>
                        </>
                      )}

                      {/* Actions */}
                      <td className="px-3 py-2 text-center">
                        {showArchived ? (
                          <button
                            type="button"
                            onClick={() => onRestoreProduct(prod.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                          >
                            <ArchiveRestore className="w-3.5 h-3.5" />
                            <span>Restaurar</span>
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditProduct(prod)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-stone-950 text-xs font-semibold cursor-pointer"
                              title="Abrir editor completo del producto y ventas"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `¿Ocultar "${prod.name}" del catálogo activo?`
                                  )
                                ) {
                                  onDeleteProduct(prod.id);
                                }
                              }}
                              className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Ocultar / Eliminar producto"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
