import React, { useCallback, useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from "framer-motion";
import {
  Wallet,
  Users,
  User,
  Heart,
  Globe,
  Plus,
  CheckCircle2,
  TrendingUp,
  Download,
  LogOut,
  ShoppingBag,
  Utensils,
  Home,
  Zap,
  Coffee,
  Split,
  Trash2,
  Sparkles,
  ArrowRightLeft,
  Calendar,
  X,
  Smartphone,
  Check,
  AlertCircle,
  Wifi,
  WifiOff,
  BarChart3,
  Stethoscope,
  Smile,
  ShieldCheck,
  CreditCard,
  Settings,
  QrCode,
  Bell,
  Copy,
  Banknote,
  Send,
  HelpCircle
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { CurrencyCode, Pet, PetExpenseCategory, CoupleSettings } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { CoupleConfigModal } from './CoupleConfigModal';
import { PetConfigModal } from '../components/PetConfigModal';
import { IncomeSplitCalculator } from './IncomeSplitCalculator';
import { PairingModal } from './PairingModal';
import { OnboardingCards } from './OnboardingCards';
import { isStandaloneDisplay } from '../lib/pwa';
import {
  clearPendingOnboarding,
  hasCompletedOnboarding,
  hasPendingOnboarding,
  markOnboardingCompleted,
} from '../lib/onboarding';

interface DashboardProps {
  onLogout: () => void;
  currentUserId?: string;
  currentUserName?: string;
  partnerName?: string | null;
  coupleName?: string | null;
}

interface AppTransaction {
  id: string;
  title: string;
  amount: number;
  currency: CurrencyCode;
  category: 'supermercado' | 'restaurante' | 'hogar' | 'ocio' | 'transporte' | 'mascota' | 'servicios';
  type: 'pareja' | 'personal' | 'mascota' | 'liquidacion';
  petName?: string;
  paidBy: string;
  splitRatio: '50_50' | '60_40' | 'proporcional' | 'solo';
  payerMode?: 'single' | 'both';
  date: string;
  deletionReason?: string | null;
  deletedAt?: string | null;
  paymentMethod?: 'transfer' | 'cash';
  paymentAlias?: string;
}

interface ApiCoupleTransaction {
  id: number;
  title: string;
  amount: number;
  currency: string;
  category: string;
  type: string;
  petName?: string;
  splitRatio: string;
  payerMode?: string;
  payerUserId: number | null;
  paidBoth: boolean;
  date: string;
  paymentMethod?: string;
  paymentAlias?: string;
}

interface AppNotification {
  id: number;
  amount: number;
  currency: string;
  paymentMethod: 'transfer' | 'cash';
  paymentAlias: string | null;
  message: string | null;
  createdAt: string;
  senderName: string;
}

const validSplitRatios = ['50_50', '60_40', 'proporcional', 'solo'];

const CopyButton: React.FC<{ value: string; label?: string }> = ({
  value,
  label = 'Copiar',
}) => {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch (error) {}
      }}
      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-200 text-[10px] font-bold transition-all cursor-pointer"
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      <span>{copied ? 'Copiado' : label}</span>
    </button>
  );
};

const isSettlementTransaction = (tx: Pick<AppTransaction, 'type' | 'title'>) =>
  tx.type === 'liquidacion' || /^Liquidaci[oó]n de cuentas/i.test(tx.title);

const getPayerRole = (
  tx: Pick<AppTransaction, 'paidBy' | 'type' | 'payerMode'>,
  coupleSettings: CoupleSettings
): 'me' | 'partner' | 'both' => {
  if (tx.type === 'mascota' && (tx.payerMode === 'both' || tx.paidBy === 'Ambos')) {
    return 'both';
  }

  const partner1 = coupleSettings.partner1.name;
  const isPartner1 =
    tx.paidBy === partner1 ||
    tx.paidBy === 'Yo' ||
    tx.paidBy === 'Sofía' ||
    tx.paidBy === 'Sofia' ||
    tx.paidBy === 'Pareja 1';

  return isPartner1 ? 'me' : 'partner';
};

const mapApiTransaction = (
  raw: ApiCoupleTransaction,
  currentUserId: string | undefined,
  coupleSettings: CoupleSettings
): AppTransaction => {
  const isBoth = raw.paidBoth || raw.payerMode === 'both';
  const paidBy = isBoth
    ? 'Ambos'
    : currentUserId && raw.payerUserId !== null && String(raw.payerUserId) === currentUserId
      ? coupleSettings.partner1.name
      : coupleSettings.partner2.name;

  const parsedDate = raw.date ? new Date(raw.date) : null;
  const displayDate =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })
      : 'Justo ahora';

  return {
    id: `db-${raw.id}`,
    title: raw.title,
    amount: Number(raw.amount),
    currency: (raw.currency || 'USD') as CurrencyCode,
    category: (raw.category || 'otros') as AppTransaction['category'],
    type: (raw.type === 'mascota'
      ? 'mascota'
      : raw.type === 'liquidacion'
        ? 'liquidacion'
        : raw.type === 'personal'
          ? 'personal'
          : 'pareja') as AppTransaction['type'],
    petName: raw.petName,
    paidBy,
    splitRatio: (validSplitRatios.includes(raw.splitRatio) ? raw.splitRatio : '50_50') as AppTransaction['splitRatio'],
    payerMode: raw.payerMode === 'both' ? 'both' : raw.payerMode === 'single' ? 'single' : undefined,
    date: displayDate,
    paymentMethod:
      raw.paymentMethod === 'cash'
        ? 'cash'
        : raw.paymentMethod === 'transfer'
          ? 'transfer'
          : undefined,
    paymentAlias: raw.paymentAlias,
  };
};

const wholeNumberFormatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 0,
});

const arsAmountFormatter = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const compactAmountFormatter = new Intl.NumberFormat('es-AR', {
  notation: 'compact',
  compactDisplay: 'long',
  maximumFractionDigits: 1,
});

export const Dashboard: React.FC<DashboardProps> = ({
  onLogout,
  currentUserId,
  currentUserName,
  partnerName,
  coupleName,
}) => {
  const router = useRouter();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSInstallGuide, setShowIOSInstallGuide] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // The welcome cards only appear automatically after a successful login that
  // happened inside the installed PWA (standalone), and only if this user has
  // not completed them yet on this device.
  useEffect(() => {
    if (!isMounted || !currentUserId) return;
    if (!hasPendingOnboarding()) return;

    const shouldShow =
      isStandaloneDisplay() && !hasCompletedOnboarding(currentUserId);

    clearPendingOnboarding();

    if (shouldShow) setShowOnboarding(true);
  }, [isMounted, currentUserId]);

  const finishOnboarding = useCallback(() => {
    markOnboardingCompleted(currentUserId);
    setShowOnboarding(false);
  }, [currentUserId]);

  // Active Main Tab
  const [activeTab, setActiveTab] = useState<'pareja' | 'personal' | 'mascotas' | 'analiticas' | 'viajes'>('pareja');
  
  // Active Currency (Predeterminado en ARS para tu región)
  const [currency, setCurrency] = useState<CurrencyCode>('ARS');
  
  // Estados para la calculadora de ingresos y división proporcional
  const [partner1Income, setPartner1Income] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('mis_gastos_income_split');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.partner1Income === 'number') return parsed.partner1Income;
      }
    } catch (e) {}
    return 0;
  });
  const [partner2Income, setPartner2Income] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('mis_gastos_income_split');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.partner2Income === 'number') return parsed.partner2Income;
      }
    } catch (e) {}
    return 0;
  });
  const [personalIncomeDraft, setPersonalIncomeDraft] = useState('');
  
  // Couple Settings State with LocalStorage persistence
  const [coupleSettings, setCoupleSettings] = useState<CoupleSettings>(() => {
    let saved: Partial<CoupleSettings> | null = null;
    try {
      const raw = localStorage.getItem('mis_gastos_couple_settings');
      if (raw) saved = JSON.parse(raw) as Partial<CoupleSettings>;
    } catch (e) {
      // fallback
    }

    const isPlaceholderName = (value?: string) =>
      !!value && /sof[ií]a|mateo/i.test(value);
    const savedPartner1Name = saved?.partner1?.name?.trim();
    const savedPartner2Name = saved?.partner2?.name?.trim();
    const partner1Name =
      currentUserName?.trim() ||
      (!isPlaceholderName(savedPartner1Name) ? savedPartner1Name : '') ||
      'Tu nombre';
    const partner2Name =
      partnerName?.trim() ||
      (!isPlaceholderName(savedPartner2Name) ? savedPartner2Name : '') ||
      'Tu pareja';
    const savedPairName = saved?.pairName?.trim();
    const hasPlaceholderPairName = isPlaceholderName(savedPairName);

    return {
      partner1: {
        name: partner1Name,
        avatarEmoji: saved?.partner1?.avatarEmoji ?? '👩‍🦰',
        avatarType: saved?.partner1?.avatarType ?? 'initial',
        colorTheme: saved?.partner1?.colorTheme ?? 'from-pink-500 to-purple-600',
      },
      partner2: {
        name: partner2Name,
        avatarEmoji: saved?.partner2?.avatarEmoji ?? '👨‍🦱',
        avatarType: saved?.partner2?.avatarType ?? 'initial',
        colorTheme: saved?.partner2?.colorTheme ?? 'from-blue-500 to-indigo-600',
      },
      pairName:
        coupleName?.trim() ||
        (savedPairName && !hasPlaceholderPairName
          ? savedPairName
          : `${partner1Name} & ${partner2Name}`),
    };
  });
  const [showCoupleModal, setShowCoupleModal] = useState(false);
  const [showPairingModal, setShowPairingModal] = useState(false);
  const [isCouplePaired, setIsCouplePaired] = useState(false);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const pairCode = params.get('pair');
      if (pairCode) {
        localStorage.setItem('mis_gastos_pending_pair', pairCode.toUpperCase());
        setShowPairingModal(true);

        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('pair');
        window.history.replaceState({}, '', cleanUrl.toString());
      }
    } catch (e) {}
  }, []);

  const handleSaveCoupleSettings = (updated: CoupleSettings) => {
    const oldP1 = coupleSettings.partner1.name;
    const oldP2 = coupleSettings.partner2.name;
    setCoupleSettings(updated);
    setNewPaidBy(updated.partner1.name);
    setTransactions(prev => prev.map(t => {
      if (t.paidBy === oldP1 || t.paidBy === 'Sofía' || t.paidBy === 'Pareja 1') {
        return { ...t, paidBy: updated.partner1.name };
      }
      if (t.paidBy === oldP2 || t.paidBy === 'Mateo' || t.paidBy === 'Pareja 2') {
        return { ...t, paidBy: updated.partner2.name };
      }
      return t;
    }));
    try {
      localStorage.setItem('mis_gastos_couple_settings', JSON.stringify(updated));
    } catch (e) {}
  };

  // Pair Split Setting
  const [pairSplitRatio, setPairSplitRatio] = useState<'50_50' | 'proporcional'>(() => {
    try {
      const saved = localStorage.getItem('mis_gastos_income_split');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed?.pairSplitRatio === 'proporcional' ? 'proporcional' : '50_50';
      }
    } catch (e) {}
    return '50_50';
  });
  const [dbSplitRatio1, setDbSplitRatio1] = useState<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        'mis_gastos_income_split',
        JSON.stringify({ partner1Income, partner2Income, pairSplitRatio })
      );
    } catch (e) {}
  }, [partner1Income, partner2Income, pairSplitRatio]);

  // Transactions State (loaded from Neon)
  const [transactions, setTransactions] = useState<AppTransaction[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [myAlias, setMyAlias] = useState('');
  const [partnerAlias, setPartnerAlias] = useState('');

  const refreshFromDb = useCallback(async () => {
    if (!currentUserId) return;

    try {
      const notificationsPromise = fetch('/api/notifications').catch(() => null);
      const [coupleRes, expensesRes, notificationsRes] = await Promise.all([
        fetch('/api/couple'),
        fetch('/api/expenses'),
        notificationsPromise,
      ]);

      if (coupleRes.ok) {
        const couple = await coupleRes.json();
        setIsCouplePaired(!!couple.paired);
        if (couple.splitMode === 'proportional') {
          setPairSplitRatio('proporcional');
        } else if (couple.coupleId) {
          setPairSplitRatio('50_50');
        }

        const mySplitRatio =
          typeof couple.myRatio === 'number'
            ? couple.myRatio
            : couple.user1Ratio;

        if (
          typeof mySplitRatio === 'number' &&
          Number.isFinite(mySplitRatio) &&
          mySplitRatio >= 0 &&
          mySplitRatio <= 100
        ) {
          setDbSplitRatio1(mySplitRatio);
        }

        const remotePartnerName =
          typeof couple.partner?.name === 'string'
            ? couple.partner.name.trim()
            : '';
        const remoteCoupleName =
          typeof couple.coupleName === 'string' ? couple.coupleName.trim() : '';

        if (remotePartnerName || remoteCoupleName) {
          setCoupleSettings((prev) => {
            const nextPartnerName = remotePartnerName || prev.partner2.name;
            const defaultPairName = `${prev.partner1.name} & ${prev.partner2.name}`;
            const nextPairName =
              remoteCoupleName &&
              (!prev.pairName || prev.pairName === defaultPairName)
                ? remoteCoupleName
                : prev.pairName;

            if (
              nextPartnerName === prev.partner2.name &&
              nextPairName === prev.pairName
            ) {
              return prev;
            }

            return {
              ...prev,
              partner2: { ...prev.partner2, name: nextPartnerName },
              pairName: nextPairName,
            };
          });
        }

        if (!couple.paired) {
          try {
            localStorage.removeItem('mis_gastos_pairing');
          } catch (e) {}
        }

        setMyAlias(
          typeof couple.myAlias === 'string' ? couple.myAlias : ''
        );
        setPartnerAlias(
          typeof couple.partnerAlias === 'string' ? couple.partnerAlias : ''
        );
      }

      if (expensesRes.ok) {
        const data = await expensesRes.json();
        const remote: AppTransaction[] = Array.isArray(data?.expenses)
          ? data.expenses.map((tx: ApiCoupleTransaction) =>
              mapApiTransaction(tx, currentUserId, coupleSettings)
            )
          : [];
        setTransactions(remote);
      }

      if (notificationsRes?.ok) {
        const data = await notificationsRes.json();
        setNotifications(
          Array.isArray(data?.notifications) ? data.notifications : []
        );
      }
    } catch (e) {}
  }, [
    currentUserId,
    coupleSettings.partner1.name,
    coupleSettings.partner2.name,
  ]);

  useEffect(() => {
    if (!currentUserId) return;

    refreshFromDb();
    const interval = setInterval(refreshFromDb, 15000);

    return () => clearInterval(interval);
  }, [currentUserId, refreshFromDb]);

  // Mascotas State with localStorage persistence
  const [pets, setPets] = useState<Pet[]>(() => {
    try {
      const saved = localStorage.getItem('mis_gastos_pets');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return [];
  });
  const [activePetId, setActivePetId] = useState<string>(() => pets[0]?.id || '');
  const [showPetModal, setShowPetModal] = useState(false);
  const [selectedPetForConfig, setSelectedPetForConfig] = useState<string | undefined>(undefined);

  useEffect(() => {
    const known = new Set(pets.map((pet) => pet.name.toLowerCase()));
    const derived: Pet[] = [];

    for (const tx of transactions) {
      if (tx.type !== 'mascota' || !tx.petName) continue;

      const name =
        tx.petName.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim() ||
        tx.petName;
      if (known.has(name.toLowerCase())) continue;

      known.add(name.toLowerCase());
      const emoji = tx.petName.match(/\p{Extended_Pictographic}/u)?.[0];
      derived.push({
        id: `pet-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name,
        species: 'otro',
        colorTheme: 'from-amber-500 to-orange-600',
        avatarEmoji: emoji || '🐾',
        monthlyBudget: 0,
        spentThisMonth: 0,
      });
    }

    if (derived.length > 0) {
      setPets((prev) => [...prev, ...derived]);
    }
  }, [transactions, pets]);

  useEffect(() => {
    if (!pets.some((pet) => pet.id === activePetId)) {
      setActivePetId(pets[0]?.id || '');
    }
  }, [pets, activePetId]);

  const handleSavePet = (petToSave: Pet) => {
    const exists = pets.some(p => p.id === petToSave.id);
    let updatedPets: Pet[];
    if (exists) {
      const oldPet = pets.find(p => p.id === petToSave.id);
      updatedPets = pets.map(p => (p.id === petToSave.id ? petToSave : p));
      if (oldPet && (oldPet.name !== petToSave.name || oldPet.avatarEmoji !== petToSave.avatarEmoji)) {
        setTransactions(prev => prev.map(t => {
          if (t.type === 'mascota' && t.petName && (t.petName.includes(oldPet.name) || t.petName.includes(oldPet.id))) {
            return { ...t, petName: `${petToSave.name} ${petToSave.avatarEmoji}` };
          }
          return t;
        }));
      }
    } else {
      updatedPets = [...pets, petToSave];
      setActivePetId(petToSave.id);
    }
    setPets(updatedPets);
    try {
      localStorage.setItem('mis_gastos_pets', JSON.stringify(updatedPets));
    } catch (e) {}
  };

  const handleDeletePet = (petId: string) => {
    const updatedPets = pets.filter(p => p.id !== petId);
    setPets(updatedPets);
    if (activePetId === petId) {
      setActivePetId(updatedPets[0]?.id || '');
    }
    try {
      localStorage.setItem('mis_gastos_pets', JSON.stringify(updatedPets));
    } catch (e) {}
  };

  // Modals & Action States
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [isSettling, setIsSettling] = useState(false);
  const [settleError, setSettleError] = useState('');
  const [settleMethod, setSettleMethod] = useState<'transfer' | 'cash'>('transfer');
  const [settleNotice, setSettleNotice] = useState('');
  const [noticeSent, setNoticeSent] = useState(false);
  const [aliasDraft, setAliasDraft] = useState('');
  const [isSavingAlias, setIsSavingAlias] = useState(false);
  const [aliasStatus, setAliasStatus] = useState('');
  const [settledSuccessToast, setSettledSuccessToast] = useState(false);
  const [isSimulatedOffline, setIsSimulatedOffline] = useState(false);
  const [transactionToDelete, setTransactionToDelete] = useState<AppTransaction | null>(null);
  const [deletionReason, setDeletionReason] = useState('');
  const [deletionError, setDeletionError] = useState('');

  // New Transaction Form State
  const [newTitle, setNewTitle] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newType, setNewType] = useState<'pareja' | 'personal' | 'mascota'>('pareja');
  const [newCategory, setNewCategory] = useState<AppTransaction['category']>('supermercado');
  const [newPaidBy, setNewPaidBy] = useState<string>(coupleSettings.partner1.name);
  const [newPetSelected, setNewPetSelected] = useState<string>(() => 
    pets[0] ? `${pets[0].name} ${pets[0].avatarEmoji}` : 'Mascota 🐾'
  );
  const [newPetPayerMode, setNewPetPayerMode] = useState<'single' | 'both'>('single');
  const [addError, setAddError] = useState('');

  useEffect(() => {
    if (showAddModal) setAddError('');
  }, [showAddModal]);

  useEffect(() => {
    const options = pets.map((pet) => `${pet.name} ${pet.avatarEmoji}`);
    if (options.length === 0) {
      if (newPetSelected !== 'Mascota 🐾') setNewPetSelected('Mascota 🐾');
      return;
    }
    if (!options.includes(newPetSelected)) {
      setNewPetSelected(options[0]);
    }
  }, [pets, newPetSelected]);

  // Currency Multipliers
  const currencySymbols: Record<CurrencyCode, string> = {
    USD: '$',
    EUR: '€',
    MXN: '$MXN ',
    COP: '$COP ',
    ARS: '$ARS ',
    CLP: '$CLP ',
    PEN: 'S/. '
  };

  const currencyMultipliers: Record<CurrencyCode, number> = {
    USD: 1,
    EUR: 0.92,
    MXN: 20.45,
    COP: 4180,
    ARS: 1040,
    CLP: 970,
    PEN: 3.75
  };

  const formatAmount = (usdVal: number) => {
    const val = usdVal * currencyMultipliers[currency];
    if (currency === 'ARS') {
      return `${currencySymbols[currency]}${arsAmountFormatter.format(val)}`;
    }
    if (currency === 'COP' || currency === 'CLP') {
      return `${currencySymbols[currency]}${wholeNumberFormatter.format(Math.round(val))}`;
    }
    return `${currencySymbols[currency]}${val.toFixed(2)}`;
  };

  const formatCompactAmount = (usdVal: number) => {
    const val = usdVal * currencyMultipliers[currency];
    return `${currencySymbols[currency]}${compactAmountFormatter.format(val)}`;
  };

  const parseLocalizedAmount = (value: string) => {
    const cleaned = value.replace(/\s/g, '');
    if (!cleaned) return NaN;

    const normalized = currency === 'ARS'
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned.replace(/,/g, '');
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : NaN;
  };

  const formatAmountInput = (value: number) => {
    if (!Number.isFinite(value) || value === 0) return '';
    if (currency === 'ARS') return arsAmountFormatter.format(value);
    return String(Number(value.toFixed(2)));
  };

  useEffect(() => {
    const displayValue = partner1Income * currencyMultipliers[currency];
    setPersonalIncomeDraft(formatAmountInput(displayValue));
  }, [partner1Income, currency]);

  const handleSavePersonalIncome = (e?: React.FormEvent) => {
    e?.preventDefault();
    const value = parseLocalizedAmount(personalIncomeDraft);
    if (Number.isNaN(value) || value < 0) return;

    const rate = currencyMultipliers[currency] || 1;
    setPartner1Income(Number((value / rate).toFixed(4)));
  };

  // Delete transaction flow: shared movements require a reason, personal/pets only need confirmation
  const requiresDeletionReason = !!transactionToDelete &&
    transactionToDelete.type === 'pareja' &&
    !isSettlementTransaction(transactionToDelete);

  const requestDeleteTransaction = (tx: AppTransaction) => {
    setTransactionToDelete(tx);
    setDeletionReason('');
    setDeletionError('');
  };

  const closeDeleteModal = () => {
    setTransactionToDelete(null);
    setDeletionReason('');
    setDeletionError('');
  };

  const handleConfirmDeleteTransaction = async () => {
    if (!transactionToDelete) return;

    const reason = deletionReason.trim();
    if (requiresDeletionReason && !reason) {
      setDeletionError('Debes escribir el motivo de la eliminación.');
      return;
    }

    if (transactionToDelete.id.startsWith('db-')) {
      const numericId = transactionToDelete.id.replace('db-', '');
      try {
        const response = await fetch(`/api/expenses/${numericId}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reason: requiresDeletionReason ? reason : null,
          }),
        });

        if (!response.ok) {
          const data = await response.json().catch(() => null);
          setDeletionError(
            data?.error || 'No se pudo eliminar el gasto en el servidor.'
          );
          return;
        }
      } catch (error) {
        setDeletionError('No se pudo conectar con el servidor.');
        return;
      }
    }

    setTransactions(prev => prev.filter(t => t.id !== transactionToDelete.id));
    closeDeleteModal();
  };

  // Calculations: Pair balance
  const sharedTransactions = transactions.filter(
    (t) => (t.type === 'pareja' || t.type === 'mascota') && !isSettlementTransaction(t)
  );

  const totalDeclaredIncome = (partner1Income || 0) + (partner2Income || 0);
  const proportionalShare1 =
    dbSplitRatio1 !== null && dbSplitRatio1 >= 0 && dbSplitRatio1 <= 100
      ? dbSplitRatio1 / 100
      : totalDeclaredIncome > 0
        ? partner1Income / totalDeclaredIncome
        : 0.5;
  const proportionalShare2 = 1 - proportionalShare1;

  const isPartner1Payer = (paidBy: string) =>
    paidBy === coupleSettings.partner1.name ||
    paidBy === 'Sofía' ||
    paidBy === 'Sofia' ||
    paidBy === 'Pareja 1' ||
    paidBy === 'Yo';

  const getPartner1ShareForTx = (tx: AppTransaction) => {
    if (tx.splitRatio === '60_40') return 0.6;
    if (pairSplitRatio === 'proporcional') return proportionalShare1;
    return 0.5;
  };

  const sharedTotal = sharedTransactions.reduce((acc, t) => acc + t.amount, 0);

  const sharedBreakdown = sharedTransactions.map((tx) => {
    const isPet = tx.type === 'mascota';
    const payerMode: 'single' | 'both' = isPet ? (tx.payerMode ?? 'both') : 'single';
    const myRatio = getPartner1ShareForTx(tx);
    const partnerRatio = 1 - myRatio;
    const share1 = tx.amount * myRatio;
    const share2 = tx.amount * partnerRatio;

    const bothPaid = isPet && payerMode === 'both';
    const partner1Paid = bothPaid
      ? share1
      : isPartner1Payer(tx.paidBy)
        ? tx.amount
        : 0;
    const partner2Paid = bothPaid ? share2 : tx.amount - partner1Paid;
    const myPart = share1;
    const partnerPart = share2;

    return {
      tx,
      isPet,
      payerMode,
      myRatio,
      partnerRatio,
      myPart,
      partnerPart,
      partner1Paid,
      partner2Paid,
      paidByMe: isPartner1Payer(tx.paidBy),
    };
  });

  const partner1PaidTotal = sharedBreakdown.reduce((acc, item) => acc + item.partner1Paid, 0);
  const partner2PaidTotal = sharedBreakdown.reduce((acc, item) => acc + item.partner2Paid, 0);

  const settlementTransactions = transactions.filter(isSettlementTransaction);
  const netSettledFromPartner2 = settlementTransactions.reduce((acc, tx) => {
    return acc + (isPartner1Payer(tx.paidBy) ? -tx.amount : tx.amount);
  }, 0);

  const sharedBreakdownById = new Map(sharedBreakdown.map((item) => [item.tx.id, item]));
  const mySharedTotal = sharedBreakdown.reduce((acc, item) => acc + item.myPart, 0);
  const partnerSharedTotal = sharedBreakdown.reduce((acc, item) => acc + item.partnerPart, 0);
  const partner2OwesPartner1 =
    partner1PaidTotal - mySharedTotal - netSettledFromPartner2;
  const iOwePartner = partner2OwesPartner1 < 0;
  const settlementReceiverName = iOwePartner
    ? coupleSettings.partner2.name
    : coupleSettings.partner1.name;
  const settlementReceiverAlias = iOwePartner
    ? partnerAlias
    : aliasDraft.trim() || myAlias;
  const myOverallSharedShare = sharedTotal > 0 ? mySharedTotal / sharedTotal : 0.5;
  const partnerOverallSharedShare = 1 - myOverallSharedShare;

  // Personal wallet: income minus all expenses that correspond to you
  const personalTransactions = transactions.filter(t => t.type === 'personal');
  const personalOnlyTotal = personalTransactions.reduce((acc, t) => acc + t.amount, 0);
  const myCoupleSharedTotal = sharedBreakdown.reduce(
    (acc, item) => acc + (item.isPet ? 0 : item.myPart),
    0
  );
  const myPetSharedTotal = sharedBreakdown.reduce(
    (acc, item) => acc + (item.isPet ? item.myPart : 0),
    0
  );
  const personalTotal = personalOnlyTotal + mySharedTotal;
  const personalIncome = partner1Income;
  const personalAvailable = personalIncome - personalTotal;
  const personalUsedPercent = personalIncome > 0
    ? Math.round((personalTotal / personalIncome) * 100)
    : 0;
  const personalPercent = Math.min(100, personalUsedPercent);

  const now = isMounted ? new Date() : null;
  const daysRemaining = now
    ? Math.max(1, new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1)
    : 30;
  const personalDailyAvailable = Math.max(0, personalAvailable) / daysRemaining;

  const personalActivity = transactions
    .filter(t => {
      if (t.type === 'personal' || isSettlementTransaction(t)) return true;
      const item = sharedBreakdownById.get(t.id);
      return !!item && item.myPart > 0;
    })
    .map((tx) => {
      if (tx.type === 'personal') {
        return { kind: 'personal' as const, tx };
      }
      if (isSettlementTransaction(tx)) {
        return { kind: 'settlement' as const, tx };
      }
      return { kind: 'shared' as const, item: sharedBreakdownById.get(tx.id)! };
    });

  const persistSplitConfig = async (
    mode: '50_50' | 'proporcional',
    income1 = partner1Income,
    income2 = partner2Income
  ) => {
    if (!currentUserId) return;

    const total = (income1 || 0) + (income2 || 0);
    const user1Ratio =
      mode === 'proporcional' && total > 0
        ? Math.round(((income1 || 0) / total) * 100)
        : 50;

    try {
      await fetch('/api/couple', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'split',
          splitMode: mode === 'proporcional' ? 'proportional' : '50_50',
          user1Ratio,
          user2Ratio: 100 - user1Ratio,
        }),
      });
    } catch (error) {}
  };

  // Handler: Add Expense
  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const enteredAmount = parseFloat(newAmount);
    if (isNaN(enteredAmount) || enteredAmount <= 0) {
      setAddError('Ingresá un monto válido.');
      return;
    }

    if (!currentUserId) {
      setAddError('Tu sesión expiró. Volvé a iniciar sesión.');
      return;
    }

    setAddError('');

    const rate = currencyMultipliers[currency] || 1;
    const amt = Number((enteredAmount / rate).toFixed(6));
    const title = newTitle.trim() || 'Gasto anotado';
    const petName =
      newType === 'mascota' ? newPetSelected || 'Mascota 🐾' : undefined;
    const splitRatio = newType === 'personal' ? 'solo' : pairSplitRatio;

    try {
      const response = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          amount: amt,
          currency,
          category: newType === 'mascota' ? 'mascota' : newCategory,
          type: newType,
          petName,
          splitRatio,
          payerMode: newType === 'mascota' ? newPetPayerMode : undefined,
          payerRole:
            newType === 'personal'
              ? 'me'
              : getPayerRole(
                  {
                    paidBy: newPaidBy,
                    type: newType,
                    payerMode:
                      newType === 'mascota' ? newPetPayerMode : undefined,
                  },
                  coupleSettings
                ),
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setAddError(data?.error || 'No se pudo guardar el gasto.');
        return;
      }
    } catch (error) {
      setAddError('No se pudo conectar con el servidor.');
      return;
    }

    setShowAddModal(false);
    setAddError('');
    setNewTitle('');
    setNewAmount('');
    await refreshFromDb();
  };

  const getReceiverAlias = () => {
    if (settleMethod !== 'transfer') return '';
    return settlementReceiverAlias;
  };

  const sendSettlementNotice = async () => {
    if (Math.abs(partner2OwesPartner1) < 0.01) return;
    const response = await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: Math.abs(partner2OwesPartner1),
        paymentMethod: settleMethod,
        paymentAlias: getReceiverAlias() || undefined,
      }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(data?.error || 'No se pudo enviar el aviso.');
    }
  };

  const handleNotifyPartner = async () => {
    if (noticeSent || isSettling) return;

    setSettleError('');
    setSettleNotice('');

    try {
      await sendSettlementNotice();
      setNoticeSent(true);
      setSettleNotice(`Aviso enviado a ${coupleSettings.partner2.name}.`);
    } catch (error) {
      setSettleError(
        error instanceof Error ? error.message : 'No se pudo enviar el aviso.'
      );
    }
  };

  const handleSaveAlias = async () => {
    if (isSavingAlias) return;

    setIsSavingAlias(true);
    setAliasStatus('');

    try {
      const response = await fetch('/api/couple', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'alias', alias: aliasDraft.trim() }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setAliasStatus(data?.error || 'No se pudo guardar el alias.');
        return;
      }

      const nextAlias = typeof data?.alias === 'string' ? data.alias : '';
      setMyAlias(nextAlias);
      setAliasDraft(nextAlias);
      setAliasStatus(
        nextAlias ? 'Alias guardado.' : 'Alias eliminado.'
      );
      await refreshFromDb();
    } catch (error) {
      setAliasStatus('No se pudo conectar con el servidor.');
    } finally {
      setIsSavingAlias(false);
    }
  };

  const handleDismissNotification = async (id: number) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));

    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
    } catch (error) {}
  };

  const handleOpenSettleModal = () => {
    setSettleMethod('transfer');
    setSettleError('');
    setSettleNotice('');
    setNoticeSent(false);
    setAliasDraft(myAlias);
    setAliasStatus('');
    setShowSettleModal(true);
  };

  // Handler: Settle Up
  const handleSettleUp = async () => {
    if (isSettling) return;

    if (Math.abs(partner2OwesPartner1) < 0.01) {
      setShowSettleModal(false);
      return;
    }

    if (!currentUserId) {
      setSettleError('Tu sesión expiró. Volvé a iniciar sesión.');
      return;
    }

    setSettleError('');
    setIsSettling(true);

    const settlementTx: AppTransaction = {
      id: `settle-${Date.now()}`,
      title: `Liquidación de cuentas: Saldo en ceros`,
      amount: Math.abs(partner2OwesPartner1),
      currency: 'USD',
      category: 'servicios',
      type: 'liquidacion',
      paidBy: partner2OwesPartner1 > 0 ? coupleSettings.partner2.name : coupleSettings.partner1.name,
      splitRatio: 'solo',
      date: 'Justo ahora',
      paymentMethod: settleMethod,
      paymentAlias: getReceiverAlias() || undefined,
    };

    try {
      const response = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: settlementTx.title,
          amount: settlementTx.amount,
          currency: settlementTx.currency,
          category: settlementTx.category,
          type: settlementTx.type,
          splitRatio: settlementTx.splitRatio,
          payerRole: getPayerRole(settlementTx, coupleSettings),
          confirmSettlement: true,
          paymentMethod: settlementTx.paymentMethod,
          paymentAlias: settlementTx.paymentAlias,
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setSettleError(data?.error || 'No se pudo registrar la liquidación.');
        setIsSettling(false);
        return;
      }
    } catch (error) {
      setSettleError('No se pudo conectar con el servidor.');
      setIsSettling(false);
      return;
    }

    if (!noticeSent) {
      try {
        await sendSettlementNotice();
      } catch (error) {}
    }

    await refreshFromDb();
    setIsSettling(false);
    setShowSettleModal(false);
    setSettledSuccessToast(true);
    setTimeout(() => {
      setSettledSuccessToast(false);
    }, 4000);
  };

  // Recharts Bar Data for Analytics (derived from Neon expenses)
  const analyticsLabels: Record<string, string> = {
    supermercado: 'Súper',
    restaurante: 'Restaurante',
    mascota: 'Mascotas',
    hogar: 'Hogar',
    ocio: 'Ocio',
    transporte: 'Transporte',
    servicios: 'Servicios',
  };
  const analyticsTotals = new Map<string, number>();
  for (const tx of transactions) {
    if (isSettlementTransaction(tx)) continue;
    analyticsTotals.set(
      tx.category,
      (analyticsTotals.get(tx.category) ?? 0) + tx.amount
    );
  }
  const analyticsData = [...analyticsTotals.entries()].map(([category, total]) => ({
    name: analyticsLabels[category] ?? category,
    Gastado: Number(total.toFixed(2)),
  }));

  const currentPet = pets.find(p => p.id === activePetId) || pets[0];
  const petExpenses = currentPet
    ? transactions.filter(t => t.type === 'mascota' && (t.petName?.includes(currentPet.name)))
    : [];

  const petMonthlyTotals = new Map(
    pets.map((pet) => [
      pet.id,
      transactions
        .filter(t => t.type === 'mascota' && t.petName?.includes(pet.name))
        .reduce((acc, t) => acc + t.amount, 0),
    ])
  );

  const petSpentThisMonth = petExpenses.reduce((acc, t) => acc + t.amount, 0);
  const petPartner1PaidTotal = petExpenses.reduce(
    (acc, t) => acc + (sharedBreakdownById.get(t.id)?.partner1Paid ?? 0),
    0
  );
  const petPartner2PaidTotal = petExpenses.reduce(
    (acc, t) => acc + (sharedBreakdownById.get(t.id)?.partner2Paid ?? 0),
    0
  );

  // Avoid rendering persisted data until the browser has mounted.
  // localStorage, browser locale and other client-only values can differ from SSR.
  if (!isMounted) {
    return (
      <div className="min-h-screen bg-[#090814] text-slate-100 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-2 border-purple-500/30 border-t-purple-400 animate-spin" />
          <p className="text-xs text-slate-400">Cargando tu panel financiero...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#090814] text-slate-100 flex flex-col font-sans select-none pb-20 md:pb-8">
      
      {/* Top Native Bar */}
      <header className="sticky top-0 z-40 bg-[#0f0d24]/90 backdrop-blur-xl border-b border-purple-500/15 pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
          
          {/* Brand & Connection Status */}
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-xl overflow-hidden bg-purple-950/50 border border-purple-400/30 shadow-lg shadow-purple-600/30 flex items-center justify-center">
              <img 
                src="/logo.jpg" 
                alt="NidoMDwallet Logo" 
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-base font-bold font-display text-white tracking-tight">NidoMDwallet</span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] whitespace-nowrap">
                <button
                  onClick={() => setIsSimulatedOffline(!isSimulatedOffline)}
                  className={`flex items-center gap-1 cursor-pointer transition-colors ${
                    isSimulatedOffline ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                  title="Haz clic para probar el modo sin conexión"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isSimulatedOffline ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'}`} />
                  <span className="hidden sm:inline">{isSimulatedOffline ? 'Modo Offline (Simulado)' : 'En Línea · Sincronizado'}</span>
                  <span className="sm:hidden">{isSimulatedOffline ? 'Offline' : 'En línea'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              onClick={() => setShowCoupleModal(true)}
              className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-purple-950/50 hover:bg-purple-900/50 border border-purple-500/25 text-xs text-purple-200 transition-all cursor-pointer shadow-sm hover:scale-[1.02]"
            >
              <div className="flex -space-x-2">
                <div className={`w-6 h-6 rounded-full bg-gradient-to-tr ${coupleSettings.partner1.colorTheme} flex items-center justify-center text-[10px] font-bold text-white shadow`}>
                  {coupleSettings.partner1.avatarType === 'emoji' ? coupleSettings.partner1.avatarEmoji : (coupleSettings.partner1.name.charAt(0) || 'S')}
                </div>
                <div className={`w-6 h-6 rounded-full bg-gradient-to-tr ${coupleSettings.partner2.colorTheme} flex items-center justify-center text-[10px] font-bold text-white shadow`}>
                  {coupleSettings.partner2.avatarType === 'emoji' ? coupleSettings.partner2.avatarEmoji : (coupleSettings.partner2.name.charAt(0) || 'M')}
                </div>
              </div>
              <span className="font-bold hidden md:inline truncate max-w-[130px]">
                {coupleSettings.partner1.name} & {coupleSettings.partner2.name}
              </span>
              <Settings className="w-3.5 h-3.5 text-purple-400" />
            </button>

            <div className="flex items-center bg-black/40 border border-white/10 rounded-xl px-2 sm:px-2.5 py-1 text-xs">
              <Globe className="hidden sm:block w-3.5 h-3.5 text-purple-400 mr-1.5" />
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="max-w-[72px] sm:max-w-none bg-transparent text-white font-bold text-xs focus:outline-none cursor-pointer"
              >
                <option value="USD" className="bg-[#141129]">USD ($)</option>
                <option value="EUR" className="bg-[#141129]">EUR (€)</option>
                <option value="MXN" className="bg-[#141129]">MXN ($)</option>
                <option value="COP" className="bg-[#141129]">COP ($)</option>
                <option value="ARS" className="bg-[#141129]">ARS ($)</option>
                <option value="PEN" className="bg-[#141129]">PEN (S/.)</option>
              </select>
            </div>

            {!isInstalled && (
              <>
                {isInstallable ? (
                  <button
                    onClick={install}
                    className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-md shadow-purple-600/30 transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Instalar App</span>
                  </button>
                ) : (
                  <button
                    onClick={() => setShowIOSInstallGuide(true)}
                    className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-purple-500/30 text-purple-200 text-xs font-medium transition-all cursor-pointer"
                  >
                    <Smartphone className="w-3.5 h-3.5 text-purple-300" />
                    <span>Instalar en Celular</span>
                  </button>
                )}
              </>
            )}

            <button
              onClick={() => setShowOnboarding(true)}
              title="Abrir guía rápida"
              aria-label="Abrir guía rápida"
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-xs font-medium transition-all cursor-pointer border border-white/5"
            >
              <HelpCircle className="w-3.5 h-3.5 text-purple-300" />
              <span className="hidden md:inline">Guía</span>
            </button>

            <button
              onClick={onLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-xs font-medium transition-all cursor-pointer border border-white/5"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden sm:inline">Cerrar Sesión</span>
            </button>
          </div>

        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 w-full min-w-0 flex-1 overflow-x-hidden">
        
        {/* Navigation Tabs */}
        <div className="flex flex-col gap-3 pb-3 mb-6 border-b border-purple-500/15 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full max-w-full min-w-0 items-center gap-1.5 overflow-x-auto no-scrollbar p-1 bg-[#130f28] border border-white/10 rounded-2xl sm:w-auto sm:min-w-0">
            <button
              onClick={() => setActiveTab('pareja')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'pareja'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Heart className="w-3.5 h-3.5 text-pink-300" />
              <span>En Pareja</span>
            </button>

            <button
              onClick={() => setActiveTab('personal')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'personal'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5 text-purple-300" />
              <span>Personal</span>
            </button>

            <button
              onClick={() => setActiveTab('mascotas')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'mascotas'
                  ? 'bg-gradient-to-r from-pink-600 to-purple-600 text-white shadow-lg shadow-pink-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>🐾 Mascotas</span>
            </button>

            <button
              onClick={() => setActiveTab('analiticas')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'analiticas'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-emerald-300" />
              <span>Analíticas</span>
            </button>

            <button
              onClick={() => setActiveTab('viajes')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'viajes'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-blue-300" />
              <span>Viajes & Cambio</span>
            </button>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:brightness-110 text-white text-xs font-bold shadow-lg shadow-purple-600/30 cursor-pointer active:scale-95 transition-all whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>+ Registrar Gasto</span>
          </button>
        </div>

        {/* Partner settlement notices */}
        <AnimatePresence>
          {notifications.map((notification) => (
            <motion.div
              key={notification.id}
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12 }}
              className="mb-4 p-4 rounded-2xl bg-indigo-950/85 border border-indigo-500/40 shadow-2xl"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5 text-indigo-300" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-white">
                    {notification.senderName} te envió un aviso de liquidación
                  </p>
                  <p className="text-xs text-slate-300 mt-1">
                    Monto a saldar:{' '}
                    <strong className="text-white">
                      {formatAmount(notification.amount)}
                    </strong>{' '}
                    · Método:{' '}
                    <strong className="text-white">
                      {notification.paymentMethod === 'transfer'
                        ? 'Transferencia'
                        : 'Efectivo'}
                    </strong>
                  </p>
                  {notification.paymentMethod === 'transfer' && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-slate-400">
                        Alias para transferir:
                      </span>
                      {notification.paymentAlias ? (
                        <>
                          <code className="px-2 py-1 rounded-lg bg-black/30 border border-white/10 text-indigo-200 text-[11px]">
                            {notification.paymentAlias}
                          </code>
                          <CopyButton
                            value={notification.paymentAlias}
                            label="Copiar alias"
                          />
                        </>
                      ) : (
                        <span className="text-[11px] text-amber-300">
                          Sin alias configurado
                        </span>
                      )}
                    </div>
                  )}
                  <p className="text-[10px] text-slate-500 mt-2">
                    {new Date(notification.createdAt).toLocaleString('es-AR')}
                  </p>
                </div>
                <button
                  onClick={() => handleDismissNotification(notification.id)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-[10px] font-bold transition-all cursor-pointer shrink-0"
                >
                  Entendido
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Settled Toast Notification */}
        <AnimatePresence>
          {settledSuccessToast && (
            <motion.div
              initial={{ opacity: 0, y: -15, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -15 }}
              className="mb-6 p-4 rounded-2xl bg-emerald-950/90 border border-emerald-500/40 text-emerald-200 flex items-center justify-between shadow-2xl"
            >
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                <div>
                  <p className="font-bold text-sm text-white">¡Cuentas liquidadas con éxito!</p>
                  <p className="text-xs text-emerald-300/80">
                    Se registró la liquidación manual. El saldo entre {coupleSettings.partner1.name} y {coupleSettings.partner2.name} ha quedado en {formatAmount(0)}.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSettledSuccessToast(false)}
                className="text-emerald-400 hover:text-white text-xs"
              >
                Cerrar
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* TAB 1: EN PAREJA */}
        {activeTab === 'pareja' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              
              <div className="lg:col-span-7 min-w-0 bg-[#14102c] border border-purple-500/25 rounded-3xl p-6 sm:p-7 shadow-2xl relative overflow-hidden flex flex-col justify-between">
                <div className="absolute top-0 right-0 w-64 h-64 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex -space-x-2.5 shrink-0">
                        <div className={`w-10 h-10 rounded-full bg-gradient-to-tr ${coupleSettings.partner1.colorTheme} border-2 border-[#14102c] flex items-center justify-center font-bold text-xs text-white shadow-md`}>
                          {coupleSettings.partner1.avatarType === 'emoji' ? coupleSettings.partner1.avatarEmoji : (coupleSettings.partner1.name.charAt(0).toUpperCase() || 'P1')}
                        </div>
                        <div className={`w-10 h-10 rounded-full bg-gradient-to-tr ${coupleSettings.partner2.colorTheme} border-2 border-[#14102c] flex items-center justify-center font-bold text-xs text-white shadow-md`}>
                          {coupleSettings.partner2.avatarType === 'emoji' ? coupleSettings.partner2.avatarEmoji : (coupleSettings.partner2.name.charAt(0).toUpperCase() || 'P2')}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-bold text-white font-display flex items-center gap-1.5 min-w-0 break-words">
                            <span>{coupleSettings.pairName || `${coupleSettings.partner1.name} & ${coupleSettings.partner2.name}`}</span>
                            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          </h2>
                          <button
                            onClick={() => setShowCoupleModal(true)}
                            className="text-[11px] text-purple-400 hover:text-purple-300 font-medium flex items-center gap-1 bg-purple-500/10 hover:bg-purple-500/20 px-2 py-0.5 rounded-lg border border-purple-500/20 transition-all cursor-pointer"
                          >
                            <Settings className="w-3 h-3" />
                            <span>Configurar</span>
                          </button>
                          <button
                            onClick={() => setShowPairingModal(true)}
                            className={`text-[11px] font-medium flex items-center gap-1 px-2 py-0.5 rounded-lg border transition-all cursor-pointer ${
                              isCouplePaired
                                ? 'text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20'
                                : 'text-purple-400 bg-purple-500/10 hover:bg-purple-500/20 border-purple-500/20'
                            }`}
                          >
                            <QrCode className="w-3 h-3" />
                            <span>{isCouplePaired ? 'Vinculado' : 'Vincular QR'}</span>
                          </button>
                        </div>
                        <p className="text-xs text-slate-400">Finanzas Conjuntas · {coupleSettings.partner1.name} y {coupleSettings.partner2.name}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 bg-black/40 border border-white/10 rounded-xl p-1 text-[11px]">
                      {pairSplitRatio === 'proporcional' && (
                        <span className="px-2.5 py-1 rounded-lg font-semibold bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
                          Proporcional
                        </span>
                      )}
                      <button
                        onClick={() => {
                          setPairSplitRatio('50_50');
                          persistSplitConfig('50_50');
                        }}
                        className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                          pairSplitRatio === '50_50' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        50 / 50
                      </button>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-black/40 border border-white/5 mb-4 min-w-0">
                    <span className="text-xs text-slate-400 block mb-1">Gasto total acumulado este mes</span>
                    <div className="flex items-baseline justify-between gap-2 min-w-0">
                      <span className="text-2xl sm:text-4xl font-black font-display text-white tabular-nums min-w-0 break-words">
                        {formatAmount(sharedTotal)}
                      </span>
                      <span className="text-xs text-purple-300 font-medium shrink-0">
                        {sharedTransactions.length} gastos compartidos
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-purple-950/40 border border-purple-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 shrink-0 rounded-xl bg-purple-600/30 border border-purple-400/30 flex items-center justify-center text-purple-200">
                        <Split className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] text-slate-400 block">Balance Neto de Cuentas</span>
                        {sharedTransactions.length === 0 ? (
                          <p className="text-base font-bold text-slate-300">Todavía no hay gastos compartidos.</p>
                        ) : Math.abs(partner2OwesPartner1) < 0.01 ? (
                          <p className="text-base font-bold text-emerald-400">
                            {settlementTransactions.length > 0
                              ? 'Saldo en cero por liquidación manual.'
                              : 'Sin saldo pendiente: ambos pagaron su parte.'}
                          </p>
                        ) : partner2OwesPartner1 > 0 ? (
                          <p className="text-base font-bold text-white">
                            {coupleSettings.partner2.name} le debe <span className="text-emerald-400 font-extrabold">{formatAmount(partner2OwesPartner1)}</span> a {coupleSettings.partner1.name}
                          </p>
                        ) : (
                          <p className="text-base font-bold text-white">
                            {coupleSettings.partner1.name} le debe <span className="text-pink-400 font-extrabold">{formatAmount(Math.abs(partner2OwesPartner1))}</span> a {coupleSettings.partner2.name}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400 mt-1">
                          Saldo pendiente: <strong className="text-white">{formatAmount(Math.abs(partner2OwesPartner1))}</strong>
                          {settlementTransactions.length > 0 ? ' · incluye liquidaciones manuales' : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={handleOpenSettleModal}
                      disabled={Math.abs(partner2OwesPartner1) < 0.01}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:shadow-none disabled:cursor-not-allowed text-white font-bold text-xs shadow-lg shadow-emerald-600/30 cursor-pointer active:scale-95 transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Liquidar Balance</span>
                    </button>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-400">
                  <span>{coupleSettings.partner1.name} pagó: <strong>{formatAmount(partner1PaidTotal)}</strong></span>
                  <span>{coupleSettings.partner2.name} pagó: <strong>{formatAmount(partner2PaidTotal)}</strong></span>
                  <span>Le corresponde a {coupleSettings.partner1.name}: <strong>{formatAmount(mySharedTotal)}</strong></span>
                  <span>Le corresponde a {coupleSettings.partner2.name}: <strong>{formatAmount(partnerSharedTotal)}</strong></span>
                </div>
                <p className="mt-2 text-[11px] text-slate-500">
                  El saldo se calcula con los gastos compartidos activos. Solo cambia cuando se registra una liquidación manual confirmada.
                </p>
              </div>

              {/* Side: Income Split Calculator + Dynamic Pets List */}
              <div className="lg:col-span-5 min-w-0 space-y-4 flex flex-col">

                {/* Calculadora de Aporte Justo por Ingresos */}
                <IncomeSplitCalculator
                  coupleSettings={coupleSettings}
                  currency={currency}
                  currencyMultiplier={currencyMultipliers[currency]}
                  isProportionalActive={pairSplitRatio === 'proporcional'}
                  partner1Income={partner1Income}
                  partner2Income={partner2Income}
                  onApplyProportional={(income1, income2) => {
                    const total = income1 + income2;
                    setDbSplitRatio1(
                      total > 0 ? Math.round((income1 / total) * 100) : 50
                    );
                    setPartner1Income(income1);
                    setPartner2Income(income2);
                    setPairSplitRatio('proporcional');
                    persistSplitConfig('proporcional', income1, income2);
                  }}
                  onResetToEqual={() => {
                    setDbSplitRatio1(50);
                    setPairSplitRatio('50_50');
                    persistSplitConfig('50_50');
                  }}
                />

                <div className="bg-[#14102c] border border-purple-500/20 rounded-3xl p-5 shadow-xl">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                      <span>🐾 Gastos de Mascotas del Mes</span>
                    </span>
                    <button
                      onClick={() => setActiveTab('mascotas')}
                      className="text-xs text-pink-400 hover:text-pink-300 font-medium cursor-pointer"
                    >
                      Ver detalles →
                    </button>
                  </div>

                  <div className="space-y-2">
                    {pets.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-2">No hay mascotas registradas.</p>
                    ) : (
                      pets.map((pet) => (
                        <div key={pet.id} className="p-2.5 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-base">{pet.avatarEmoji}</span>
                            <span className="text-xs font-semibold text-white">{pet.name} ({pet.breed || pet.species})</span>
                          </div>
                          <span className="text-xs font-bold text-white tabular-nums">{formatAmount(petMonthlyTotals.get(pet.id) ?? 0)}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

              </div>

            </div>

            {/* Shared Transactions Feed */}
            <div className="bg-[#14102c] border border-purple-500/25 rounded-3xl p-6 sm:p-7 shadow-2xl">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-base font-bold text-white font-display">
                    Movimientos Compartidos Recientes ({sharedTransactions.length})
                  </h3>
                  <p className="text-xs text-slate-400">Gastos divididos entre {coupleSettings.partner1.name} y {coupleSettings.partner2.name}</p>
                </div>

                <button
                  onClick={() => setShowAddModal(true)}
                  className="text-xs text-purple-400 hover:text-purple-300 font-semibold"
                >
                  + Agregar nuevo
                </button>
              </div>

              <div className="space-y-2.5">
                {sharedTransactions.map((tx) => {
                  const breakdown = sharedBreakdownById.get(tx.id);
                  const myPart = breakdown ? breakdown.myPart : tx.amount / 2;
                  const partnerPart = breakdown ? breakdown.partnerPart : tx.amount / 2;
                  return (
                    <div
                      key={tx.id}
                      className="p-3.5 rounded-2xl bg-black/30 border border-white/5 min-w-0 hover:border-purple-500/30 transition-all"
                    >
                      <div className="flex items-start gap-3 min-w-0 sm:items-center">
                        <div className="w-10 h-10 shrink-0 rounded-xl bg-purple-900/30 border border-purple-500/20 flex items-center justify-center text-purple-300">
                          {tx.category === 'restaurante' ? (
                            <Utensils className="w-4 h-4" />
                          ) : tx.category === 'hogar' ? (
                            <Home className="w-4 h-4" />
                          ) : tx.category === 'mascota' ? (
                            <span className="text-base">🐾</span>
                          ) : (
                            <ShoppingBag className="w-4 h-4" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-white break-words">{tx.title}</p>
                          <p className="mt-0.5 text-[11px] sm:text-xs text-slate-400 break-words">
                            Pagó <strong className="text-purple-300">{tx.paidBy}</strong> · {tx.date}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                          <p className="text-sm font-black text-white tabular-nums whitespace-nowrap">
                            {formatAmount(tx.amount)}
                          </p>
                          <button
                            onClick={() => requestDeleteTransaction(tx)}
                            className="shrink-0 p-2 rounded-xl text-slate-500 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all cursor-pointer"
                            title="Eliminar movimiento"
                            aria-label={`Eliminar ${tx.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-2.5 flex min-w-0 flex-col gap-1.5 sm:flex-row sm:flex-wrap">
                        <span className="inline-flex min-w-0 max-w-full items-center justify-between gap-2 rounded-xl border border-purple-500/20 bg-purple-500/10 px-2.5 py-1.5 text-[11px] sm:w-auto sm:justify-start">
                          <span className="shrink-0 text-slate-400">Tu cuota:</span>
                          <strong className="shrink-0 whitespace-nowrap font-bold text-purple-100 tabular-nums">
                            {formatAmount(myPart)}
                          </strong>
                        </span>

                        <span className="inline-flex min-w-0 max-w-full items-center justify-between gap-2 rounded-xl border border-pink-500/20 bg-pink-500/10 px-2.5 py-1.5 text-[11px] sm:w-auto sm:justify-start">
                          <span className="min-w-0 break-words text-slate-400">
                            Parte de {coupleSettings.partner2.name}:
                          </span>
                          <strong className="shrink-0 whitespace-nowrap font-bold text-pink-200 tabular-nums">
                            {formatAmount(partnerPart)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </motion.div>
        )}

        {/* TAB 2: PERSONAL */}
        {activeTab === 'personal' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              <div className="lg:col-span-6 min-w-0 bg-[#14102c] border border-purple-500/25 rounded-3xl p-6 sm:p-7 shadow-2xl">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs text-slate-400 font-semibold">Mi Billetera Personal</span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-full border ${
                      personalIncome <= 0
                        ? 'text-amber-400 bg-amber-500/10 border-amber-500/20'
                        : personalAvailable < 0
                          ? 'text-red-400 bg-red-500/10 border-red-500/20'
                          : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                    }`}
                  >
                    {personalIncome <= 0 ? 'Falta ingreso' : personalAvailable < 0 ? 'Excedido' : 'Bajo control'}
                  </span>
                </div>

                <form onSubmit={handleSavePersonalIncome} className="p-3.5 rounded-2xl bg-black/30 border border-white/5 mb-4">
                  <label htmlFor="personal-income" className="text-[11px] font-semibold text-slate-300 block mb-1.5">
                    Mi ingreso mensual ({currency})
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="personal-income"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={personalIncomeDraft}
                      onChange={(e) => setPersonalIncomeDraft(e.target.value)}
                      onBlur={() => {
                        const parsed = parseLocalizedAmount(personalIncomeDraft);
                        if (!Number.isNaN(parsed)) {
                          setPersonalIncomeDraft(formatAmountInput(parsed));
                        }
                      }}
                      placeholder={currency === 'ARS' ? 'Ej. 1.200.000,00' : 'Ej. 1200.00'}
                      className="flex-1 min-w-0 text-sm font-bold px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none focus:border-purple-400 tabular-nums"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                    >
                      Guardar
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-2">
                    Tu parte de pareja y mascotas se descuenta automáticamente de este ingreso.
                  </p>
                </form>

                <p className="text-[11px] text-slate-400 mb-0.5">Disponible después de todos tus gastos</p>
                <div className={`text-2xl sm:text-3xl font-black font-display mb-1 tabular-nums min-w-0 break-words ${personalAvailable < 0 ? 'text-red-300' : 'text-white'}`}>
                  {formatAmount(personalAvailable)}{' '}
                  <span className="text-sm font-normal text-slate-400">de {formatAmount(personalIncome)}</span>
                </div>
                <p className="text-[11px] text-slate-400 mb-3">
                  Incluye tus gastos personales, tu parte de pareja y tu parte de mascotas.
                </p>

                <div className="w-full h-3 rounded-full bg-slate-800 overflow-hidden mb-3">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      personalAvailable < 0
                        ? 'bg-gradient-to-r from-red-500 to-rose-500'
                        : 'bg-gradient-to-r from-purple-500 to-indigo-500'
                    }`}
                    style={{ width: `${personalPercent}%` }}
                  />
                </div>

                <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-400 mb-4">
                  <span>
                    {personalIncome > 0 ? `${personalUsedPercent}% de tu ingreso utilizado` : 'Sin ingreso declarado'}
                  </span>
                  <span className={personalAvailable < 0 ? 'text-red-300 font-semibold' : 'text-emerald-400 font-semibold'}>
                    {personalIncome <= 0
                      ? `Gastado: ${formatAmount(personalTotal)}`
                      : personalAvailable >= 0
                        ? `Quedan ${formatAmount(personalAvailable)} · ${formatAmount(personalDailyAvailable)}/día`
                        : `Excedido por ${formatAmount(Math.abs(personalAvailable))}`}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 mb-4">
                  <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                    <p className="text-[10px] text-slate-400">Gastos personales directos</p>
                    <p className="text-sm font-bold text-white tabular-nums">{formatAmount(personalOnlyTotal)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-pink-950/20 border border-pink-500/20">
                    <p className="text-[10px] text-slate-400">Tu parte en pareja</p>
                    <p className="text-sm font-bold text-pink-300 tabular-nums">{formatAmount(myCoupleSharedTotal)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-orange-950/20 border border-orange-500/20">
                    <p className="text-[10px] text-slate-400">Tu parte en mascotas</p>
                    <p className="text-sm font-bold text-orange-300 tabular-nums">{formatAmount(myPetSharedTotal)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-black/30 border border-white/5">
                    <p className="text-[10px] text-slate-400">Total gastado</p>
                    <p className="text-sm font-bold text-white tabular-nums">{formatAmount(personalTotal)}</p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/20">
                  <p className="text-[10px] text-slate-300 leading-relaxed">
                    Tu parte se calcula con la división activa de cada gasto y se descuenta automáticamente de tu ingreso.
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <span className="text-[10px] text-purple-300 font-semibold">
                      División actual: {pairSplitRatio === 'proporcional' ? 'proporcional a ingresos' : '50 / 50'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('pareja')}
                      className="text-[10px] font-bold text-purple-200 hover:text-white underline underline-offset-2 cursor-pointer"
                    >
                      Configurar
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 min-w-0 bg-[#14102c] border border-purple-500/25 rounded-3xl p-6 sm:p-7 shadow-2xl flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-amber-400 text-xs font-bold mb-3">
                    <Sparkles className="w-4 h-4" />
                    <span>Detección de Fugas & Gastos Hormiga</span>
                  </div>
                  <h4 className="text-lg font-bold font-display text-white mb-2">
                    Ahorro mensual proyectado: +{formatAmount(140.00)}
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed mb-4">
                    Al separar tus gastos individuales de los gastos de pareja, identificamos suscripciones no utilizadas y pequeños cafés diarios que pueden optimizarse sin sacrificar tu estilo de vida.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-black/40 border border-white/5">
                  <span className="text-xs font-bold text-slate-300 block mb-2">Privacidad garantizada</span>
                  <p className="text-xs text-slate-400">
                    Tus gastos en esta pestaña son 100% privados y no se comparten en el feed conjunto con tu pareja.
                  </p>
                </div>
              </div>

            </div>

            {/* Couple Expenses Breakdown (from the personal account perspective) */}
            <div className="bg-[#14102c] border border-pink-500/20 rounded-3xl p-6 sm:p-7 shadow-2xl">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-pink-600/20 border border-pink-500/30 flex items-center justify-center text-pink-300">
                    <Heart className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold font-display text-white">
                      Gastos Compartidos desde tu Perspectiva
                    </h3>
                    <p className="text-xs text-slate-400">
                      Tu parte de cada gasto compartido forma parte de tu balance personal.
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-pink-500/10 text-pink-300 border border-pink-500/20 whitespace-nowrap">
                  {sharedTransactions.length} gastos
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 min-w-0">
                <div className="min-w-0 p-3.5 rounded-xl bg-black/30 border border-white/5">
                  <p className="text-[11px] text-slate-400">Total compartido</p>
                  <p className="text-lg font-extrabold text-white tabular-nums break-words">{formatAmount(sharedTotal)}</p>
                </div>
                <div className="min-w-0 p-3.5 rounded-xl bg-pink-950/20 border border-pink-500/20">
                  <p className="text-[11px] text-slate-400">Tu parte ({(myOverallSharedShare * 100).toFixed(1)}%)</p>
                  <p className="text-lg font-extrabold text-pink-300 tabular-nums break-words">{formatAmount(mySharedTotal)}</p>
                </div>
                <div className="min-w-0 p-3.5 rounded-xl bg-indigo-950/20 border border-indigo-500/20">
                  <p className="text-[11px] text-slate-400">Parte de {coupleSettings.partner2.name} ({(partnerOverallSharedShare * 100).toFixed(1)}%)</p>
                  <p className="text-lg font-extrabold text-blue-300 tabular-nums break-words">{formatAmount(partnerSharedTotal)}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 text-[11px]">
                <div className="p-3 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between">
                  <span className="text-slate-400">Pagado desde tu cuenta</span>
                  <strong className="text-white tabular-nums">{formatAmount(partner1PaidTotal)}</strong>
                </div>
                <div className="p-3 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between">
                  <span className="text-slate-400">Pagado desde la cuenta de {coupleSettings.partner2.name}</span>
                  <strong className="text-white tabular-nums">{formatAmount(partner2PaidTotal)}</strong>
                </div>
              </div>

              <p className="text-[11px] text-slate-400 mt-3">
                Tu parte se calcula con la división activa de cada gasto (50 / 50 o proporcional) y se suma a tu balance personal.
              </p>
            </div>

            {/* Personal Transactions Feed */}
            <div className="bg-[#14102c] border border-purple-500/25 rounded-3xl p-6 sm:p-7 shadow-2xl">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-base font-bold text-white font-display">
                    Movimientos Personales y de Pareja ({personalActivity.length})
                  </h3>
                  <p className="text-xs text-slate-400">
                    Los gastos compartidos muestran tu parte y la de {coupleSettings.partner2.name}. Las liquidaciones son transferencias sin división. Solo visibles para ti.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {personalActivity.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-8">
                    No hay movimientos registrados.
                  </p>
                ) : (
                  personalActivity.map((entry) => {
                    if (entry.kind === 'personal') {
                      const tx = entry.tx;
                      return (
                        <div
                          key={tx.id}
                          className="p-3.5 rounded-2xl bg-black/30 border border-white/5 flex items-center justify-between hover:border-purple-500/30 transition-all"
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="w-10 h-10 rounded-xl bg-purple-900/30 border border-purple-500/20 flex items-center justify-center text-purple-300">
                              <Coffee className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-white">{tx.title}</p>
                              <p className="text-xs text-slate-400 capitalize">
                                {tx.category} · {tx.date}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <p className="text-sm font-black text-white tabular-nums">
                              {formatAmount(tx.amount)}
                            </p>
                            <button
                              onClick={() => requestDeleteTransaction(tx)}
                              className="p-2 rounded-xl text-slate-500 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all cursor-pointer"
                              title="Eliminar movimiento"
                              aria-label={`Eliminar ${tx.title}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    if (entry.kind === 'settlement') {
                      const tx = entry.tx;
                      const iPaid = isPartner1Payer(tx.paidBy);

                      return (
                        <div
                          key={tx.id}
                          className="p-3.5 rounded-2xl bg-black/30 border border-emerald-500/15 flex items-center justify-between hover:border-emerald-500/30 transition-all"
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="w-10 h-10 rounded-xl bg-emerald-900/30 border border-emerald-500/20 flex items-center justify-center text-emerald-300">
                              <ArrowRightLeft className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-white flex items-center gap-2 flex-wrap">
                                {tx.title}
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/20">
                                  Liquidación
                                </span>
                              </p>
                              <p className="text-xs text-slate-400">
                                {tx.paymentMethod === 'cash'
                                  ? 'Efectivo'
                                  : 'Transferencia'}{' '}
                                · {tx.date}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {tx.paymentMethod === 'cash'
                                  ? iPaid
                                    ? `Le pagaste en efectivo a ${coupleSettings.partner2.name}`
                                    : `${coupleSettings.partner2.name} te pagó en efectivo`
                                  : iPaid
                                    ? `Transferiste a ${coupleSettings.partner2.name}`
                                    : `${coupleSettings.partner2.name} te transfirió`}
                              </p>
                              {tx.paymentMethod === 'transfer' && tx.paymentAlias && (
                                <p className="text-[11px] text-slate-500 break-all">
                                  Alias: {tx.paymentAlias}
                                </p>
                              )}
                              <p className="text-[11px] text-emerald-300">
                                {iPaid ? 'Salida de tu cuenta' : 'Ingreso a tu cuenta'} · sin división de gasto
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <p className={`text-sm font-black tabular-nums ${iPaid ? 'text-white' : 'text-emerald-300'}`}>
                              {iPaid ? '-' : '+'}{formatAmount(tx.amount)}
                            </p>
                            <button
                              onClick={() => requestDeleteTransaction(tx)}
                              className="p-2 rounded-xl text-slate-500 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all cursor-pointer"
                              title="Eliminar movimiento"
                              aria-label={`Eliminar ${tx.title}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    const { item } = entry;
                    const tx = item.tx;
                    return (
                      <div
                        key={tx.id}
                        className="p-3.5 rounded-2xl bg-black/30 border border-pink-500/15 flex items-center justify-between hover:border-pink-500/30 transition-all"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-pink-900/30 border border-pink-500/20 flex items-center justify-center text-pink-300">
                            {tx.category === 'mascota' ? <span className="text-base">🐾</span> : <Heart className="w-4 h-4" />}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-white flex items-center gap-2 flex-wrap">
                              {tx.title}
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-pink-500/15 text-pink-300 border border-pink-500/20">
                                En pareja
                              </span>
                            </p>
                            <p className="text-xs text-slate-400 capitalize">
                              {tx.category} · {tx.date}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {item.isPet
                                ? item.payerMode === 'both'
                                  ? 'Pagaron ambos desde sus cuentas'
                                  : item.paidByMe
                                    ? 'Pagado solo por ti'
                                    : `Pagado solo por ${coupleSettings.partner2.name}`
                                : item.paidByMe
                                  ? 'Pagado desde tu cuenta'
                                  : `Pagado desde la cuenta de ${coupleSettings.partner2.name}`}
                            </p>
                            <p className="text-[11px] text-purple-300">
                              {item.isPet
                                ? `Tú: ${formatAmount(item.myPart)} · ${coupleSettings.partner2.name}: ${formatAmount(item.partnerPart)}`
                                : `Tu parte: ${formatAmount(item.myPart)} · Parte de ${coupleSettings.partner2.name}: ${formatAmount(item.partnerPart)}`}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0 pl-3">
                          <p className="text-sm font-black text-white tabular-nums">
                            {formatAmount(item.myPart)}
                          </p>
                          <p className="text-[10px] text-slate-400 tabular-nums">
                            de {formatAmount(tx.amount)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 3: MASCOTAS 🐾 */}
        {activeTab === 'mascotas' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {pets.map((pet) => {
                  const isSelected = pet.id === activePetId;
                  return (
                    <button
                      key={pet.id}
                      onClick={() => setActivePetId(pet.id)}
                      className={`flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#181335] border-pink-500/60 shadow-lg shadow-pink-950/40 text-white scale-[1.02]'
                          : 'bg-black/30 border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span className="text-lg">{pet.avatarEmoji}</span>
                      <div className="text-left">
                        <p className="text-xs font-bold leading-tight">{pet.name}</p>
                        <p className="text-[10px] text-pink-300">{pet.breed || pet.species}</p>
                      </div>
                    </button>
                  );
                })}

                <button
                  onClick={() => {
                    setSelectedPetForConfig(undefined);
                    setShowPetModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-pink-600/20 hover:bg-pink-600/30 border border-dashed border-pink-400/50 text-pink-200 text-xs font-bold transition-all cursor-pointer hover:scale-[1.02]"
                >
                  <Plus className="w-3.5 h-3.5 text-pink-300" />
                  <span>+ Nueva Mascota</span>
                </button>
              </div>

              {pets.length > 0 && (
                <button
                  onClick={() => {
                    setSelectedPetForConfig(currentPet?.id);
                    setShowPetModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white text-xs font-semibold transition-all cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-pink-400" />
                  <span>Configurar Mascotas</span>
                </button>
              )}
            </div>

            {!currentPet ? (
              <div className="p-10 text-center bg-[#14102c] border border-pink-500/25 rounded-3xl max-w-lg mx-auto">
                <div className="w-16 h-16 rounded-2xl bg-pink-500/20 text-3xl flex items-center justify-center mx-auto mb-4 border border-pink-500/30">
                  🐾
                </div>
                <h3 className="text-lg font-bold font-display text-white mb-2">
                  No tienes mascotas agregadas aún
                </h3>
                <button
                  onClick={() => {
                    setSelectedPetForConfig(undefined);
                    setShowPetModal(true);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 text-white text-xs font-bold inline-flex items-center gap-2 shadow-lg shadow-pink-900/40 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Agregar mi primera mascota</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                <div className="lg:col-span-6 bg-[#14102c] border border-pink-500/25 rounded-3xl p-6 sm:p-7 shadow-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${currentPet.colorTheme} flex items-center justify-center text-2xl shadow-lg`}>
                        {currentPet.avatarEmoji}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-bold font-display text-white">{currentPet.name}</h3>
                          <Sparkles className="w-3.5 h-3.5 text-pink-400" />
                        </div>
                        <p className="text-xs text-slate-400">{currentPet.breed || currentPet.species} · Presupuesto mensual</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setSelectedPetForConfig(currentPet.id);
                          setShowPetModal(true);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 hover:text-white transition-all cursor-pointer"
                      >
                        <Settings className="w-3 h-3 text-pink-400" />
                        <span>Editar</span>
                      </button>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30 uppercase">
                        {currentPet.species}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-black/40 border border-white/5 mb-4">
                    <div className="flex justify-between items-baseline mb-1 text-xs">
                      <span className="text-slate-400">Gasto total del mes</span>
                      <span className="font-bold text-white tabular-nums">
                        {formatAmount(petSpentThisMonth)} / {formatAmount(currentPet.monthlyBudget)}
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-pink-500 to-purple-500 rounded-full"
                        style={{ width: `${currentPet.monthlyBudget > 0 ? Math.min(100, Math.round((petSpentThisMonth / currentPet.monthlyBudget) * 100)) : 0}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-3">
                      <div className="p-2 rounded-lg bg-pink-950/20 border border-pink-500/20">
                        <p className="text-[10px] text-slate-400">Pagado por ti</p>
                        <p className="text-xs font-bold text-pink-300 tabular-nums">{formatAmount(petPartner1PaidTotal)}</p>
                      </div>
                      <div className="p-2 rounded-lg bg-indigo-950/20 border border-indigo-500/20">
                        <p className="text-[10px] text-slate-400">Pagado por {coupleSettings.partner2.name}</p>
                        <p className="text-xs font-bold text-blue-300 tabular-nums">{formatAmount(petPartner2PaidTotal)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        setNewType('mascota');
                        setNewPetSelected(`${currentPet.name} ${currentPet.avatarEmoji}`);
                        setShowAddModal(true);
                      }}
                      className="py-2.5 px-3 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-pink-600/30 cursor-pointer transition-all"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Gasto de {currentPet.name}</span>
                    </button>

                    <button
                      onClick={() => {
                        setSelectedPetForConfig(currentPet.id);
                        setShowPetModal(true);
                      }}
                      className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-all"
                    >
                      <Settings className="w-3.5 h-3.5 text-pink-400" />
                      <span>Configurar Perfil</span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 bg-[#14102c] border border-pink-500/25 rounded-3xl p-6 sm:p-7 shadow-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-base font-bold font-display text-white">
                      Historial de {currentPet.name} ({petExpenses.length})
                    </h4>
                    <span className="text-xs text-pink-400 font-semibold">
                      Pago individual o compartido
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {petExpenses.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-8">No hay gastos recientes para {currentPet.name}.</p>
                    ) : (
                      petExpenses.map((pEx) => {
                        const breakdown = sharedBreakdownById.get(pEx.id);
                        const isBoth = breakdown?.payerMode === 'both';
                        const partner1Paid = breakdown?.partner1Paid ?? 0;
                        const partner2Paid = breakdown?.partner2Paid ?? 0;

                        return (
                          <div
                            key={pEx.id}
                            className="p-3 rounded-2xl bg-black/30 border border-white/5 flex items-center justify-between"
                          >
                            <div className="flex items-center gap-3">
                              <span className="text-xl">{currentPet.avatarEmoji}</span>
                              <div>
                                <p className="text-xs font-semibold text-white">{pEx.title}</p>
                                <p className="text-[10px] text-slate-400">
                                  {isBoth ? 'Pagaron ambos' : `Pagó ${pEx.paidBy}`} · {pEx.date}
                                </p>
                                <p className="text-[10px] text-pink-300">
                                  Tú: {formatAmount(partner1Paid)} · {coupleSettings.partner2.name}: {formatAmount(partner2Paid)}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <div className="text-right">
                                <p className="text-xs font-bold text-white tabular-nums">{formatAmount(pEx.amount)}</p>
                                <p className="text-[10px] text-pink-300">
                                  {isBoth ? 'Compartido' : 'Pago individual'}
                                </p>
                              </div>
                              <button
                                onClick={() => requestDeleteTransaction(pEx)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all cursor-pointer"
                                title="Eliminar gasto de mascota"
                                aria-label={`Eliminar ${pEx.title}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

              </div>
            )}
          </motion.div>
        )}

        {/* TAB 4: ANALÍTICAS */}
        {activeTab === 'analiticas' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="bg-[#14102c] border border-purple-500/25 rounded-3xl p-6 sm:p-7 shadow-2xl">
              <h3 className="text-lg font-bold font-display text-white mb-1">
                Desglose Visual de Gastos Mensuales
              </h3>
              <p className="text-xs text-slate-400 mb-6">
                Comparativa de desembolso por categorías en {currency}
              </p>

              <div className="w-full h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analyticsData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(v) => formatCompactAmount(Number(v))} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#161230',
                        borderColor: 'rgba(168,85,247,0.3)',
                        borderRadius: '16px',
                        color: '#fff',
                        fontSize: '12px'
                      }}
                      formatter={(val: any) => [formatAmount(Number(val || 0)), 'Gasto']}
                    />
                    <Bar dataKey="Gastado" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 5: VIAJES & CAMBIO */}
        {activeTab === 'viajes' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="bg-[#14102c] border border-purple-500/25 rounded-3xl p-6 sm:p-7 shadow-2xl">
              <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold mb-2">
                <Globe className="w-4 h-4" />
                <span>Conversor y Modo Viaje en Vivo</span>
              </div>
              <h3 className="text-xl font-bold font-display text-white mb-2">
                Gastos Internacionales Sincronizados
              </h3>
              <p className="text-xs text-slate-300 max-w-2xl mb-6">
                Pagas en moneda local extranjera y la aplicación convierte y divide automáticamente con tu pareja en la divisa base de su hogar.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                {(['USD', 'EUR', 'MXN', 'COP', 'ARS', 'PEN'] as CurrencyCode[]).map((c) => (
                  <button
                    key={c}
                    onClick={() => setCurrency(c)}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                      currency === c
                        ? 'bg-purple-600/30 border-purple-400 text-white shadow-lg'
                        : 'bg-black/30 border-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    <span className="text-xs font-bold block">{c}</span>
                    <span className="text-sm font-black text-purple-300 font-display mt-1">
                      {formatAmount(50)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

      </main>

      {/* Floating Action Button for Mobile */}
      <div className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] right-6 md:hidden z-30 flex flex-col items-center gap-3">
        <button
          onClick={() => setShowOnboarding(true)}
          className="w-11 h-11 rounded-full bg-[#141129]/95 border border-purple-500/35 flex items-center justify-center text-purple-200 shadow-xl shadow-black/40 backdrop-blur-md cursor-pointer active:scale-95"
          aria-label="Abrir guía rápida"
          title="Abrir guía rápida"
        >
          <HelpCircle className="w-5 h-5" />
        </button>

        <button
          onClick={() => setShowAddModal(true)}
          className="w-14 h-14 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white shadow-2xl shadow-purple-600/50 cursor-pointer active:scale-95"
          aria-label="Registrar nuevo gasto"
        >
          <Plus className="w-7 h-7" />
        </button>
      </div>

      {/* MODAL: REGISTRAR NUEVO GASTO */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <div
              className="fixed inset-0 bg-black/80 backdrop-blur-md"
              onClick={() => setShowAddModal(false)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg mx-auto my-auto max-h-[88dvh] overflow-y-auto box-border no-scrollbar bg-[#161230] border border-purple-500/30 rounded-3xl p-6 sm:p-7 shadow-2xl z-10 text-white"
            >
              <button
                onClick={() => setShowAddModal(false)}
                className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-purple-600/30 text-purple-300 border border-purple-500/30 flex items-center justify-center">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold font-display text-white">Nuevo Gasto</h3>
                  <p className="text-xs text-slate-400">Registra y divide al instante</p>
                </div>
              </div>

              <form onSubmit={handleAddExpense} className="space-y-4">
                
                <div className="grid grid-cols-3 gap-1 bg-black/40 p-1 rounded-xl border border-white/5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setNewType('pareja')}
                    className={`py-1.5 rounded-lg transition-all ${
                      newType === 'pareja' ? 'bg-purple-600 text-white' : 'text-slate-400'
                    }`}
                  >
                    💑 En Pareja
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewType('personal')}
                    className={`py-1.5 rounded-lg transition-all ${
                      newType === 'personal' ? 'bg-purple-600 text-white' : 'text-slate-400'
                    }`}
                  >
                    👤 Personal
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewType('mascota')}
                    className={`py-1.5 rounded-lg transition-all ${
                      newType === 'mascota' ? 'bg-pink-600 text-white' : 'text-slate-400'
                    }`}
                  >
                    🐾 Mascota
                  </button>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-300 block mb-1">Concepto</label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Ej. Supermercado, Cena Romántica, Croquetas"
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none focus:border-purple-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">Monto ({currency})</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={newAmount}
                      onChange={(e) => setNewAmount(e.target.value)}
                      placeholder={currency === 'ARS' ? '0,00' : '0.00'}
                      className="w-full text-sm font-bold px-3.5 py-2 rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none focus:border-purple-400"
                    />
                  </div>

                  {newType === 'mascota' ? (
                    <div>
                      <label className="text-xs font-medium text-slate-300 block mb-1">Mascota</label>
                      <select
                        value={newPetSelected}
                        onChange={(e) => setNewPetSelected(e.target.value)}
                        className="w-full text-xs px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none cursor-pointer"
                      >
                        {pets.length === 0 && (
                          <option value="Mascota 🐾" className="bg-[#141129]">
                            Mascota 🐾
                          </option>
                        )}
                        {pets.map((p) => (
                          <option key={p.id} value={`${p.name} ${p.avatarEmoji}`} className="bg-[#141129]">
                            {p.name} {p.avatarEmoji} ({p.breed || p.species})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="text-xs font-medium text-slate-300 block mb-1">Categoría</label>
                      <select
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value as AppTransaction['category'])}
                        className="w-full text-xs px-3 py-2 rounded-xl bg-black/40 border border-white/10 text-white focus:outline-none cursor-pointer"
                      >
                        <option value="supermercado" className="bg-[#141129]">Supermercado</option>
                        <option value="restaurante" className="bg-[#141129]">Restaurante & Cenas</option>
                        <option value="hogar" className="bg-[#141129]">Hogar & Servicios</option>
                        <option value="ocio" className="bg-[#141129]">Ocio & Salidas</option>
                        <option value="transporte" className="bg-[#141129]">Transporte</option>
                      </select>
                    </div>
                  )}
                </div>

                {newType === 'mascota' ? (
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">¿Quién pagó este gasto de mascota?</label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setNewPetPayerMode('single');
                          setNewPaidBy(coupleSettings.partner1.name);
                        }}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                          newPetPayerMode === 'single' && newPaidBy === coupleSettings.partner1.name
                            ? 'bg-pink-600/30 border-pink-400 text-pink-200 shadow-md'
                            : 'bg-black/30 border-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        <span className={`w-5 h-5 rounded-full bg-gradient-to-tr ${coupleSettings.partner1.colorTheme} text-[10px] flex items-center justify-center text-white`}>
                          {coupleSettings.partner1.avatarType === 'emoji' ? coupleSettings.partner1.avatarEmoji : (coupleSettings.partner1.name.charAt(0).toUpperCase() || 'P1')}
                        </span>
                        <span className="truncate max-w-full">Solo {coupleSettings.partner1.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPetPayerMode('single');
                          setNewPaidBy(coupleSettings.partner2.name);
                        }}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                          newPetPayerMode === 'single' && newPaidBy === coupleSettings.partner2.name
                            ? 'bg-blue-600/30 border-blue-400 text-blue-200 shadow-md'
                            : 'bg-black/30 border-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        <span className={`w-5 h-5 rounded-full bg-gradient-to-tr ${coupleSettings.partner2.colorTheme} text-[10px] flex items-center justify-center text-white`}>
                          {coupleSettings.partner2.avatarType === 'emoji' ? coupleSettings.partner2.avatarEmoji : (coupleSettings.partner2.name.charAt(0).toUpperCase() || 'P2')}
                        </span>
                        <span className="truncate max-w-full">Solo {coupleSettings.partner2.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewPetPayerMode('both')}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all flex flex-col items-center justify-center gap-1 cursor-pointer ${
                          newPetPayerMode === 'both'
                            ? 'bg-purple-600/30 border-purple-400 text-purple-200 shadow-md'
                            : 'bg-black/30 border-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-gradient-to-tr from-pink-500 to-indigo-600 text-[10px] flex items-center justify-center text-white">
                          💑
                        </span>
                        <span className="truncate max-w-full">Ambos</span>
                      </button>
                    </div>

                    <p className="text-[11px] text-slate-400 mt-2">
                      {newPetPayerMode === 'both'
                        ? `Ambos pagaron su parte (${pairSplitRatio === 'proporcional' ? `${(proportionalShare1 * 100).toFixed(1)}% / ${(proportionalShare2 * 100).toFixed(1)}%` : '50 / 50'}). No genera deuda pendiente.`
                        : `${newPaidBy} pagó el total. La otra persona deberá su parte según la división activa (${pairSplitRatio === 'proporcional' ? 'proporcional' : '50 / 50'}).`}
                    </p>
                  </div>
                ) : newType !== 'personal' ? (
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">¿Quién pagó la cuenta?</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setNewPaidBy(coupleSettings.partner1.name)}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-2 cursor-pointer ${
                          newPaidBy === coupleSettings.partner1.name
                            ? 'bg-pink-600/30 border-pink-400 text-pink-200 shadow-md'
                            : 'bg-black/30 border-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        <span className={`w-5 h-5 rounded-full bg-gradient-to-tr ${coupleSettings.partner1.colorTheme} text-[10px] flex items-center justify-center text-white`}>
                          {coupleSettings.partner1.avatarType === 'emoji' ? coupleSettings.partner1.avatarEmoji : (coupleSettings.partner1.name.charAt(0).toUpperCase() || 'P1')}
                        </span>
                        <span className="truncate">{coupleSettings.partner1.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewPaidBy(coupleSettings.partner2.name)}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-2 cursor-pointer ${
                          newPaidBy === coupleSettings.partner2.name
                            ? 'bg-blue-600/30 border-blue-400 text-blue-200 shadow-md'
                            : 'bg-black/30 border-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        <span className={`w-5 h-5 rounded-full bg-gradient-to-tr ${coupleSettings.partner2.colorTheme} text-[10px] flex items-center justify-center text-white`}>
                          {coupleSettings.partner2.avatarType === 'emoji' ? coupleSettings.partner2.avatarEmoji : (coupleSettings.partner2.name.charAt(0).toUpperCase() || 'P2')}
                        </span>
                        <span className="truncate">{coupleSettings.partner2.name}</span>
                      </button>
                    </div>
                  </div>
                ) : null}

                {addError && (
                  <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
                    {addError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full py-3 bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-700 hover:brightness-110 rounded-xl font-bold text-xs text-white shadow-lg shadow-purple-600/30 active:scale-95 transition-all mt-2 cursor-pointer"
                >
                  Registrar y Sincronizar
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: ELIMINAR MOVIMIENTO */}
      <AnimatePresence>
        {transactionToDelete && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <div
              className="fixed inset-0 bg-black/80 backdrop-blur-md"
              onClick={closeDeleteModal}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-lg mx-auto my-auto max-h-[88dvh] overflow-y-auto box-border no-scrollbar bg-[#161230] border border-red-500/30 rounded-3xl p-6 sm:p-7 shadow-2xl z-10 text-white"
            >
              <button
                onClick={closeDeleteModal}
                className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 rounded-2xl bg-red-500/15 text-red-400 border border-red-500/30 flex items-center justify-center">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg font-bold font-display text-white">
                    {requiresDeletionReason ? 'Eliminar movimiento compartido' : 'Eliminar movimiento'}
                  </h3>
                  <p className="text-xs text-slate-400 truncate max-w-[250px]">
                    {transactionToDelete.title} · {formatAmount(transactionToDelete.amount)}
                  </p>
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleConfirmDeleteTransaction();
                }}
                className="space-y-4"
              >
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                  <p className="text-xs text-red-200 leading-relaxed">
                    Esta acción no se puede deshacer.{' '}
                    {requiresDeletionReason
                      ? 'Para eliminar un gasto compartido debes registrar el motivo; quedará guardado en el registro de auditoría.'
                      : 'Confirma que deseas borrar este movimiento.'}
                  </p>
                </div>

                {requiresDeletionReason && (
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-1">
                      Motivo de la eliminación <span className="text-red-400">*</span>
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={deletionReason}
                      onChange={(e) => {
                        setDeletionReason(e.target.value);
                        if (deletionError) setDeletionError('');
                      }}
                      placeholder="Ej. Se duplicó por error, se canceló la compra..."
                      className="w-full text-xs px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white placeholder:text-slate-500 focus:outline-none focus:border-red-400 resize-none"
                    />
                    {deletionError ? (
                      <p className="text-[11px] text-red-400 mt-1">{deletionError}</p>
                    ) : (
                      !deletionReason.trim() && (
                        <p className="text-[11px] text-slate-500 mt-1">Este campo es obligatorio.</p>
                      )
                    )}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={closeDeleteModal}
                    className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={requiresDeletionReason && !deletionReason.trim()}
                    className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-lg shadow-red-600/30 cursor-pointer"
                  >
                    Eliminar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: LIQUIDAR CUENTAS */}
      <AnimatePresence>
        {showSettleModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <div
              className="fixed inset-0 bg-black/80 backdrop-blur-md"
              onClick={() => setShowSettleModal(false)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-lg mx-auto my-auto max-h-[88dvh] overflow-y-auto box-border bg-[#161230] border border-purple-500/30 rounded-3xl p-6 text-center z-10 text-white"
            >
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 mx-auto mb-4 flex items-center justify-center text-2xl shadow-lg">
                🤝
              </div>

              <h4 className="text-xl font-bold font-display text-white mb-2">Liquidar Balance de Pareja</h4>
              
              <p className="text-xs text-slate-300 leading-relaxed mb-4">
                {partner2OwesPartner1 > 0 ? (
                  <span>
                    {coupleSettings.partner2.name} le pagará exactamente{' '}
                    <strong>{formatAmount(partner2OwesPartner1)}</strong> a {coupleSettings.partner1.name} para quedar en ceros ({formatAmount(0)}).
                  </span>
                ) : (
                  <span>
                    {coupleSettings.partner1.name} le pagará exactamente{' '}
                    <strong>{formatAmount(Math.abs(partner2OwesPartner1))}</strong> a {coupleSettings.partner2.name} para quedar en ceros ({formatAmount(0)}).
                  </span>
                )}
              </p>

              <div className="text-left bg-black/20 border border-white/5 rounded-2xl p-3 mb-4">
                <p className="text-[10px] font-bold text-slate-300 uppercase tracking-wide mb-2">
                  Método de pago
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSettleMethod('transfer');
                      setSettleNotice('');
                      setNoticeSent(false);
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                      settleMethod === 'transfer'
                        ? 'bg-purple-600 border-purple-400 text-white shadow-lg shadow-purple-600/30'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Transferencia</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSettleMethod('cash');
                      setSettleNotice('');
                      setNoticeSent(false);
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                      settleMethod === 'cash'
                        ? 'bg-emerald-600 border-emerald-400 text-white shadow-lg shadow-emerald-600/30'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    <span>Efectivo</span>
                  </button>
                </div>

                {settleMethod === 'transfer' ? (
                  <div className="mt-3 space-y-3">
                    <div>
                      <label className="text-[10px] text-slate-400">
                        Mi alias para cobrar
                      </label>
                      <div className="flex gap-2 mt-1">
                        <input
                          value={aliasDraft}
                          onChange={(event) => setAliasDraft(event.target.value)}
                          placeholder="ej: mi.alias.mp"
                          maxLength={100}
                          className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-black/30 border border-white/10 text-white text-xs focus:outline-none focus:border-purple-400"
                        />
                        <button
                          type="button"
                          onClick={handleSaveAlias}
                          disabled={isSavingAlias}
                          className="px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white text-[10px] font-bold transition-all cursor-pointer"
                        >
                          {isSavingAlias ? '...' : 'Guardar'}
                        </button>
                      </div>
                      {aliasStatus && (
                        <p className="text-[10px] text-purple-300 mt-1">
                          {aliasStatus}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400">
                          Alias de {settlementReceiverName}
                        </span>
                        {settlementReceiverAlias && (
                          <CopyButton
                            value={settlementReceiverAlias}
                            label="Copiar"
                          />
                        )}
                      </div>
                      <p className="mt-1 px-2.5 py-2 rounded-lg bg-black/30 border border-white/10 text-xs font-mono text-purple-200 break-all">
                        {settlementReceiverAlias || 'Sin alias configurado'}
                      </p>
                    </div>

                    <p className="text-[10px] text-slate-500 leading-relaxed">
                      {iOwePartner
                        ? `Transferí a ${settlementReceiverName} usando este alias.`
                        : `Pasale tu alias a ${settlementReceiverName} para que pueda transferirte.`}
                    </p>
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-400 mt-3 leading-relaxed">
                    El pago se registra en efectivo. No se necesita alias.
                  </p>
                )}
              </div>

              <p className="text-[11px] text-slate-400 bg-black/20 border border-white/5 rounded-xl px-3 py-2 mb-4">
                Esta acción registra una liquidación manual. Si cancelás, el saldo pendiente no cambia.
              </p>

              {settleNotice && (
                <p className="text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2 mb-3">
                  {settleNotice}
                </p>
              )}

              {settleError && (
                <p className="text-[11px] text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2 mb-3">
                  {settleError}
                </p>
              )}

              <button
                type="button"
                onClick={handleNotifyPartner}
                disabled={isSettling || noticeSent}
                className="w-full mb-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:cursor-not-allowed text-white text-xs font-bold shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {noticeSent
                    ? 'Aviso enviado a tu pareja'
                    : `Avisar a ${coupleSettings.partner2.name}`}
                </span>
              </button>

              <div className="flex gap-2">
                <button
                  onClick={() => setShowSettleModal(false)}
                  disabled={isSettling}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-50 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSettleUp}
                  disabled={isSettling}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 disabled:cursor-wait text-white text-xs font-bold shadow-lg shadow-emerald-600/30 cursor-pointer"
                >
                  {isSettling ? 'Registrando...' : 'Confirmar Pago'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: INSTRUCCIONES INSTALACIÓN iOS / PWA */}
      <AnimatePresence>
        {showIOSInstallGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
            <div
              className="fixed inset-0 bg-black/80 backdrop-blur-md"
              onClick={() => setShowIOSInstallGuide(false)}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-lg mx-auto my-auto max-h-[88dvh] overflow-y-auto box-border no-scrollbar bg-[#161230] border border-purple-500/30 rounded-3xl p-6 z-10 text-white"
            >
              <div className="flex items-center gap-3 mb-4">
                <Smartphone className="w-8 h-8 text-purple-400" />
                <div>
                  <h4 className="text-base font-bold font-display text-white">Instalar Mis Gastos</h4>
                  <p className="text-xs text-slate-400">En iPhone, Android o Escritorio</p>
                </div>
              </div>

              <div className="space-y-3 text-xs text-slate-300 mb-6 bg-black/30 p-4 rounded-2xl border border-white/5">
                <p>
                  1. En tu navegador móvil (Safari o Chrome), toca el botón <strong>Compartir</strong> (Share) o los 3 puntos del menú.
                </p>
                <p>
                  2. Selecciona <strong>"Agregar a pantalla de inicio"</strong> o <strong>"Instalar aplicación"</strong>.
                </p>
                <p>
                  3. ¡Listo! Se abrirá a pantalla completa como una app nativa sin consumir espacio de tu teléfono.
                </p>
              </div>

              <button
                onClick={() => setShowIOSInstallGuide(false)}
                className="w-full py-2.5 rounded-xl bg-purple-600 text-white font-bold text-xs"
              >
                Entendido
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: CONFIGURAR PAREJA */}
      <AnimatePresence>
        {showCoupleModal && (
          <CoupleConfigModal
            isOpen={showCoupleModal}
            onClose={() => setShowCoupleModal(false)}
            currentSettings={coupleSettings}
            onSave={handleSaveCoupleSettings}
          />
        )}
      </AnimatePresence>

      {/* MODAL: VINCULAR PAREJA CON QR */}
      <AnimatePresence>
        {showPairingModal && (
          <PairingModal
            isOpen={showPairingModal}
            onClose={() => setShowPairingModal(false)}
            coupleSettings={coupleSettings}
            sharedTotal={sharedTotal}
            sharedCount={sharedTransactions.length}
            partner1PaidTotal={partner1PaidTotal}
            partner2PaidTotal={partner2PaidTotal}
            formatAmount={formatAmount}
            onLinked={(info) => {
              setIsCouplePaired(true);

              if (info?.partnerName || info?.coupleName) {
                setCoupleSettings((prev) => {
                  const nextPartnerName =
                    info?.partnerName?.trim() || prev.partner2.name;
                  const defaultPairName = `${prev.partner1.name} & ${prev.partner2.name}`;
                  const nextPairName =
                    info?.coupleName?.trim() &&
                    (!prev.pairName || prev.pairName === defaultPairName)
                      ? info.coupleName.trim()
                      : prev.pairName;

                  if (
                    nextPartnerName === prev.partner2.name &&
                    nextPairName === prev.pairName
                  ) {
                    return prev;
                  }

                  return {
                    ...prev,
                    partner2: { ...prev.partner2, name: nextPartnerName },
                    pairName: nextPairName,
                  };
                });
              }

              refreshFromDb();
              router.refresh();
            }}
            onUnlinked={() => {
              setIsCouplePaired(false);
              setCoupleSettings((prev) => ({
                ...prev,
                partner2: { ...prev.partner2, name: 'Tu pareja' },
                pairName: `${prev.partner1.name} & Tu pareja`,
              }));
              router.refresh();
            }}
          />
        )}
      </AnimatePresence>

      {/* MODAL: CONFIGURAR MASCOTAS */}
      <AnimatePresence>
        {showPetModal && (
          <PetConfigModal
            isOpen={showPetModal}
            onClose={() => {
              setShowPetModal(false);
              setSelectedPetForConfig(undefined);
            }}
            pets={pets}
            selectedPetId={selectedPetForConfig || activePetId}
            onSavePet={handleSavePet}
            onDeletePet={handleDeletePet}
            currencySymbol={currencySymbols[currency]}
          />
        )}
      </AnimatePresence>

      {/* MODAL: BIENVENIDA / ONBOARDING CARDS (PWA) */}
      <OnboardingCards
        isOpen={showOnboarding}
        userName={currentUserName}
        onComplete={finishOnboarding}
        onSkip={finishOnboarding}
        onClose={() => setShowOnboarding(false)}
      />

    </div>
  );
};