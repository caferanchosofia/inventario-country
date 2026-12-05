import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Smartphone,
  Share,
  PlusSquare,
  Check,
  Copy,
  WifiOff,
  Compass,
  CloudUpload,
  AlertCircle,
} from 'lucide-react';
import logoRound from '../assets/logo-round.png';

export default function InstallIphoneModal({ isOpen, onClose }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const isArenaPreview =
    typeof window !== 'undefined' &&
    (window.self !== window.top ||
      /e2b\.app|arena\.ai|lmarena/i.test(window.location.hostname));

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.navigator.standalone === true ||
      window.matchMedia('(display-mode: standalone)').matches);

  useEffect(() => {
    if (!isOpen || !appUrl || isArenaPreview) return;
    QRCode.toDataURL(appUrl, {
      width: 200,
      margin: 1,
      color: {
        dark: '#0A0A0C',
        light: '#FFFFFF',
      },
    })
      .then(setQrDataUrl)
      .catch((err) => console.warn('QR error:', err));
  }, [isOpen, appUrl, isArenaPreview]);

  if (!isOpen) return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = appUrl;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden">
        {/* Header */}
        <div className="bg-[#0A0A0C] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <img
              src={logoRound}
              alt="Café Rancho Sofía"
              className="w-8 h-8 rounded-full bg-black ring-1 ring-amber-400/50 object-cover"
            />
            <h3 className="font-bold text-base">Instalar en tu iPhone</h3>
          </div>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-sm">
          {isStandalone && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-3.5 text-xs font-semibold flex items-center gap-2">
              <Check className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>
                ¡Ya estás usando Inventario Cocina instalada como App en tu pantalla de inicio!
              </span>
            </div>
          )}

          {isArenaPreview ? (
            <div className="space-y-3">
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-stone-900">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <strong>¿Por qué sale &ldquo;Preview Unavailable&rdquo; al abrir el enlace directo?</strong>{' '}
                  Por seguridad, las vistas previas internas de Arena son privadas y solo abren dentro de tu cuenta iniciada de Arena.
                </div>
              </div>

              <div className="bg-[#FAF7F2] border border-stone-200 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 font-extrabold text-stone-900 text-xs sm:text-sm">
                  <CloudUpload className="w-4 h-4 text-emerald-700" />
                  <span>
                    Opción Recomendada (Dejarla instalada para siempre en tu iPhone):
                  </span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-stone-700 leading-relaxed">
                  <li>
                    Descarga el archivo <strong>Inventario_Cocina_Subir_A_GitHub.zip</strong> desde el panel de archivos de este chat.
                  </li>
                  <li>
                    Súbelo a un nuevo repositorio en GitHub / Vercel o Firebase Hosting para obtener tu enlace público de Cocina.
                  </li>
                  <li>
                    En segundos te dará tu propio enlace permanente (ej. <code>https://cocina-rancho-sofia.vercel.app</code>) que abre en cualquier iPhone.
                  </li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="bg-[#FAF7F2] border border-stone-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4">
              {qrDataUrl && (
                <div className="bg-white p-2.5 rounded-xl border border-stone-200 shadow-xs shrink-0">
                  <img
                    src={qrDataUrl}
                    alt="Código QR para abrir en iPhone"
                    className="w-36 h-36 sm:w-40 sm:h-40"
                  />
                </div>
              )}

              <div className="space-y-2.5 text-center sm:text-left min-w-0 flex-1">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                  Escanea con la cámara de tu iPhone
                </div>
                <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
                  Apunta la cámara al código QR para abrir tu enlace directo en <strong>Safari</strong>.
                </p>

                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    readOnly
                    value={appUrl}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white border border-stone-300 text-xs text-stone-600 truncate"
                  />
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    {copiedUrl ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedUrl ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 4 Visual iOS Steps */}
          <div className="space-y-2.5">
            <h4 className="font-extrabold text-stone-900 text-xs sm:text-sm">
              Ya con tu enlace abierto en Safari del iPhone, haz esto:
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="border border-stone-200 rounded-xl p-3 bg-white flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-extrabold shrink-0">
                  <Compass className="w-4 h-4" />
                </div>
                <div className="text-xs leading-relaxed">
                  <strong className="block text-stone-900">1. Ábrela en Safari</strong>
                  Usa el navegador <strong>Safari</strong> de tu iPhone.
                </div>
              </div>

              <div className="border border-stone-200 rounded-xl p-3 bg-white flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-extrabold shrink-0">
                  <Share className="w-4 h-4" />
                </div>
                <div className="text-xs leading-relaxed">
                  <strong className="block text-stone-900">2. Toca &ldquo;Compartir&rdquo;</strong>
                  Toca el cuadrito con la flecha hacia arriba en la barra de Safari.
                </div>
              </div>

              <div className="border border-stone-200 rounded-xl p-3 bg-white flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center font-extrabold shrink-0">
                  <PlusSquare className="w-4 h-4" />
                </div>
                <div className="text-xs leading-relaxed">
                  <strong className="block text-stone-900">
                    3. &ldquo;Agregar a inicio&rdquo;
                  </strong>
                  Desliza el menú y elige <strong>Agregar a pantalla de inicio</strong>.
                </div>
              </div>

              <div className="border border-stone-200 rounded-xl p-3 bg-white flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-extrabold shrink-0">
                  <Check className="w-4 h-4" />
                </div>
                <div className="text-xs leading-relaxed">
                  <strong className="block text-stone-900">4. Toca &ldquo;Agregar&rdquo;</strong>
                  ¡Listo! Quedará instalada con su ícono y funcionará incluso sin internet.
                </div>
              </div>
            </div>
          </div>

          {/* Offline note */}
          <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-emerald-950">
            <WifiOff className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong>100% Autónoma en tu iPhone:</strong> Guarda tus inventarios semanales en la memoria del teléfono y te permite enviar el Excel coloreado o la lista de compras directo por WhatsApp.
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-stone-50 border-t border-stone-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[#0A0A0C] text-amber-200 hover:bg-stone-800 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
