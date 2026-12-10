import React from 'react';
import {
  ArrowRight,
  Calendar,
  Heart,
  Split,
  Stethoscope,
} from 'lucide-react';

interface PetsLandingSectionProps {
  onStartFree: () => void;
}

const petCards = [
  {
    icon: Stethoscope,
    accent: 'bg-pink-500/10 border-pink-500/20 text-pink-400',
    title: 'Cuidados y veterinaria',
    description:
      'Alimento, controles, vacunas y remedios en un mismo lugar para no olvidar nada.',
  },
  {
    icon: Split,
    accent: 'bg-purple-500/10 border-purple-500/20 text-purple-400',
    title: 'División justa',
    description:
      'Reparte los gastos 50/50, de forma proporcional o cubiertos por un solo integrante.',
  },
  {
    icon: Calendar,
    accent: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
    title: 'Control mensual',
    description:
      'Mira cuánto destinas al mes a tus mascotas sin mezclarlo con otros gastos.',
  },
];

export const PetsLandingSection: React.FC<PetsLandingSectionProps> = ({
  onStartFree,
}) => {
  return (
    <section
      id="mascotas"
      className="relative scroll-mt-20 overflow-hidden border-t border-purple-500/15 bg-[#0b0919] py-20 md:py-28"
    >
      <div className="pointer-events-none absolute top-0 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-pink-600/10 blur-[110px]" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto mb-14 max-w-3xl text-center md:mb-16">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-pink-500/20 bg-pink-950/40 px-3.5 py-1 text-xs font-semibold text-pink-300">
            <Heart className="h-3.5 w-3.5" />
            <span>Gestión de mascotas</span>
          </div>

          <h2 className="mb-5 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Organiza alimento, veterinaria y{' '}
            <span className="bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">
              cuidados en pareja
            </span>
          </h2>

          <p className="text-base leading-relaxed text-slate-300 sm:text-lg">
            Lleva los gastos de tus mascotas junto a los de tu pareja, con el
            mismo orden y claridad que el resto de tus finanzas.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-3">
          {petCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.title}
                className="flex min-w-0 flex-col rounded-3xl border border-purple-500/20 bg-[#141129] p-6 shadow-xl shadow-black/10 transition-colors hover:border-pink-500/30"
              >
                <div
                  className={`mb-4 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${card.accent}`}
                >
                  <Icon className="h-6 w-6" />
                </div>

                <h3 className="mb-2 font-display text-lg font-bold text-white">
                  {card.title}
                </h3>

                <p className="break-words text-sm leading-relaxed text-slate-300">
                  {card.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={onStartFree}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-pink-600/25 transition-all hover:from-pink-500 hover:to-purple-500 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          >
            <span>Crear cuenta gratis</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
};
