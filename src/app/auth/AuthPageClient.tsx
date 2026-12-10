"use client";

import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AuthModal } from '../../components/AuthModal';
import { isStandaloneDisplay } from '../../lib/pwa';

export const AuthPageClient: React.FC = () => {
  const [showBackLink, setShowBackLink] = useState(false);

  useEffect(() => {
    setShowBackLink(!isStandaloneDisplay());
  }, []);

  return (
    <div className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-x-hidden overflow-y-auto bg-[#0b0a15] px-3 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] text-slate-100">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 h-[420px] w-[420px] rounded-full bg-purple-700/20 blur-[130px] pointer-events-none" />
      <div className="absolute bottom-0 right-0 h-[320px] w-[320px] rounded-full bg-indigo-700/15 blur-[120px] pointer-events-none" />

      {showBackLink && (
        <button
          type="button"
          onClick={() => {
            window.location.href = '/';
          }}
          className="fixed top-4 left-4 z-[60] inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs font-semibold text-slate-300 backdrop-blur-md transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver al inicio
        </button>
      )}

      <AuthModal
        isOpen
        initialMode="login"
        onClose={() => {}}
        onSuccessLogin={() => {
          window.location.href = '/dashboard';
        }}
        hideCloseButton
      />
    </div>
  );
};
