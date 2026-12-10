import React, { useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { motion } from 'framer-motion';
import {
  X,
  QrCode,
  Link2,
  Copy,
  Check,
  Heart,
  ShieldCheck,
  Users,
  Camera,
  CameraOff,
  Loader2,
  Unlink,
  ScanLine,
} from 'lucide-react';
import { CoupleSettings } from '../types';

export interface PairingLinkedInfo {
  partnerName?: string;
  coupleName?: string;
  inviteCode?: string;
}

interface PairingModalProps {
  isOpen: boolean;
  onClose: () => void;
  coupleSettings: CoupleSettings;
  sharedTotal: number;
  sharedCount: number;
  partner1PaidTotal: number;
  partner2PaidTotal: number;
  formatAmount: (amount: number) => string;
  onLinked?: (info?: PairingLinkedInfo) => void;
  onUnlinked?: () => void;
}

interface LinkedState {
  code: string;
  partnerName: string;
  coupleName: string | null;
}

interface CoupleApiState {
  paired?: boolean;
  inviteCode?: string | null;
  partner?: { name?: string } | null;
  coupleName?: string | null;
}

const extractInviteCode = (value: string) => {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';

  try {
    const url = new URL(trimmed);
    const fromUrl =
      url.searchParams.get('pair') ??
      url.searchParams.get('code') ??
      url.searchParams.get('invite');
    if (fromUrl) return fromUrl.trim().toUpperCase();
  } catch (error) {}

  const match = trimmed.match(/NIDO-[A-Z0-9]{4,12}/i);
  if (match) return match[0].toUpperCase();

  return trimmed.toUpperCase();
};

const buildLinked = (
  data: CoupleApiState,
  fallbackCode = ''
): LinkedState | null => {
  if (!data?.paired) return null;

  return {
    code: data.inviteCode || fallbackCode,
    partnerName: data.partner?.name?.trim() || '',
    coupleName: data.coupleName?.trim() || null,
  };
};

interface CameraQrScannerProps {
  onDetected: (value: string) => void;
  onCancel: () => void;
}

const CameraQrScanner: React.FC<CameraQrScannerProps> = ({
  onDetected,
  onCancel,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const detectedRef = useRef(onDetected);
  const [status, setStatus] = useState<'starting' | 'scanning' | 'error'>(
    'starting'
  );
  const [message, setMessage] = useState('');

  useEffect(() => {
    detectedRef.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    let cancelled = false;

    const stopStream = () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };

    const start = async () => {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setStatus('error');
        setMessage(
          'Tu navegador no permite abrir la cámara. Ingresá el código manualmente.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' } },
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;

        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        await video.play();

        const { default: jsQR } = await import('jsqr');
        if (cancelled) return;

        setStatus('scanning');

        const scan = () => {
          if (cancelled) return;

          const currentVideo = videoRef.current;
          const canvas = canvasRef.current;

          if (
            currentVideo &&
            canvas &&
            currentVideo.readyState >= 2 &&
            currentVideo.videoWidth > 0 &&
            currentVideo.videoHeight > 0
          ) {
            const width = currentVideo.videoWidth;
            const height = currentVideo.videoHeight;
            canvas.width = width;
            canvas.height = height;

            const context = canvas.getContext('2d', {
              willReadFrequently: true,
            });

            if (context) {
              context.drawImage(currentVideo, 0, 0, width, height);
              const image = context.getImageData(0, 0, width, height);
              const result = jsQR(image.data, width, height, {
                inversionAttempts: 'dontInvert',
              });

              if (result?.data) {
                stopStream();
                detectedRef.current(result.data);
                return;
              }
            }
          }

          frameRef.current = requestAnimationFrame(scan);
        };

        frameRef.current = requestAnimationFrame(scan);
      } catch (error) {
        if (cancelled) return;
        setStatus('error');
        setMessage(
          'No pudimos acceder a la cámara. Revisá los permisos del navegador e intentá de nuevo, o ingresá el código manualmente.'
        );
      }
    };

    start();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-purple-500/30 bg-black/70">
      <video
        ref={videoRef}
        className="h-56 w-full object-cover"
        muted
        playsInline
      />
      <canvas ref={canvasRef} className="hidden" />

      {status === 'scanning' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative h-40 w-40 rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
            <span className="absolute inset-x-2 top-1/2 h-0.5 animate-pulse bg-emerald-400/90" />
            <span className="absolute left-2 top-2 h-4 w-4 rounded-tl-lg border-l-2 border-t-2 border-emerald-300" />
            <span className="absolute right-2 top-2 h-4 w-4 rounded-tr-lg border-r-2 border-t-2 border-emerald-300" />
            <span className="absolute bottom-2 left-2 h-4 w-4 rounded-bl-lg border-b-2 border-l-2 border-emerald-300" />
            <span className="absolute bottom-2 right-2 h-4 w-4 rounded-br-lg border-b-2 border-r-2 border-emerald-300" />
          </div>
        </div>
      )}

      {status === 'starting' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 text-slate-200">
          <Loader2 className="h-6 w-6 animate-spin text-purple-300" />
          <p className="text-xs">Iniciando cámara...</p>
        </div>
      )}

      {status === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/80 px-6 text-center text-slate-200">
          <CameraOff className="h-6 w-6 text-amber-300" />
          <p className="text-[11px] leading-relaxed">{message}</p>
        </div>
      )}

      <div className="absolute bottom-3 left-0 right-0 flex justify-center">
        <button
          type="button"
          onClick={onCancel}
          className="flex items-center gap-1.5 rounded-lg bg-black/70 px-3 py-1.5 text-[11px] font-semibold text-slate-200 backdrop-blur transition-colors hover:bg-black/90"
        >
          <CameraOff className="h-3.5 w-3.5" />
          Detener cámara
        </button>
      </div>
    </div>
  );
};

export const PairingModal: React.FC<PairingModalProps> = ({
  isOpen,
  onClose,
  coupleSettings,
  sharedTotal,
  sharedCount,
  partner1PaidTotal,
  partner2PaidTotal,
  formatAmount,
  onLinked,
  onUnlinked,
}) => {
  const [mode, setMode] = useState<'invite' | 'join'>('invite');
  const [myCode, setMyCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [linked, setLinked] = useState<LinkedState | null>(null);
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [unlinking, setUnlinking] = useState(false);
  const [scanning, setScanning] = useState(false);

  const onLinkedRef = useRef(onLinked);
  const onUnlinkedRef = useRef(onUnlinked);

  useEffect(() => {
    onLinkedRef.current = onLinked;
  }, [onLinked]);

  useEffect(() => {
    onUnlinkedRef.current = onUnlinked;
  }, [onUnlinked]);

  const notifyLinked = useCallback((record: LinkedState) => {
    onLinkedRef.current?.({
      partnerName: record.partnerName || undefined,
      coupleName: record.coupleName ?? undefined,
      inviteCode: record.code || undefined,
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setError('');
    setCopied(null);
    setScanning(false);
    setJoining(false);
    setCreating(false);
    setUnlinking(false);
    setOrigin(typeof window !== 'undefined' ? window.location.origin : '');

    let pending = '';
    try {
      pending = (
        localStorage.getItem('mis_gastos_pending_pair') || ''
      ).toUpperCase();
    } catch (e) {}

    if (pending) {
      setJoinCode(pending);
      setMode('join');
    } else {
      setJoinCode('');
      setMode('invite');
    }

    const init = async () => {
      setLoading(true);

      try {
        const res = await fetch('/api/couple', { cache: 'no-store' });
        if (!res.ok) throw new Error('No se pudo obtener la pareja.');

        const data = (await res.json()) as CoupleApiState;
        if (cancelled) return;

        const record = buildLinked(data, pending);
        if (record) {
          setLinked(record);
          setMyCode(data.inviteCode || '');
          try {
            localStorage.removeItem('mis_gastos_pending_pair');
          } catch (e) {}
          notifyLinked(record);
        } else {
          setLinked(null);
          setMyCode(typeof data.inviteCode === 'string' ? data.inviteCode : '');
          if (pending) setMode('join');
        }
      } catch (e) {
        if (!cancelled) {
          setError('No se pudo conectar con el servidor. Intentá de nuevo.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    init();

    return () => {
      cancelled = true;
    };
  }, [isOpen, notifyLinked]);

  useEffect(() => {
    if (!isOpen || linked || loading) return;

    let cancelled = false;

    const checkPairing = async () => {
      try {
        const res = await fetch('/api/couple', { cache: 'no-store' });
        if (!res.ok) return;

        const data = (await res.json()) as CoupleApiState;
        if (cancelled) return;

        const record = buildLinked(data, myCode);
        if (!record) return;

        setLinked(record);
        setMyCode(data.inviteCode || myCode);
        try {
          localStorage.removeItem('mis_gastos_pending_pair');
        } catch (e) {}
        notifyLinked(record);
      } catch (e) {}
    };

    const interval = setInterval(checkPairing, 5000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [isOpen, linked, loading, myCode, notifyLinked]);

  if (!isOpen) return null;

  const inviteLink =
    myCode && origin
      ? `${origin}/dashboard?pair=${encodeURIComponent(myCode)}`
      : myCode;
  const qrValue = inviteLink || myCode;
  const partnerDisplayName =
    linked?.partnerName || coupleSettings.partner2.name;
  const pairDisplayName =
    linked?.coupleName ||
    coupleSettings.pairName ||
    `${coupleSettings.partner1.name} & ${partnerDisplayName}`;

  const copyValue = async (value: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch (e) {
      setError('No se pudo copiar. Copialo manualmente.');
    }
  };

  const handleCreateInvite = async () => {
    setCreating(true);
    setError('');

    try {
      const res = await fetch('/api/couple/invite', {
        method: 'POST',
      });
      const data = (await res.json().catch(() => ({}))) as CoupleApiState & {
        error?: string;
      };

      if (!res.ok) {
        setError(data?.error || 'No se pudo generar el código de invitación.');
        return;
      }

      if (typeof data.inviteCode === 'string' && data.inviteCode) {
        setMyCode(data.inviteCode);
      }

      const record = buildLinked(data, data.inviteCode || '');
      if (record) {
        setLinked(record);
        notifyLinked(record);
      }
    } catch (e) {
      setError('No se pudo conectar con el servidor. Intentá de nuevo.');
    } finally {
      setCreating(false);
    }
  };

  const joinWithCode = async (rawCode: string) => {
    const code = extractInviteCode(rawCode);

    if (!code) {
      setError('Ingresá el código de invitación de tu pareja.');
      return;
    }

    if (myCode && code === myCode.toUpperCase()) {
      setError(
        'Ese es tu propio código. Compartilo con tu pareja para que se una.'
      );
      return;
    }

    setJoining(true);
    setScanning(false);
    setError('');

    try {
      const res = await fetch('/api/couple/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json().catch(() => ({}))) as CoupleApiState & {
        error?: string;
      };

      if (!res.ok) {
        setError(
          data?.error || 'No se pudo vincular la cuenta. Intentá nuevamente.'
        );
        return;
      }

      const record = buildLinked(data, code);
      if (!record) {
        setError(
          'El código es válido, pero la vinculación no se completó. Intentá de nuevo.'
        );
        return;
      }

      setJoinCode('');
      setLinked(record);
      try {
        localStorage.removeItem('mis_gastos_pending_pair');
      } catch (e) {}
      notifyLinked(record);
    } catch (e) {
      setError('No se pudo conectar con el servidor. Revisá tu conexión.');
    } finally {
      setJoining(false);
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    joinWithCode(joinCode);
  };

  const handleUnlink = async () => {
    setUnlinking(true);
    setError('');

    try {
      const res = await fetch('/api/couple', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leave' }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error || 'No se pudo desvincular la pareja.');
        return;
      }

      setLinked(null);
      setMyCode('');
      setMode('invite');
      setJoinCode('');
      setScanning(false);
      try {
        localStorage.removeItem('mis_gastos_pairing');
        localStorage.removeItem('mis_gastos_pair_code');
      } catch (e) {}
      onUnlinkedRef.current?.();
    } catch (e) {
      setError('No se pudo conectar con el servidor. Intentá de nuevo.');
    } finally {
      setUnlinking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md"
        onClick={onClose}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-lg mx-auto max-h-[90dvh] overflow-y-auto box-border rounded-3xl bg-[#15122e] border border-purple-500/30 p-6 sm:p-7 shadow-2xl z-10 text-white no-scrollbar"
      >
        <div className="absolute top-0 right-0 w-64 h-64 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Cerrar"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5 pr-10">
          <div className="w-10 h-10 rounded-xl bg-purple-600/20 text-purple-300 border border-purple-500/30 flex items-center justify-center">
            <QrCode className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-bold font-display text-white">
              Vincular cuentas de pareja
            </h3>
            <p className="text-xs text-slate-400">
              Compartan los gastos y vean quién pagó cada cosa
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-12 text-slate-300">
            <Loader2 className="w-6 h-6 animate-spin text-purple-300" />
            <p className="text-xs">Cargando estado de la pareja...</p>
          </div>
        ) : linked ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/30">
              <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Cuentas vinculadas
              </p>
              <div className="flex items-center gap-3 mt-3">
                <div className="flex -space-x-2.5">
                  <div
                    className={`w-11 h-11 rounded-full bg-gradient-to-tr ${coupleSettings.partner1.colorTheme} border-2 border-[#15122e] flex items-center justify-center font-bold text-sm text-white`}
                  >
                    {coupleSettings.partner1.avatarType === 'emoji'
                      ? coupleSettings.partner1.avatarEmoji
                      : coupleSettings.partner1.name.charAt(0).toUpperCase() ||
                        'P1'}
                  </div>
                  <div
                    className={`w-11 h-11 rounded-full bg-gradient-to-tr ${coupleSettings.partner2.colorTheme} border-2 border-[#15122e] flex items-center justify-center font-bold text-sm text-white`}
                  >
                    {coupleSettings.partner2.avatarType === 'emoji'
                      ? coupleSettings.partner2.avatarEmoji
                      : coupleSettings.partner2.name.charAt(0).toUpperCase() ||
                        'P2'}
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">
                    {pairDisplayName}
                  </p>
                  <p className="text-[11px] text-emerald-200/80">
                    {coupleSettings.partner1.name} & {partnerDisplayName}
                  </p>
                  {linked.code && (
                    <p className="text-[11px] text-emerald-200/80 mt-0.5">
                      Código: <span className="font-mono font-bold">{linked.code}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                <p className="text-[10px] text-slate-400">
                  Gasto compartido total
                </p>
                <p className="text-sm font-bold text-white tabular-nums">
                  {formatAmount(sharedTotal)}
                </p>
                <p className="text-[10px] text-slate-500">
                  {sharedCount} movimientos
                </p>
              </div>
              <div className="p-3 rounded-xl bg-pink-950/20 border border-pink-500/20">
                <p className="text-[10px] text-slate-400">Pagado por ti</p>
                <p className="text-sm font-bold text-pink-300 tabular-nums">
                  {formatAmount(partner1PaidTotal)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-indigo-950/20 border border-indigo-500/20">
                <p className="text-[10px] text-slate-400">
                  Pagado por {partnerDisplayName}
                </p>
                <p className="text-sm font-bold text-blue-300 tabular-nums">
                  {formatAmount(partner2PaidTotal)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-black/30 border border-white/5 flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-300" />
                <div>
                  <p className="text-[10px] text-slate-400">Estado</p>
                  <p className="text-xs font-bold text-white">Sincronizado</p>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/20 text-[11px] text-slate-300 flex items-start gap-2">
              <Heart className="w-4 h-4 text-pink-300 shrink-0 mt-0.5" />
              <span>
                Ambos pueden ver el gasto compartido y quién pagó cada
                movimiento. Ya pueden registrar gastos en pareja.
              </span>
            </div>

            {error && (
              <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                onClick={handleUnlink}
                disabled={unlinking}
                className="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-60 text-slate-300 text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                {unlinking ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Unlink className="w-3.5 h-3.5" />
                )}
                Desvincular
              </button>
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-purple-600/30 transition-all cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-1 bg-black/40 p-1 rounded-xl border border-white/5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('invite');
                  setScanning(false);
                  setError('');
                }}
                className={`py-2 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  mode === 'invite'
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                Invitar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('join');
                  setError('');
                }}
                className={`py-2 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  mode === 'join'
                    ? 'bg-purple-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ScanLine className="w-3.5 h-3.5" />
                Unirme
              </button>
            </div>

            {mode === 'invite' ? (
              myCode ? (
                <div className="p-4 rounded-2xl bg-black/40 border border-purple-500/25 flex flex-col items-center">
                  <div className="bg-white p-3 rounded-2xl">
                    <QRCodeSVG value={qrValue} size={168} level="M" />
                  </div>
                  <p className="text-xs text-slate-300 font-semibold mt-3">
                    Tu código de invitación
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-lg font-black font-mono tracking-wider text-purple-200">
                      {myCode}
                    </span>
                    <button
                      onClick={() => copyValue(myCode, 'code')}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 transition-colors cursor-pointer"
                      title="Copiar código"
                    >
                      {copied === 'code' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <button
                    onClick={() => copyValue(inviteLink, 'link')}
                    className="mt-3 w-full flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] font-semibold text-slate-200 transition-colors hover:bg-white/10"
                  >
                    {copied === 'link' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Link2 className="w-3.5 h-3.5" />
                    )}
                    {copied === 'link' ? 'Enlace copiado' : 'Copiar enlace de invitación'}
                  </button>

                  <p className="text-[11px] text-slate-400 mt-2 text-center">
                    Tu pareja debe escanear este QR desde su cuenta o ingresar
                    este código en la pestaña “Unirme”.
                  </p>
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-black/40 border border-purple-500/25 text-center">
                  <div className="mx-auto w-11 h-11 rounded-2xl bg-purple-600/20 border border-purple-500/30 text-purple-200 flex items-center justify-center">
                    <Link2 className="w-5 h-5" />
                  </div>
                  <p className="mt-3 text-sm font-bold text-white">
                    Generá tu código de invitación
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                    Creamos un código único para tu espacio compartido. Tu pareja
                    lo escanea o lo ingresa para vincularse con vos.
                  </p>
                  <button
                    onClick={handleCreateInvite}
                    disabled={creating}
                    className="mt-4 w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg shadow-purple-600/30 transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    {creating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <QrCode className="w-4 h-4" />
                    )}
                    {creating ? 'Generando código...' : 'Generar código de invitación'}
                  </button>
                </div>
              )
            ) : (
              <div className="space-y-3">
                {scanning ? (
                  <CameraQrScanner
                    onDetected={(value) => {
                      setScanning(false);
                      setJoinCode(extractInviteCode(value));
                      void joinWithCode(value);
                    }}
                    onCancel={() => setScanning(false)}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setScanning(true);
                    }}
                    className="w-full py-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-200 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Camera className="w-4 h-4" />
                    Escanear QR con la cámara
                  </button>
                )}

                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-white/10" />
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                    o ingresá el código
                  </span>
                  <div className="h-px flex-1 bg-white/10" />
                </div>

                <form onSubmit={handleJoinSubmit} className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">
                      Código de tu pareja
                    </label>
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => {
                        setJoinCode(e.target.value.toUpperCase());
                        if (error) setError('');
                      }}
                      placeholder="NIDO-XXXXXX"
                      className="w-full text-sm font-mono tracking-wider px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none focus:border-purple-400"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={joining}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg shadow-purple-600/30 transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    {joining ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Link2 className="w-4 h-4" />
                    )}
                    {joining ? 'Vinculando cuentas...' : 'Vincular cuentas'}
                  </button>
                </form>

                <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/20 text-[11px] text-slate-300 flex items-start gap-2">
                  <Heart className="w-4 h-4 text-pink-300 shrink-0 mt-0.5" />
                  <span>
                    Podés escanear el QR desde la cámara de este dispositivo o
                    pegar el código o enlace de invitación manualmente.
                  </span>
                </div>
              </div>
            )}

            {error && (
              <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
};
