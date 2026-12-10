import React, { useState } from 'react';
import { TrendingUp, ShieldCheck, X, Calculator, Check, RotateCcw } from 'lucide-react';
import { CurrencyCode, CoupleSettings } from '../types';

interface IncomeSplitCalculatorProps {
  coupleSettings: CoupleSettings;
  currency: CurrencyCode;
  currencyMultiplier: number;
  isProportionalActive: boolean;
  partner1Income: number;
  partner2Income: number;
  onApplyProportional: (partner1Income: number, partner2Income: number) => void;
  onResetToEqual: () => void;
}

export const IncomeSplitCalculator: React.FC<IncomeSplitCalculatorProps> = ({
  coupleSettings,
  currency,
  currencyMultiplier,
  isProportionalActive,
  partner1Income,
  partner2Income,
  onApplyProportional,
  onResetToEqual,
}) => {
  const rate = currencyMultiplier > 0 ? currencyMultiplier : 1;
  const toBase = (displayAmount: number) => Number((displayAmount / rate).toFixed(4));

  const formatDisplayAmount = (displayAmount: number) => {
    if (!Number.isFinite(displayAmount) || displayAmount === 0) return '';
    if (currency === 'ARS') {
      return new Intl.NumberFormat('es-AR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(displayAmount);
    }
    return String(Number(displayAmount.toFixed(2)));
  };

  const formatInputAmount = (baseAmount: number) => formatDisplayAmount(baseAmount * rate);

  const parseInputAmount = (value: string) => {
    const cleaned = value.replace(/\s/g, '');
    if (!cleaned) return 0;

    const normalized = currency === 'ARS'
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(/,/g, '');
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [draftPartner1Income, setDraftPartner1Income] = useState<string>(() => formatInputAmount(partner1Income));
  const [draftPartner2Income, setDraftPartner2Income] = useState<string>(() => formatInputAmount(partner2Income));

  const draftPartner1IncomeValue = parseInputAmount(draftPartner1Income);
  const draftPartner2IncomeValue = parseInputAmount(draftPartner2Income);

  const totalIncome = (partner1Income || 0) + (partner2Income || 0);
  const partner1IncomeShare = isProportionalActive && totalIncome > 0 ? partner1Income / totalIncome : 0.5;
  const partner2IncomeShare = isProportionalActive && totalIncome > 0 ? partner2Income / totalIncome : 0.5;

  const draftTotal = draftPartner1IncomeValue + draftPartner2IncomeValue;
  const draftPartner1Share = draftTotal > 0 ? draftPartner1IncomeValue / draftTotal : 0.5;
  const draftPartner2Share = draftTotal > 0 ? draftPartner2IncomeValue / draftTotal : 0.5;

  const openModal = () => {
    setDraftPartner1Income(formatInputAmount(partner1Income));
    setDraftPartner2Income(formatInputAmount(partner2Income));
    setIsModalOpen(true);
  };

  const handleApply = () => {
    if (draftTotal <= 0) return;
    onApplyProportional(toBase(draftPartner1IncomeValue), toBase(draftPartner2IncomeValue));
    setIsModalOpen(false);
  };

  return (
    <div className="bg-[#14102c] border border-purple-500/25 rounded-3xl p-6 sm:p-7 shadow-2xl">
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-9 h-9 rounded-xl bg-purple-600/30 border border-purple-500/30 flex items-center justify-center text-purple-300">
          <TrendingUp className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-base font-bold font-display text-white">
            Calculadora de Aporte Justo por Ingresos
          </h3>
          <p className="text-xs text-slate-400">
            Divide los gastos según lo que gana cada uno
          </p>
        </div>
      </div>

      {isProportionalActive ? (
        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/30">
            <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5 mb-3">
              <ShieldCheck className="w-4 h-4" />
              División proporcional activa
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                <p className="text-[11px] text-slate-400 truncate">{coupleSettings.partner1.name}</p>
                <p className="text-lg font-extrabold text-pink-300 tabular-nums">
                  {(partner1IncomeShare * 100).toFixed(1)}%
                </p>
              </div>
              <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                <p className="text-[11px] text-slate-400 truncate">{coupleSettings.partner2.name}</p>
                <p className="text-lg font-extrabold text-blue-300 tabular-nums">
                  {(partner2IncomeShare * 100).toFixed(1)}%
                </p>
              </div>
            </div>

            <p className="text-[11px] text-emerald-200/80 mt-3">
              Los gastos compartidos se dividen automáticamente según estos porcentajes.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={openModal}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold text-purple-200 bg-purple-950/60 hover:bg-purple-900/60 border border-purple-500/30 transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Recalcular
            </button>
            <button
              onClick={onResetToEqual}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold text-slate-300 bg-white/5 hover:bg-white/10 border border-white/10 transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              Volver a 50 / 50
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-black/40 border border-white/5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-white">División equitativa activa</p>
              <p className="text-[11px] text-slate-400">Cada uno aporta el 50% de los gastos compartidos.</p>
            </div>
            <span className="text-xs font-bold text-purple-300 bg-purple-500/10 border border-purple-500/20 rounded-lg px-2 py-1 whitespace-nowrap">
              50 / 50
            </span>
          </div>

          <button
            onClick={openModal}
            className="w-full py-3 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-lg shadow-purple-600/25 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <Calculator className="w-4 h-4" />
            Calcular Aporte Proporcional
          </button>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
            onClick={() => setIsModalOpen(false)}
          />

          <div className="relative w-full max-w-lg mx-auto max-h-[90dvh] overflow-y-auto box-border rounded-3xl bg-[#15122e] border border-purple-500/30 p-6 sm:p-7 shadow-2xl z-10 text-white no-scrollbar">
            <div className="absolute top-0 right-0 w-56 h-56 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Cerrar calculadora"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5 pr-10">
              <div className="w-10 h-10 shrink-0 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-500/30 flex items-center justify-center">
                <Calculator className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold font-display text-white">Calcular Aporte Proporcional</h3>
                <p className="text-xs text-slate-400">Ingresen los sueldos de cada uno</p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-black/40 border border-white/5">
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Ingreso de {coupleSettings.partner1.name} ({currency})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={draftPartner1Income}
                  onChange={(e) => setDraftPartner1Income(e.target.value)}
                  onBlur={() => setDraftPartner1Income(formatDisplayAmount(parseInputAmount(draftPartner1Income)))}
                  placeholder="0"
                  className="w-full text-sm font-bold px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none focus:border-purple-400 tabular-nums"
                />
                <p className="text-[11px] text-pink-300 mt-2 font-medium">
                  Aporte sugerido: <strong>{(draftPartner1Share * 100).toFixed(1)}%</strong>
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-black/40 border border-white/5">
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                  Ingreso de {coupleSettings.partner2.name} ({currency})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={draftPartner2Income}
                  onChange={(e) => setDraftPartner2Income(e.target.value)}
                  onBlur={() => setDraftPartner2Income(formatDisplayAmount(parseInputAmount(draftPartner2Income)))}
                  placeholder="0"
                  className="w-full text-sm font-bold px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none focus:border-purple-400 tabular-nums"
                />
                <p className="text-[11px] text-blue-300 mt-2 font-medium">
                  Aporte sugerido: <strong>{(draftPartner2Share * 100).toFixed(1)}%</strong>
                </p>
              </div>

              {draftTotal <= 0 && (
                <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                  Ingresá al menos un ingreso mayor a 0 para calcular la proporción.
                </p>
              )}

              <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/20 text-[11px] text-slate-300 text-center">
                Resultado: <strong className="text-pink-300">{(draftPartner1Share * 100).toFixed(1)}%</strong> /{' '}
                <strong className="text-blue-300">{(draftPartner2Share * 100).toFixed(1)}%</strong>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 pt-5 sm:flex-row sm:items-center sm:gap-3">
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold transition-colors cursor-pointer sm:w-auto"
              >
                Cancelar
              </button>
              <button
                onClick={handleApply}
                disabled={draftTotal <= 0}
                className="w-full sm:flex-1 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-purple-600/30 transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Check className="w-4 h-4 shrink-0" />
                Aplicar División Proporcional
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
