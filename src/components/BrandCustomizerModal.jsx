import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Upload,
  RotateCcw,
  EyeOff,
  Eye,
  Sparkles,
  Palette,
  Check,
  Building2,
  Coins,
} from 'lucide-react';
import {
  CURRENCY_OPTIONS,
  DEFAULT_BRAND_CONFIG,
  compressLogoFileToDataUrl,
} from '../utils/cocinaSmartHelpers';
import { COLOR_THEMES } from '../utils/themePresets';
import defaultLogoRound from '../assets/logo-round.png';

export default function BrandCustomizerModal({
  isOpen,
  onClose,
  brandConfig,
  onSaveBrandConfig,
  blindCountMode,
  onToggleBlindCountMode,
  themeId,
  onSelectTheme,
}) {
  const [nameDraft, setNameDraft] = useState('');
  const [subDraft, setSubDraft] = useState('');
  const [currencyDraft, setCurrencyDraft] = useState('L');
  const [logoDraft, setLogoDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (isOpen && brandConfig) {
      setNameDraft(brandConfig.businessName || DEFAULT_BRAND_CONFIG.businessName);
      setSubDraft(
        brandConfig.businessSubtitle || DEFAULT_BRAND_CONFIG.businessSubtitle
      );
      setCurrencyDraft(brandConfig.currency || 'L');
      setLogoDraft(brandConfig.customLogoDataUrl || '');
    }
  }, [isOpen, brandConfig]);

  if (!isOpen) return null;

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await compressLogoFileToDataUrl(file, 180);
      setLogoDraft(dataUrl);
    } catch {
      window.alert('No se pudo cargar esa imagen. Intenta con otra foto PNG o JPG.');
    } finally {
      setUploading(false);
    }
  };

  const handleResetDefault = () => {
    setNameDraft(DEFAULT_BRAND_CONFIG.businessName);
    setSubDraft(DEFAULT_BRAND_CONFIG.businessSubtitle);
    setCurrencyDraft(DEFAULT_BRAND_CONFIG.currency);
    setLogoDraft('');
    onSelectTheme?.('cw_rojo');
  };

  const handleApplyPreset = (preset) => {
    setNameDraft(preset.name);
    setSubDraft(preset.sub);
    if (preset.theme) onSelectTheme?.(preset.theme);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveBrandConfig({
      businessName: nameDraft.trim() || DEFAULT_BRAND_CONFIG.businessName,
      businessSubtitle: subDraft.trim() || DEFAULT_BRAND_CONFIG.businessSubtitle,
      currency: currencyDraft || 'L',
      customLogoDataUrl: logoDraft || '',
    });
    onClose();
  };

  const previewLogo = logoDraft || defaultLogoRound;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-amber-500/40 overflow-hidden">
        {/* Header */}
        <div className="bg-[#0A0A0C] text-white px-5 py-4 flex items-center justify-between border-b border-amber-500/40 shrink-0">
          <div className="flex items-center gap-3">
            <img
              src={previewLogo}
              alt="Logo"
              className="w-10 h-10 rounded-full ring-2 ring-amber-400 object-cover bg-black"
            />
            <div>
              <h3 className="font-extrabold text-amber-400 text-base leading-tight">
                Marca del Negocio y Conteo Ciego (Admin)
              </h3>
              <p className="text-xs text-stone-300">
                Personaliza logo, nombre y moneda en segundos o activa el modo anti-trampa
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

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-5 text-sm">
          {/* 1. Blind Count Mode Section */}
          <div
            className={`rounded-2xl p-4 border-2 transition ${
              blindCountMode
                ? 'bg-stone-950 text-white border-amber-500 shadow-md'
                : 'bg-stone-50 text-stone-900 border-stone-200'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {blindCountMode ? (
                    <EyeOff className="w-5 h-5 text-amber-400 shrink-0" />
                  ) : (
                    <Eye className="w-5 h-5 text-stone-500 shrink-0" />
                  )}
                  <span
                    className={`font-extrabold text-sm ${
                      blindCountMode ? 'text-amber-300' : 'text-stone-900'
                    }`}
                  >
                    🔒 Modo «Conteo Ciego» para Empleados
                  </span>
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    blindCountMode ? 'text-stone-300' : 'text-stone-600'
                  }`}
                >
                  Oculta a los usuarios en <strong>Modo Empleado</strong> las existencias de días anteriores, el inventario inicial y el botón <em>&ldquo;Igual&rdquo;</em>. Obliga a contar físicamente en cocina sin copiar números. (Tú como Admin sigues viendo todo).
                </p>
              </div>

              <button
                type="button"
                onClick={() => onToggleBlindCountMode(!blindCountMode)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 transition cursor-pointer ${
                  blindCountMode
                    ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-sm'
                    : 'bg-stone-900 hover:bg-stone-800 text-white'
                }`}
              >
                {blindCountMode ? 'ACTIVO (Quitar)' : 'Activar Ahora'}
              </button>
            </div>
          </div>

          {/* 2. Instant Brand Customizer */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-stone-700">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>Personalizador Instantáneo de Marca (Demos y Clientes)</span>
              </div>
              <button
                type="button"
                onClick={handleResetDefault}
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-900 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restaurar Country Wings</span>
              </button>
            </div>

            {/* Quick Sales Demo Presets */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-bold text-stone-500">
                Demos rápidas (1 toque):
              </span>
              {[
                {
                  label: '🐔 Country Wings',
                  name: 'Country Wings · Cocina',
                  sub: 'Country Wings',
                  theme: 'cw_rojo',
                },
                {
                  label: '🐂 El Torazo',
                  name: 'El Torazo · Cocina',
                  sub: 'Restaurante El Torazo',
                  theme: 'torazo_gold',
                },
                {
                  label: '🔥 Asador Brasa',
                  name: 'La Brasa · Parrilla',
                  sub: 'Steakhouse & Grill',
                  theme: 'ranchero_brasa',
                },
                {
                  label: '🦐 Marisquería',
                  name: 'Puerto Mar · Cocina',
                  sub: 'Mariscos y Ceviches',
                  theme: 'esmeralda_chef',
                },
              ].map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => handleApplyPreset(pr)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-stone-100 hover:bg-amber-100 text-stone-800 border border-stone-200 cursor-pointer"
                >
                  {pr.label}
                </button>
              ))}
            </div>

            {/* Logo Uploader */}
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={previewLogo}
                  alt="Preview"
                  className="w-14 h-14 rounded-full object-cover bg-black ring-2 ring-amber-500 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-stone-900">
                    Logo del Restaurante / Cliente
                  </div>
                  <p className="text-[11px] text-stone-500">
                    Sube cualquier imagen desde tu celular o PC y se ajustará en círculo automáticamente.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0A0A0C] hover:bg-stone-800 text-amber-400 text-xs font-extrabold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Cargando...' : 'Subir Logo'}</span>
                </button>
              </div>
            </div>

            {/* Business Name, Subtitle & Currency */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1 text-xs font-bold text-stone-700 mb-1">
                  <Building2 className="w-3.5 h-3.5 text-stone-400" />
                  <span>Título corto (Barra principal)</span>
                </label>
                <input
                  type="text"
                  required
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Ej. Country Wings · Cocina"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-bold text-xs focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Nombre en Reportes WhatsApp / Impresión
                </label>
                <input
                  type="text"
                  value={subDraft}
                  onChange={(e) => setSubDraft(e.target.value)}
                  placeholder="Ej. Alitas Country Wings"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-semibold text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1 text-xs font-bold text-stone-700 mb-1">
                <Coins className="w-3.5 h-3.5 text-amber-600" />
                <span>Moneda para Costos y Pedidos</span>
              </label>
              <select
                value={currencyDraft}
                onChange={(e) => setCurrencyDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white font-bold text-xs text-stone-900 focus:outline-none focus:border-amber-500"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Color Theme Quick Selector */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-stone-700">
                <Palette className="w-3.5 h-3.5 text-amber-600" />
                <span>Paleta de Colores de la App</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {Object.values(COLOR_THEMES).map((t) => {
                  const sel = themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onSelectTheme?.(t.id)}
                      className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer ${
                        sel
                          ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-500/40'
                          : 'border-stone-200 bg-white hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-4 h-4 rounded-full shrink-0 border border-stone-300"
                          style={{ backgroundColor: t.swatch[0] }}
                        />
                        <span
                          className="w-4 h-4 rounded-full shrink-0 -ml-3 border border-white"
                          style={{ backgroundColor: t.swatch[1] }}
                        />
                        <span className="text-xs font-bold text-stone-800 truncate">
                          {t.name}
                        </span>
                      </div>
                      {sel && <Check className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-stone-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-stone-600 hover:bg-stone-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-stone-950 shadow-sm cursor-pointer"
            >
              Guardar Marca y Ajustes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
