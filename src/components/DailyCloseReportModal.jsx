import React, { useState, useMemo } from 'react';
import {
  X,
  Send,
  Copy,
  Check,
  Star,
  AlertTriangle,
  Trash2,
  PackagePlus,
  Phone,
} from 'lucide-react';
import { DAYS, computeRowMetrics, isNum, formatQty } from '../utils/inventoryMath';
import {
  isCriticalDailyProduct,
  loadSavedPhones,
  savePhonesConfig,
  openWhatsAppWithText,
} from '../utils/cocinaSmartHelpers';
import logoRound from '../assets/logo-round.png';

export default function DailyCloseReportModal({
  isOpen,
  onClose,
  activeWeek,
  activeDay,
  products,
  records,
  userProfile,
  brandConfig,
}) {
  const [selectedDay, setSelectedDay] = useState(
    activeDay === 'inicial' ? 'lun' : activeDay || 'lun'
  );
  const [phones, setPhones] = useState(() => loadSavedPhones());
  const [extraNote, setExtraNote] = useState('');
  const [copied, setCopied] = useState(false);

  const activeProducts = useMemo(
    () => (products || []).filter((p) => p.active !== false),
    [products]
  );

  const reportData = useMemo(() => {
    const criticalList = [];
    const highValueStock = []; // Cortes & Mariscos
    const outList = [];
    const lowList = [];
    const mermaList = [];
    const entradaList = [];

    let totalCountedToday = 0;
    let criticalCountedToday = 0;

    for (const prod of activeProducts) {
      const rec = records?.[prod.id] || {};
      const m = computeRowMetrics(rec, prod);
      const hasDayVal = isNum(rec[selectedDay]);
      if (hasDayVal) totalCountedToday++;

      const isCrit = isCriticalDailyProduct(prod);
      if (isCrit) {
        criticalList.push({ prod, rec, m, hasDayVal });
        if (hasDayVal) criticalCountedToday++;
      }

      if (prod.category === 'Cortes' || prod.category === 'Mariscos') {
        highValueStock.push({ prod, rec, m, hasDayVal });
      }

      if (m.stockStatus === 'out') {
        outList.push({ prod, m });
      } else if (m.stockStatus === 'low') {
        lowList.push({ prod, m });
      }

      if (m.perdida > 0) {
        mermaList.push({
          prod,
          qty: m.perdida,
          reason: rec.mermaReason || 'Sin motivo especificado',
          note: rec.mermaNote || '',
          by: rec.mermaBy || rec.lastBy || '',
        });
      }

      if (m.entradas > 0) {
        entradaList.push({
          prod,
          qty: m.entradas,
          note: rec.entradaNote || '',
          by: rec.entradaBy || rec.lastBy || '',
        });
      }
    }

    return {
      totalProducts: activeProducts.length,
      totalCountedToday,
      criticalTotal: criticalList.length,
      criticalCountedToday,
      highValueStock,
      outList,
      lowList,
      mermaList,
      entradaList,
    };
  }, [activeProducts, records, selectedDay]);

  if (!isOpen) return null;

  const dayObj = DAYS.find((d) => d.key === selectedDay) || DAYS[0];
  const timeStr = new Date().toLocaleTimeString('es-HN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const brandTitleUpper = (
    brandConfig?.businessSubtitle ||
    brandConfig?.businessName ||
    'RESTAURANTE EL TORAZO'
  ).toUpperCase();
  const activeLogo = brandConfig?.customLogoDataUrl || logoRound;

  const buildReportText = () => {
    const lines = [
      `🐂 *CIERRE DIARIO — ${brandTitleUpper} (COCINA)*`,
      `📅 *Día:* ${dayObj.full} (${activeWeek?.dateLabel || ''})`,
      `🕒 *Hora:* ${timeStr} · 👤 *Reporta:* ${userProfile?.name || 'Encargado Cocina'}`,
      `────────────────────`,
      `⭐ *Críticos Nocturnos:* ${reportData.criticalCountedToday}/${reportData.criticalTotal} contados`,
      `📋 *Conteo General:* ${reportData.totalCountedToday}/${reportData.totalProducts} productos`,
    ];

    // 1. Cortes & Mariscos exact stock
    const countedHighVal = reportData.highValueStock.filter(
      (x) => x.m.inventarioFinal !== null
    );
    lines.push(`\n🥩🦐 *STOCK CORTES Y MARISCOS:*`);
    if (countedHighVal.length === 0) {
      lines.push(`• Pendiente capturar conteo de cortes/mariscos.`);
    } else {
      for (const item of countedHighVal) {
        const icon =
          item.m.stockStatus === 'out'
            ? '🔴'
            : item.m.stockStatus === 'low'
            ? '🟠'
            : '🟢';
        lines.push(
          `${icon} ${item.prod.name}: *${formatQty(item.m.inventarioFinal)} ${item.prod.unit}*`
        );
      }
    }

    // 2. Out of stock & Low stock
    if (reportData.outList.length > 0) {
      lines.push(`\n🚨 *AGOTADOS HOY (${reportData.outList.length}):*`);
      for (const x of reportData.outList) {
        lines.push(`• 🔴 ${x.prod.name} (Pedir urgente)`);
      }
    } else {
      lines.push(`\n✅ *Agotados:* Ningún producto en cero.`);
    }

    if (reportData.lowList.length > 0) {
      lines.push(`\n⚠️ *POR AGOTARSE / STOCK BAJO (${reportData.lowList.length}):*`);
      for (const x of reportData.lowList.slice(0, 12)) {
        lines.push(
          `• 🟠 ${x.prod.name}: quedan *${formatQty(x.m.inventarioFinal)} ${x.prod.unit}*`
        );
      }
      if (reportData.lowList.length > 12) {
        lines.push(`• ...y ${reportData.lowList.length - 12} más en lista de compras.`);
      }
    }

    // 3. Mermas
    if (reportData.mermaList.length > 0) {
      lines.push(`\n🗑️ *MERMAS / PÉRDIDAS DE LA SEMANA:*`);
      for (const m of reportData.mermaList) {
        lines.push(
          `• ${m.prod.name}: *-${formatQty(m.qty)} ${m.prod.unit}* (${m.reason}${
            m.note ? ` · ${m.note}` : ''
          }${m.by ? ` — ${m.by}` : ''})`
        );
      }
    }

    // 4. Entradas
    if (reportData.entradaList.length > 0) {
      lines.push(`\n📦 *ENTRADAS RECIBIDAS:*`);
      for (const e of reportData.entradaList) {
        lines.push(
          `• ${e.prod.name}: *+${formatQty(e.qty)} ${e.prod.unit}*${
            e.note ? ` (${e.note})` : ''
          }`
        );
      }
    }

    if (extraNote.trim()) {
      lines.push(`\n📝 *Observaciones:* ${extraNote.trim()}`);
    }

    return lines.join('\n');
  };

  const handleOwnerPhoneChange = (val) => {
    const next = savePhonesConfig({ ...phones, owner: val });
    setPhones(next);
  };

  const handleCopy = async () => {
    const txt = buildReportText();
    try {
      await navigator.clipboard.writeText(txt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const handleSendWhatsApp = () => {
    openWhatsAppWithText(buildReportText(), phones.owner);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-amber-500/40 overflow-hidden">
        {/* Header */}
        <div className="bg-[#0A0A0C] text-white px-5 py-4 flex items-center justify-between border-b border-amber-500/40 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src={activeLogo}
              alt={brandTitleUpper}
              className="w-10 h-10 rounded-full ring-2 ring-amber-400 object-cover bg-black"
            />
            <div>
              <h3 className="font-extrabold text-amber-400 text-base leading-tight">
                📲 Reporte de Cierre Diario (WhatsApp)
              </h3>
              <p className="text-xs text-stone-300">
                Resumen ejecutivo de Cortes, Mariscos, Agotados y Mermas
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-stone-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-sm">
          {/* Quick KPI Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5">
              <div className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                Críticos Hoy
              </div>
              <div className="text-lg font-extrabold text-stone-900">
                {reportData.criticalCountedToday}/{reportData.criticalTotal}
              </div>
            </div>
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-2.5">
              <div className="text-[11px] font-bold text-rose-800 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                Agotados
              </div>
              <div className="text-lg font-extrabold text-rose-700">
                {reportData.outList.length}
              </div>
            </div>
            <div className="bg-stone-100 border border-stone-200 rounded-xl p-2.5">
              <div className="text-[11px] font-bold text-stone-700 flex items-center gap-1">
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                Con Merma
              </div>
              <div className="text-lg font-extrabold text-stone-900">
                {reportData.mermaList.length}
              </div>
            </div>
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
              <div className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                <PackagePlus className="w-3.5 h-3.5 text-emerald-600" />
                +Entradas
              </div>
              <div className="text-lg font-extrabold text-emerald-800">
                {reportData.entradaList.length}
              </div>
            </div>
          </div>

          {/* Day Selector + Owner WhatsApp Number */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Día del cierre a reportar:
              </label>
              <select
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white font-bold text-xs text-stone-900 focus:outline-none focus:border-amber-500"
              >
                {DAYS.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.full}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                WhatsApp del Dueño / Gerente (opcional):
              </label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={phones.owner || ''}
                  onChange={(e) => handleOwnerPhoneChange(e.target.value)}
                  placeholder="Ej. 9999-9999 (queda guardado)"
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-300 text-xs font-semibold focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>
          </div>

          {/* Observation Note */}
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Nota rápida del cierre (opcional):
            </label>
            <input
              type="text"
              value={extraNote}
              onChange={(e) => setExtraNote(e.target.value)}
              placeholder="Ej. Freezers revisados, mañana temprano llega pedido de mariscos..."
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-amber-500"
            />
          </div>

          {/* Preview Box */}
          <div>
            <div className="text-xs font-bold text-stone-600 mb-1">
              Vista previa del mensaje para WhatsApp:
            </div>
            <pre className="bg-stone-950 text-stone-100 rounded-xl p-3.5 text-xs whitespace-pre-wrap font-mono max-h-56 overflow-y-auto border border-stone-800 leading-relaxed">
              {buildReportText()}
            </pre>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-stone-50 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-stone-200 hover:bg-stone-300 text-stone-800 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span>¡Texto copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copiar Reporte</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSendWhatsApp}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold bg-[#25D366] hover:bg-[#1EBE5D] text-stone-950 shadow-md cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Enviar Cierre por WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
}
