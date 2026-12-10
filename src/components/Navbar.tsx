import React, { useState } from 'react';
import { Menu, X, ArrowRight } from 'lucide-react';

interface NavbarProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenAuth }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full backdrop-blur-xl bg-[#0b0a15]/80 border-b border-purple-500/10 transition-all duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Zone 1: Brand logo + wordmark */}
        <a href="#" aria-label="NidoMDwallet inicio" className="flex min-w-0 items-center gap-3 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 rounded-lg">
          <div className="w-10 h-10 shrink-0 overflow-hidden rounded-xl border border-purple-500/30 shadow-lg shadow-purple-900/20 group-hover:border-purple-400/50 group-hover:scale-105 transition-all duration-300">
            <img
              src="/logo.jpg"
              alt="NidoMDwallet"
              className="h-full w-full object-cover"
            />
          </div>
          <span className="min-w-0 truncate text-base sm:text-lg xl:text-xl font-bold tracking-tight text-white font-display group-hover:text-purple-200 transition-colors">
            NidoMDwallet
          </span>
        </a>

        {/* Zone 2: Navigation Links (Text with subtle hover state) */}
        <nav className="hidden lg:flex items-center gap-4 xl:gap-7 text-[13px] xl:text-sm font-medium text-slate-300">
          <a href="#modo-pareja" className="hover:text-white transition-colors">
            Modo Pareja
          </a>
          <a href="#mascotas" className="hover:text-pink-300 transition-colors">
            Mascotas
          </a>
          <a href="#multi-moneda" className="hover:text-white transition-colors">
            Multi-Moneda
          </a>
          <a href="#simulador" className="hover:text-white transition-colors">
            Simulador
          </a>
          <a href="#pwa" className="hover:text-white transition-colors">
            Instalar App
          </a>
          <a href="#testimonios" className="hover:text-white transition-colors">
            Opiniones
          </a>
        </nav>

        {/* Zone 3: Primary Actions */}
        <div className="hidden sm:flex items-center gap-2 xl:gap-3">
          <button
            onClick={() => onOpenAuth('login')}
            className="px-2.5 xl:px-3 py-2 text-[13px] xl:text-sm font-medium text-slate-200 hover:text-white transition-colors cursor-pointer rounded-lg hover:bg-white/5 whitespace-nowrap"
          >
            Iniciar sesión
          </button>
          <button
            onClick={() => onOpenAuth('register')}
            className="px-3 xl:px-4 py-2 text-[13px] xl:text-sm font-semibold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 rounded-xl shadow-lg shadow-purple-600/25 hover:shadow-purple-600/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Registrarse</span>
            <ArrowRight className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
          </button>
        </div>

        {/* Mobile menu trigger */}
        <div className="flex lg:hidden items-center gap-2">
          <button
            onClick={() => onOpenAuth('register')}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-purple-600 rounded-lg shadow-md shadow-purple-600/30 whitespace-nowrap"
          >
            Empezar
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Abrir menú"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-b border-purple-500/20 bg-[#0f0d23]/95 backdrop-blur-2xl px-6 py-6 space-y-4">
          <div className="flex flex-col space-y-3 text-base font-medium text-slate-200">
            <a
              href="#modo-pareja"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 hover:text-purple-300 transition-colors"
            >
              Modo Pareja
            </a>
            <a
              href="#mascotas"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 hover:text-pink-300 transition-colors"
            >
              Mascotas
            </a>
            <a
              href="#multi-moneda"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 hover:text-purple-300 transition-colors"
            >
              Multi-Moneda
            </a>
            <a
              href="#simulador"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 hover:text-purple-300 transition-colors"
            >
              Simulador en Vivo
            </a>
            <a
              href="#pwa"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 hover:text-purple-300 transition-colors"
            >
              Instalar App
            </a>
            <a
              href="#testimonios"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 hover:text-purple-300 transition-colors"
            >
              Opiniones
            </a>
          </div>

          <div className="pt-4 border-t border-purple-500/20 flex flex-col gap-3">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth('login');
              }}
              className="w-full py-2.5 text-sm font-medium text-center text-slate-200 bg-white/5 rounded-xl border border-white/10 hover:bg-white/10"
            >
              Iniciar sesión
            </button>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth('register');
              }}
              className="w-full py-2.5 text-sm font-semibold text-center text-white bg-gradient-to-r from-purple-600 to-indigo-600 rounded-xl shadow-lg shadow-purple-600/30"
            >
              Registrarse gratis
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
