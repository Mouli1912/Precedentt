'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BrainCircuit, Menu, X, ArrowRight } from 'lucide-react';
import { useAppContext } from '@/lib/app-context';

const LANDING_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'About', href: '#about' },
];

export const LandingNavbar: React.FC = () => {
  const router = useRouter();
  const { setDemoMode } = useAppContext();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleExploreDemo = () => {
    setDemoMode(true);
    setMobileOpen(false);
    router.push('/incidents');
  };

  return (
    <header className="sticky top-0 z-50 h-16 w-full bg-white/85 backdrop-blur-md border-b border-slate-200/80">
      <div className="w-full max-w-[1440px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        {/* Left: Extreme-left prominent logo & brand */}
        <Link
          href="#home"
          className="flex items-center gap-3 shrink-0 group focus-visible:outline-2 focus-visible:outline-[#6D28D9] rounded-lg py-1"
        >
          <div className="relative w-11 h-11 rounded-xl bg-gradient-to-br from-[#6D28D9] via-[#9333EA] to-[#2563EB] flex items-center justify-center text-white shadow-md shadow-purple-500/25 transition-transform duration-200 group-hover:scale-105">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-xl bg-gradient-to-br from-[#6D28D9] to-[#2563EB] blur-md opacity-35 -z-10"
            />
            <BrainCircuit className="w-6 h-6" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-bold text-[#111827] text-lg tracking-tight">
              Precedent
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B] mt-1">
              ON-CALL MEMORY
            </span>
          </div>
        </Link>

        {/* Center: Navigation links */}
        <nav
          aria-label="Primary landing navigation"
          className="hidden md:flex items-center gap-7"
        >
          {LANDING_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-[#64748B] hover:text-[#6D28D9] transition-colors"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right: Sign In & Explore Demo */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          <Link
            href="/login"
            className="px-4 py-2 rounded-lg text-sm font-semibold text-[#111827] border border-slate-300 bg-white hover:border-[#6D28D9]/50 hover:text-[#6D28D9] transition-all"
          >
            Sign In
          </Link>
          <button
            type="button"
            onClick={handleExploreDemo}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-[#6D28D9] to-[#9333EA] hover:from-[#5B21B6] hover:to-[#7E22CE] shadow-sm shadow-purple-500/20 hover:shadow-md transition-all cursor-pointer"
          >
            <span>Explore Demo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="md:hidden p-2 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-slate-100 transition-colors"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 py-4 shadow-lg space-y-3">
          <div className="flex flex-col gap-1">
            {LANDING_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 rounded-lg text-sm font-medium text-[#64748B] hover:text-[#6D28D9] hover:bg-purple-50/70 transition-colors"
              >
                {item.label}
              </a>
            ))}
          </div>
          <div className="pt-2 border-t border-slate-200 flex flex-col gap-2">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="w-full text-center px-4 py-2.5 rounded-lg text-sm font-semibold text-[#111827] border border-slate-300 bg-white"
            >
              Sign In
            </Link>
            <button
              type="button"
              onClick={handleExploreDemo}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-[#6D28D9] to-[#9333EA]"
            >
              <span>Explore Demo</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
