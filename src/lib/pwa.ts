export const isStandaloneDisplay = () => {
  if (typeof window === 'undefined') return false;

  const navigatorWithStandalone = window.navigator as Navigator & {
    standalone?: boolean;
  };

  return (
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    navigatorWithStandalone.standalone === true
  );
};

export const isPwaLaunch = () => {
  if (typeof window === 'undefined') return false;

  const params = new URLSearchParams(window.location.search);

  return isStandaloneDisplay() || params.get('source') === 'pwa';
};
