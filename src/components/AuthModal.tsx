import React, { useState } from 'react';
import { motion, AnimatePresence } from "framer-motion";
import { X, Wallet, Heart, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { isStandaloneDisplay } from '../lib/pwa';
import { markOnboardingPending } from '../lib/onboarding';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'login' | 'register';
  onClose: () => void;
  onSuccessLogin: () => void;
  hideCloseButton?: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode,
  onClose,
  onSuccessLogin,
  hideCloseButton = false,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [partnerInvite, setPartnerInvite] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Keep state in sync if initialMode changes
  React.useEffect(() => {
    setMode(initialMode);
    setSubmitted(false);
    setLoading(false);
    setErrorMessage('');
  }, [initialMode, isOpen]);

  // Only queue the welcome onboarding when the login happens inside the
  // installed PWA (standalone), never in a normal browser tab.
  React.useEffect(() => {
    if (!submitted) return;
    if (isStandaloneDisplay()) markOnboardingPending();
  }, [submitted]);

  // Redirect automatically shortly after a successful login/register
  React.useEffect(() => {
    if (!submitted) return;

    const timer = setTimeout(() => {
      onClose();
      onSuccessLogin();
    }, 900);

    return () => clearTimeout(timer);
  }, [submitted]);

  if (!isOpen) return null;

  const authenticate = async (loginEmail: string, loginPassword: string) => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: loginEmail, password: loginPassword }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setErrorMessage(
        data?.error || 'Correo o contraseña incorrectos. Verifica tus datos e intenta nuevamente.'
      );
      return false;
    }

    setSubmitted(true);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      setErrorMessage('Ingresa tu correo y contraseña.');
      return;
    }

    if (mode === 'register' && !name.trim()) {
      setErrorMessage('Ingresa tu nombre para crear la cuenta.');
      return;
    }

    if (mode === 'register' && password.length < 8) {
      setErrorMessage('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    setLoading(true);

    try {
      if (mode === 'register') {
        const response = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            email: cleanEmail,
            password,
          }),
        });

        if (!response.ok) {
          const data = await response.json().catch(() => null);
          setErrorMessage(data?.error || 'No se pudo crear la cuenta. Intenta nuevamente.');
          return;
        }

        setSubmitted(true);
        return;
      }

      await authenticate(cleanEmail, password);
    } catch (error) {
      console.error('Error de autenticación:', error);
      setErrorMessage('No pudimos conectar con el servidor. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    const demoEmail = 'ana@nidomdwallet.com';
    const demoPassword = 'Nido1234!';

    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setErrorMessage('');
    setLoading(true);

    try {
      await authenticate(demoEmail, demoPassword);
    } catch (error) {
      console.error('Error al iniciar con el usuario de prueba:', error);
      setErrorMessage('No pudimos conectar con el servidor. Intenta nuevamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative w-full max-w-lg mx-auto max-h-[90dvh] overflow-y-auto overflow-x-hidden box-border no-scrollbar rounded-3xl bg-[#141129] border border-purple-500/30 p-6 sm:p-8 shadow-2xl z-10 text-white"
      >
        {/* Glow */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        {!hideCloseButton && (
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {submitted ? (
          <div className="text-center py-8 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 mx-auto flex items-center justify-center shadow-lg">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <h3 className="text-2xl font-bold font-display text-white">
              {mode === 'register' ? '¡Cuenta creada con éxito!' : '¡Bienvenido de vuelta!'}
            </h3>

            <p className="text-sm text-slate-300 leading-relaxed max-w-xs mx-auto">
              {mode === 'register'
                ? `Hemos preparado tu espacio financiero. Revisa tu correo (${email}) para activar tu código de invitación para tu pareja.`
                : `Sesión iniciada correctamente como ${email}. Cargando tus finanzas sincronizadas...`}
            </p>

            <button
              onClick={() => {
                onClose();
                onSuccessLogin();
              }}
              className="mt-4 px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-sm shadow-lg shadow-purple-600/30 transition-all cursor-pointer flex items-center justify-center gap-2 mx-auto"
            >
              <span>Entrar al Dashboard de la App</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div>
            {/* Header */}
            <div className="flex items-center gap-3 mb-6 pr-10">
              <div className="w-10 h-10 rounded-xl bg-purple-600/30 border border-purple-500/30 flex items-center justify-center text-purple-300">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xl font-bold font-display text-white">Mis Gastos</h3>
                <p className="text-xs text-slate-400">Tu gestor financiero inteligente</p>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-black/40 rounded-xl border border-white/5 text-xs font-semibold mb-6">
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`py-2 rounded-lg transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-purple-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Crear Cuenta
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`py-2 rounded-lg transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-purple-600 text-white shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Iniciar Sesión
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Tu Nombre
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Sofía"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-purple-400"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ejemplo@correo.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-purple-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Contraseña
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/30 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-purple-400"
                />
              </div>

              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs leading-relaxed">
                  {errorMessage}
                </div>
              )}

              {mode === 'register' && (
                <label className="flex items-start gap-2.5 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={partnerInvite}
                    onChange={(e) => setPartnerInvite(e.target.checked)}
                    className="mt-0.5 rounded border-purple-500 text-purple-600 accent-purple-600"
                  />
                  <span className="text-xs text-slate-300 leading-tight">
                    Quiero generar un enlace de invitación para vincular a mi pareja de inmediato.
                  </span>
                </label>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-sm shadow-lg shadow-purple-600/30 hover:scale-[1.01] active:scale-[0.99] transition-all cursor-pointer flex items-center justify-center gap-2 mt-2"
              >
                <span>
                  {loading
                    ? 'Procesando...'
                    : mode === 'register'
                      ? 'Empezar gratis ahora'
                      : 'Acceder a mi cuenta'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Test user access */}
              <button
                type="button"
                onClick={handleDemoLogin}
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-60 disabled:cursor-not-allowed border border-purple-500/20 text-purple-300 hover:text-white font-semibold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>⚡ Entrar con el usuario de prueba (Demo)</span>
              </button>

              <p className="text-center text-[10px] text-slate-500">
                ana@nidomdwallet.com · Nido1234!
              </p>
            </form>

            <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Conexión cifrada de punto a punto · 100% Privado</span>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
