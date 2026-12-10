'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Heart,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
  Wallet,
  X,
} from 'lucide-react';

interface OnboardingCardsProps {
  isOpen: boolean;
  userName?: string;
  onComplete: () => void;
  onSkip: () => void;
  onClose: () => void;
}

const onboardingCards = [
  {
    icon: Wallet,
    accent: 'from-purple-500/25 to-indigo-500/10 border-purple-400/30 text-purple-200',
    eyebrow: 'Bienvenida',
    title: 'Todo tu dinero en un solo lugar',
    description:
      'Gastos de pareja, personales y de tus mascotas, sin planillas ni cuentas cruzadas.',
  },
  {
    icon: Heart,
    accent: 'from-pink-500/25 to-rose-500/10 border-pink-400/30 text-pink-200',
    eyebrow: 'En pareja',
    title: 'Gastos compartidos claros',
    description:
      'Registra quién pagó cada gasto y la app calcula el balance de la pareja al instante.',
  },
  {
    icon: User,
    accent: 'from-indigo-500/25 to-blue-500/10 border-indigo-400/30 text-indigo-200',
    eyebrow: 'Personal',
    title: 'Tu espacio personal',
    description:
      'Controla tus ingresos y gastos propios sin mezclar la plata en común.',
  },
  {
    icon: Sparkles,
    accent: 'from-amber-500/25 to-orange-500/10 border-amber-400/30 text-amber-200',
    eyebrow: 'Mascotas',
    title: 'Suma los gastos de tus mascotas',
    description:
      'Guarda sus gastos y tenlos en cuenta en el balance compartido de forma simple.',
  },
  {
    icon: Smartphone,
    accent: 'from-emerald-500/25 to-teal-500/10 border-emerald-400/30 text-emerald-200',
    eyebrow: 'App instalada',
    title: 'Lista para usar en tu celular',
    description:
      'Abre NidoMDwallet desde tu pantalla de inicio y revisa tus finanzas en segundos.',
  },
];

export const OnboardingCards: React.FC<OnboardingCardsProps> = ({
  isOpen,
  userName,
  onComplete,
  onSkip,
  onClose,
}) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (isOpen) setIndex(0);
  }, [isOpen]);

  const card = onboardingCards[index];
  const isLast = index === onboardingCards.length - 1;
  const Icon = card.icon;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="onboarding-cards"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Guía rápida de bienvenida"
        >
          <div
            className="absolute inset-0 bg-black/80 backdrop-blur-md"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className="relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[24rem] min-w-0 flex-col overflow-hidden rounded-3xl border border-purple-500/30 bg-[#141129] text-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 pb-3 pt-4">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-purple-500/30 bg-purple-600/25 text-purple-200">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <span className="truncate text-[11px] font-bold uppercase tracking-[0.16em] text-purple-200">
                  Guía rápida
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={onSkip}
                  className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
                >
                  Saltar
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar guía"
                  className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 px-5 pt-4">
              {onboardingCards.map((_, dotIndex) => (
                <span
                  key={dotIndex}
                  className={`h-1 rounded-full transition-all ${
                    dotIndex === index
                      ? 'w-6 bg-gradient-to-r from-purple-400 to-indigo-400'
                      : 'w-2.5 bg-white/15'
                  }`}
                />
              ))}
            </div>

            <div className="flex-1 overflow-y-auto overflow-x-hidden px-5 pb-2 pt-4 no-scrollbar">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -18 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="min-w-0"
                >
                  <div
                    className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border bg-gradient-to-br ${card.accent}`}
                  >
                    <Icon className="h-7 w-7" />
                  </div>

                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-purple-300">
                    {index === 0 && userName ? `Hola, ${userName}` : card.eyebrow}
                  </p>

                  <h3 className="mt-1 break-words font-display text-lg font-bold leading-snug text-white">
                    {card.title}
                  </h3>

                  <p className="mt-2 break-words text-[13px] leading-relaxed text-slate-300">
                    {card.description}
                  </p>
                </motion.div>
              </AnimatePresence>

              <div className="mt-5 flex items-center gap-2 rounded-2xl border border-white/5 bg-black/25 px-3.5 py-3 text-[11px] leading-snug text-slate-400">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                <span className="min-w-0 break-words">
                  Tus datos quedan privados y sincronizados solo en tu cuenta.
                </span>
              </div>
            </div>

            <div className="mt-auto border-t border-white/10 px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIndex((current) => Math.max(0, current - 1))}
                  disabled={index === 0}
                  className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-bold text-slate-300 transition-all enabled:hover:bg-white/10 enabled:hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Anterior</span>
                </button>

                {isLast ? (
                  <button
                    type="button"
                    onClick={onComplete}
                    className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-3 py-2.5 text-xs font-bold text-white shadow-lg shadow-purple-600/30 transition-all hover:from-purple-500 hover:to-indigo-500"
                  >
                    <span className="truncate">Comenzar</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setIndex((current) =>
                        Math.min(onboardingCards.length - 1, current + 1)
                      )
                    }
                    className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-3 py-2.5 text-xs font-bold text-white shadow-lg shadow-purple-600/30 transition-all hover:from-purple-500 hover:to-indigo-500"
                  >
                    <span className="truncate">Siguiente</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                )}
              </div>

              <p className="mt-2 text-center text-[10px] text-slate-500">
                Tarjeta {index + 1} de {onboardingCards.length}
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
