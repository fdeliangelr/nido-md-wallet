const PENDING_KEY = 'mis_gastos_onboarding_pending';
const COMPLETED_PREFIX = 'mis_gastos_onboarding_done';

const getCompletedKey = (userId?: string | null) =>
  `${COMPLETED_PREFIX}:${userId || 'anon'}`;

export const markOnboardingPending = () => {
  if (typeof window === 'undefined') return;

  try {
    window.sessionStorage.setItem(PENDING_KEY, '1');
  } catch {
    // sessionStorage can be unavailable (private mode / restricted webview).
  }
};

export const hasPendingOnboarding = () => {
  if (typeof window === 'undefined') return false;

  try {
    return window.sessionStorage.getItem(PENDING_KEY) === '1';
  } catch {
    return false;
  }
};

export const clearPendingOnboarding = () => {
  if (typeof window === 'undefined') return;

  try {
    window.sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // Ignore storage errors.
  }
};

export const hasCompletedOnboarding = (userId?: string | null) => {
  if (typeof window === 'undefined') return false;

  try {
    return window.localStorage.getItem(getCompletedKey(userId)) === '1';
  } catch {
    return false;
  }
};

export const markOnboardingCompleted = (userId?: string | null) => {
  clearPendingOnboarding();

  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(getCompletedKey(userId), '1');
  } catch {
    // Ignore storage errors.
  }
};
