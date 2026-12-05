import React, { useState, useEffect } from 'react';
import { X, Package, Trash2, TrendingUp, RotateCcw, Star } from 'lucide-react';
import { computeRowMetrics, formatQty, isNum } from '../utils/inventoryMath';
import {
  SUPPLIER_PRESETS,
  getProductSupplier,
  getProductUnitCost,
  isCriticalDailyProduct,
} from '../utils/cocinaSmartHelpers';

const UNIT_PRESETS = [
  'Unidad',
  'Lbs',
  'Bolsa',
  'Caja',
  'Litros',
  'Paquete',
  'Bote',
  'Botella',
  'Galón',
  'Kg',
  'Onzas',
];

export default function ProductModal({
  isOpen,
  onClose,
  product, // null = create mode, object = edit mode
  defaultCategory = 'Condimentos',
  categories,
  record = {},
  isWeekClosed = false,
  onSave,
  onDelete,
  onUpdateRecordFields,
}) {
  const isEdit = Boolean(product?.id);

  const [name, setName] = useState('');
  const [category, setCategory] = useState(defaultCategory || 'Condimentos');
  const [unit, setUnit] = useState('Unidad');
  const [highlight, setHighlight] = useState('');
  const [minStock, setMinStock] = useState(3);
  const [supplier, setSupplier] = useState('Abarrotes y Salsas');
  const [unitCost, setUnitCost] = useState('');
  const [criticalDaily, setCriticalDaily] = useState(false);

  // Weekly sales & stock quick-edit fields inside modal
  const [inicialDraft, setInicialDraft] = useState('');
  const [entradasDraft, setEntradasDraft] = useState('');
  const [perdidaDraft, setPerdidaDraft] = useState('');
  const [ventaManualDraft, setVentaManualDraft] = useState('');
  const [finalManualDraft, setFinalManualDraft] = useState('');

  const metrics = isEdit ? computeRowMetrics(record || {}, product || {}) : null;

  useEffect(() => {
    if (!isOpen) return;
    if (product?.id) {
      setName(product.name || '');
      setCategory(product.category || defaultCategory || 'Condimentos');
      setUnit(product.unit || 'Unidad');
      setHighlight(product.highlight || '');
      setMinStock(product.minStock ?? 3);
      setSupplier(getProductSupplier(product));
      const costVal = getProductUnitCost(product);
      setUnitCost(costVal > 0 ? String(costVal) : '');
      setCriticalDaily(isCriticalDailyProduct(product));

      const rec = record || {};
      setInicialDraft(formatQty(rec.inicial));
      setEntradasDraft(formatQty(rec.entradas));
      setPerdidaDraft(formatQty(rec.perdida));
      setVentaManualDraft(formatQty(rec.ventaManual));
      setFinalManualDraft(formatQty(rec.finalManual));
    } else {
      setName('');
      setCategory(defaultCategory || 'Condimentos');
      setUnit('Unidad');
      setHighlight('');
      setMinStock(3);
      const dummy = { category: defaultCategory || 'Condimentos', name: '' };
      setSupplier(getProductSupplier(dummy));
      setUnitCost('');
      setCriticalDaily(isCriticalDailyProduct(dummy));
      setInicialDraft('');
      setEntradasDraft('');
      setPerdidaDraft('');
      setVentaManualDraft('');
      setFinalManualDraft('');
    }
  }, [product, defaultCategory, isOpen, record]);

  if (!isOpen) return null;

  const parseNumOrNull = (str) => {
    const s = String(str ?? '').trim().replace(',', '.');
    if (s === '') return null;
    const n = Number(s);
    return Number.isNaN(n) ? null : Math.max(0, n);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    const savedProd = await onSave({
      id: product?.id,
      name: name.trim(),
      category,
      unit: unit.trim() || 'Unidad',
      highlight: highlight || null,
      minStock: Number(minStock) || 0,
      supplier,
      unitCost: unitCost === '' ? 0 : Math.max(0, Number(unitCost) || 0),
      criticalDaily: Boolean(criticalDaily),
    });

    const targetId = product?.id || savedProd?.id;
    if (targetId && !isWeekClosed && onUpdateRecordFields) {
      const nextRecPatch = {};
      const rec = record || {};

      const checkDiff = (key, draftStr) => {
        const nextVal = parseNumOrNull(draftStr);
        const prevVal = isNum(rec[key]) ? Number(rec[key]) : null;
        if (nextVal !== prevVal) {
          nextRecPatch[key] = nextVal;
        }
      };

      checkDiff('inicial', inicialDraft);
      checkDiff('entradas', entradasDraft);
      checkDiff('perdida', perdidaDraft);
      checkDiff('ventaManual', ventaManualDraft);
      checkDiff('finalManual', finalManualDraft);

      if (Object.keys(nextRecPatch).length > 0) {
        await onUpdateRecordFields(targetId, nextRecPatch, name.trim());
      }
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden">
        <div className="bg-[#0A0A0C] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-bold text-base leading-tight">
                {isEdit ? 'Editar Producto y Ventas (Admin)' : 'Agregar Nuevo Producto'}
              </h3>
              <p className="text-[11px] text-amber-200/80">
                Los cambios se actualizan al instante en todos los dispositivos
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

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-sm">
          {/* Product Catalog Details */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Nombre del producto (Description)
              </label>
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Lomo de res, Queso cheddar, Salsa especial..."
                className="w-full px-3 py-2 rounded-xl border border-stone-300 font-semibold focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Categoría
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white focus:outline-none focus:border-amber-500"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Presentación (elige o escribe)
                </label>
                <input
                  type="text"
                  list="unit-presets-list"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="Unidad, Lbs, Bolsa, Bote..."
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white focus:outline-none focus:border-amber-500"
                />
                <datalist id="unit-presets-list">
                  {UNIT_PRESETS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Color prioritario en hoja
                </label>
                <select
                  value={highlight}
                  onChange={(e) => setHighlight(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white focus:outline-none focus:border-amber-500"
                >
                  <option value="">Blanco (Normal)</option>
                  <option value="yellow">🟡 Amarillo Prioritario</option>
                  <option value="salmon">🟠 Salmón Especial</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Alerta de Stock Mínimo
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Proveedor asignado
                </label>
                <select
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white focus:outline-none focus:border-amber-500"
                >
                  {SUPPLIER_PRESETS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.icon} {s.id}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Costo Unitario Estimado (L)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Ej. 185.00"
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-amber-50/80 border border-amber-200 cursor-pointer">
              <div className="flex items-center gap-2">
                <Star
                  className={`w-4 h-4 ${
                    criticalDaily
                      ? 'fill-amber-500 text-amber-500'
                      : 'text-stone-400'
                  }`}
                />
                <div>
                  <div className="text-xs font-extrabold text-stone-900">
                    Incluir en «Conteo Nocturno Express»
                  </div>
                  <div className="text-[11px] text-stone-600">
                    Para cortes, mariscos e insumos delicados que se cuentan a diario
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={criticalDaily}
                onChange={(e) => setCriticalDaily(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
            </label>
          </div>

          {/* Weekly Sales & Inventory Quick Adjust for Admin */}
          {!isWeekClosed && (
            <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-blue-950">
                  <TrendingUp className="w-4 h-4 text-blue-700" />
                  <span>Ventas y Existencias de la Semana Activa</span>
                </div>
                {isEdit && metrics?.venta !== null && ventaManualDraft === '' && (
                  <span className="text-[11px] font-semibold text-blue-700">
                    Venta auto actual: <strong>{formatQty(metrics.venta)}</strong>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-emerald-900 mb-1">
                    Inv. Inicial
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={inicialDraft}
                    onChange={(e) => setInicialDraft(e.target.value)}
                    placeholder="—"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-center font-bold text-emerald-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-emerald-800 mb-1">
                    + Entradas / Surtido
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={entradasDraft}
                    onChange={(e) => setEntradasDraft(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-center font-bold text-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-rose-800 mb-1">
                    - Pérdida / Merma
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={perdidaDraft}
                    onChange={(e) => setPerdidaDraft(e.target.value)}
                    placeholder="0"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-center font-bold text-rose-700"
                  />
                </div>

                <div className="col-span-1 sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-extrabold text-blue-900">
                      💰 VENTA (Editar manual o dejar Auto)
                    </label>
                    {ventaManualDraft !== '' && (
                      <button
                        type="button"
                        onClick={() => setVentaManualDraft('')}
                        className="inline-flex items-center gap-0.5 text-[10px] font-bold text-blue-700 hover:underline cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Volver a Auto
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={ventaManualDraft}
                    onChange={(e) => setVentaManualDraft(e.target.value)}
                    placeholder={
                      isEdit && metrics?.venta !== null
                        ? `Automática: ${formatQty(metrics.venta)}`
                        : 'Automática según conteos'
                    }
                    className="w-full px-3 py-1.5 rounded-lg border-2 border-blue-400 bg-white text-center font-extrabold text-blue-900 placeholder:text-stone-400 placeholder:font-normal focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-stone-800">
                      Inv. Final
                    </label>
                    {finalManualDraft !== '' && (
                      <button
                        type="button"
                        onClick={() => setFinalManualDraft('')}
                        className="text-[10px] font-bold text-stone-600 hover:underline cursor-pointer"
                        title="Volver a automático"
                      >
                        Auto
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={finalManualDraft}
                    onChange={(e) => setFinalManualDraft(e.target.value)}
                    placeholder={
                      isEdit && metrics?.inventarioFinal !== null
                        ? `Auto: ${formatQty(metrics.inventarioFinal)}`
                        : 'Auto'
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-center font-extrabold text-stone-900 placeholder:text-stone-400 placeholder:font-normal"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-stone-200 flex items-center justify-between gap-2">
            {isEdit ? (
              <button
                type="button"
                onClick={async () => {
                  if (
                    window.confirm(
                      `¿Ocultar/quitar "${product.name}" del catálogo activo? (Podrás restaurarlo desde la pestaña Productos)`
                    )
                  ) {
                    await onDelete(product.id);
                    onClose();
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Eliminar</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-xs cursor-pointer"
              >
                {isEdit ? 'Guardar Cambios' : 'Agregar Producto'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
