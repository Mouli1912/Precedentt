'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BrainCircuit, ArrowRight } from 'lucide-react';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { LandingHero } from '@/components/landing/LandingHero';
import { WorkflowStickySection } from '@/components/landing/WorkflowStickySection';
import { HowItWorksSection } from '@/components/landing/HowItWorksSection';
import { FeaturesSection } from '@/components/landing/FeaturesSection';
import { useAppContext } from '@/lib/app-context';

export default function LandingPage() {
  const router = useRouter();
  const { setDemoMode } = useAppContext();

  const handleExploreDemo = () => {
    setDemoMode(true);
    router.push('/incidents');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#111827]">
      <LandingNavbar />

      <main className="flex-1">
        <LandingHero />
        <WorkflowStickySection />
        <HowItWorksSection />
        <FeaturesSection />

        {/* About / Footer */}
        <footer
          id="about"
          className="w-full py-14 px-4 sm:px-6 lg:px-8 bg-[#F8FAFC] border-t border-slate-200/80"
        >
          <div className="max-w-[1200px] mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#6D28D9] to-[#2563EB] flex items-center justify-center text-white">
                <BrainCircuit className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-[#111827] text-sm">
                  Precedent · On-Call Memory
                </div>
                <p className="text-xs text-[#64748B]">
                  Powered by Hindsight — turning outages and team decisions into searchable institutional memory.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="px-4 py-2 rounded-lg text-xs font-semibold text-[#111827] border border-slate-300 bg-white hover:border-[#6D28D9]/50 hover:text-[#6D28D9] transition-colors"
              >
                Sign In
              </Link>
              <button
                type="button"
                onClick={handleExploreDemo}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-[#6D28D9] to-[#9333EA] hover:from-[#5B21B6] hover:to-[#7E22CE] transition-colors cursor-pointer"
              >
                <span>Explore Demo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
