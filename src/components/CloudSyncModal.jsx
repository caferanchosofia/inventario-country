import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Users,
  Check,
  Copy,
  Shield,
  Lock,
  Radio,
  KeyRound,
  ChevronDown,
  ChevronRight,
  Cloud,
} from 'lucide-react';
import { sanitizeRoomCode } from '../utils/mqttRoomEngine';
import { normalizeFirebaseUrl } from '../utils/realtimeEngine';

export default function CloudSyncModal({
  isOpen,
  onClose,
  userProfile,
  onUpdateProfile,
  roomCode,
  onChangeRoomCode,
  liveConnected,
  onlineUsers = [],
  adminPin,
  onSaveAdminPin,
  cloudUrl,
  onConnectCloudUrl,
  onDisconnectCloud,
}) {
  const [nameDraft, setNameDraft] = useState(userProfile?.name || '');
  const [roomDraft, setRoomDraft] = useState(roomCode || 'rancho-sofia-cocina-inv');
  const [pinDraft, setPinDraft] = useState(adminPin || '');
  const [unlockPinInput, setUnlockPinInput] = useState('');
  const [staffQr, setStaffQr] = useState('');
  const [copiedStaff, setCopiedStaff] = useState(false);
  const [copiedAdmin, setCopiedAdmin] = useState(false);

  // Optional advanced Firebase accordion
  const [showFirebaseAdv, setShowFirebaseAdv] = useState(Boolean(cloudUrl));
  const [urlDraft, setUrlDraft] = useState(cloudUrl || '');

  const isAdmin = userProfile?.role === 'admin';

  useEffect(() => {
    if (isOpen) {
      setNameDraft(userProfile?.name || '');
      setRoomDraft(roomCode || 'rancho-sofia-cocina-inv');
      setPinDraft(adminPin || '');
      setUrlDraft(cloudUrl || '');
    }
  }, [isOpen, userProfile, roomCode, adminPin, cloudUrl]);

  const baseOrigin =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';

  const activeSala = sanitizeRoomCode(roomCode);
  const extraCloud = cloudUrl ? `&cloud=${encodeURIComponent(cloudUrl)}` : '';
  const staffInviteLink = `${baseOrigin}?sala=${encodeURIComponent(activeSala)}&role=staff${extraCloud}`;
  const adminInviteLink = `${baseOrigin}?sala=${encodeURIComponent(activeSala)}&role=admin${extraCloud}`;

  useEffect(() => {
    if (!isOpen || !staffInviteLink) return;
    QRCode.toDataURL(staffInviteLink, {
      width: 190,
      margin: 1,
      color: { dark: '#0A0A0C', light: '#FFFFFF' },
    })
      .then(setStaffQr)
      .catch(() => {});
  }, [isOpen, staffInviteLink]);

  if (!isOpen) return null;

  const copyText = async (txt, setter) => {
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
    setter(true);
    setTimeout(() => setter(false), 2500);
  };

  const handleSaveName = (e) => {
    e.preventDefault();
    onUpdateProfile({ name: nameDraft.trim() || 'Usuario' });
  };

  const handleSaveRoom = (e) => {
    e.preventDefault();
    const clean = sanitizeRoomCode(roomDraft);
    setRoomDraft(clean);
    onChangeRoomCode(clean);
  };

  const handleTryUnlockAdmin = () => {
    if (!adminPin || unlockPinInput === adminPin) {
      onUpdateProfile({ role: 'admin' });
      setUnlockPinInput('');
    } else {
      window.alert('PIN incorrecto.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden">
        {/* Header */}
        <div className="bg-[#0A0A0C] text-white px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="font-bold text-base leading-tight">
                Equipo Conectado en Tiempo Real
              </h3>
              <p className="text-[11px] text-amber-200/80">
                Sincronización automática lista sin configuraciones complicadas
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

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-sm">
          {/* Live Online Users Banner */}
          <div className="bg-emerald-50/90 border border-emerald-300 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Radio
                  className={`w-4 h-4 ${
                    liveConnected
                      ? 'text-emerald-600 animate-pulse'
                      : 'text-amber-600'
                  }`}
                />
                <span className="font-extrabold text-emerald-950 text-xs sm:text-sm">
                  {liveConnected
                    ? `🟢 Sala en Vivo activa (${onlineUsers.length} conectado${
                        onlineUsers.length === 1 ? '' : 's'
                      } ahora)`
                    : 'Conectando a la sala en vivo...'}
                </span>
              </div>
              <span className="text-xs font-mono bg-white border border-emerald-200 text-emerald-900 px-2 py-0.5 rounded-md">
                Sala: <strong>{activeSala}</strong>
              </span>
            </div>

            {/* Connected People Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {onlineUsers.map((u) => (
                <div
                  key={u.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-emerald-300 text-xs font-bold text-stone-800 shadow-2xs"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{u.name || 'Conectado'}</span>
                  {u.isSelf && (
                    <span className="text-[10px] px-1.5 rounded bg-amber-100 text-amber-900">
                      Tú
                    </span>
                  )}
                  <span className="text-[10px] font-normal text-stone-400">
                    ({u.device})
                  </span>
                </div>
              ))}
            </div>

            {/* Instant Employee QR + Link */}
            <div className="bg-white rounded-xl border border-emerald-200 p-3.5 flex flex-col sm:flex-row items-center gap-4">
              {staffQr && (
                <img
                  src={staffQr}
                  alt="Código QR para empleados"
                  className="w-36 h-36 rounded-lg border border-stone-200 shrink-0"
                />
              )}
              <div className="space-y-2 flex-1 min-w-0 text-center sm:text-left">
                <div className="text-xs font-extrabold text-stone-900">
                  📲 Invitar al Personal de Cocina
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Mándales este enlace por WhatsApp o haz que escaneen este QR. En cuanto lo abran, aparecerán arriba en <strong>Conectados ahora</strong> y verás sus conteos de cocina al instante.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1 justify-center sm:justify-start">
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        `🍗 *Country Wings · Cocina (En Vivo)*\nEntra aquí para capturar el conteo del día:\n${staffInviteLink}`,
                        setCopiedStaff
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    {copiedStaff ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedStaff
                        ? '¡Copiado para WhatsApp!'
                        : 'Copiar Link de Empleados'}
                    </span>
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => copyText(adminInviteLink, setCopiedAdmin)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-amber-300 text-xs font-bold cursor-pointer"
                    >
                      {copiedAdmin ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedAdmin ? '¡Link Admin copiado!' : 'Mi Link de Admin (iPhone)'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* User Name & Admin PIN */}
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-extrabold uppercase tracking-wider text-stone-600">
                Tu Nombre y Permisos
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  isAdmin
                    ? 'bg-amber-500 text-stone-950'
                    : 'bg-blue-100 text-blue-900'
                }`}
              >
                {isAdmin ? '👑 Modo Administrador' : '👤 Modo Empleado'}
              </span>
            </div>

            <form onSubmit={handleSaveName} className="flex items-center gap-2">
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="Tu nombre (ej. Sofía, Carlos - Barra, Ana)..."
                className="flex-1 px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm font-medium focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Guardar Nombre
              </button>
            </form>

            {isAdmin ? (
              <div className="pt-2 border-t border-stone-200 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-stone-600">
                    <KeyRound className="w-4 h-4 text-emerald-700" />
                    <span>Código privado de Cocina (separado del de Café):</span>
                  </div>
                  <form onSubmit={handleSaveRoom} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={roomDraft}
                      onChange={(e) => setRoomDraft(e.target.value)}
                      className="w-44 px-2.5 py-1 rounded-lg border border-stone-300 bg-white font-mono text-xs font-bold"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-lg bg-stone-800 text-white font-bold cursor-pointer"
                    >
                      Cambiar Sala
                    </button>
                  </form>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-stone-600">
                    <Shield className="w-4 h-4 text-amber-600" />
                    <span>PIN para proteger modo Administrador (opcional):</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={8}
                      value={pinDraft}
                      onChange={(e) => setPinDraft(e.target.value)}
                      placeholder="Ej. 1234"
                      className="w-24 px-2.5 py-1 rounded-lg border border-stone-300 bg-white text-center font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onSaveAdminPin(pinDraft.trim());
                        window.alert(
                          pinDraft.trim() ? 'PIN guardado.' : 'PIN desactivado.'
                        );
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold cursor-pointer"
                    >
                      Guardar PIN
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateProfile({ role: 'staff' })}
                      className="px-2.5 py-1 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-700 font-semibold cursor-pointer"
                    >
                      Ver como Empleado
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="pt-2 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-stone-500">
                  Estás en Modo Empleado (captura de conteos y mermas).
                </span>
                <div className="flex items-center gap-1.5">
                  {adminPin && (
                    <input
                      type="password"
                      value={unlockPinInput}
                      onChange={(e) => setUnlockPinInput(e.target.value)}
                      placeholder="PIN Admin"
                      className="w-24 px-2 py-1 rounded-lg border border-stone-300 bg-white text-center"
                    />
                  )}
                  <button
                    type="button"
                    onClick={handleTryUnlockAdmin}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-800 text-white font-semibold cursor-pointer"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Modo Admin</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Optional Advanced Firebase Section */}
          {isAdmin && (
            <div className="border border-stone-200 rounded-xl overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setShowFirebaseAdv((s) => !s)}
                className="w-full px-4 py-2.5 bg-stone-50 hover:bg-stone-100 flex items-center justify-between font-semibold text-stone-600 cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Cloud className="w-4 h-4 text-stone-400" />
                  Opcional avanzado: Conectar Google Firebase propio
                </span>
                {showFirebaseAdv ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>

              {showFirebaseAdv && (
                <div className="p-4 space-y-2.5 bg-white border-t border-stone-200">
                  <p className="text-stone-500">
                    La sala en vivo ya funciona sola automáticamente. Si además deseas enlazar tu propia base de Firebase Realtime Database, pega aquí su URL:
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={urlDraft}
                      onChange={(e) => setUrlDraft(e.target.value)}
                      placeholder="https://tu-proyecto-default-rtdb.firebaseio.com"
                      className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const norm = normalizeFirebaseUrl(urlDraft);
                        if (norm) onConnectCloudUrl(norm);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                    >
                      Conectar
                    </button>
                    {cloudUrl && (
                      <button
                        type="button"
                        onClick={onDisconnectCloud}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-semibold cursor-pointer"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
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
