'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Sparkles,
  BrainCircuit,
  Database,
  GitBranch,
  ShieldCheck,
  Activity,
} from 'lucide-react';
import { useAppContext } from '@/lib/app-context';

export const LandingHero: React.FC = () => {
  const router = useRouter();
  const { setDemoMode } = useAppContext();

  const handleExploreDemo = () => {
    setDemoMode(true);
    router.push('/incidents');
  };

  return (
    <section
      id="home"
      className="relative min-h-[calc(100vh-4rem)] w-full overflow-hidden flex items-center"
      style={{
        background:
          'linear-gradient(135deg, #E0F2FE 0%, #EEF2FF 48%, #F3E8FF 100%)',
      }}
    >
      {/* Subtle Background Network / Node SVG Pattern */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* Soft ambient glows */}
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#2563EB]/10 blur-3xl animate-pulse-glow" />
        <div className="absolute -bottom-24 right-10 w-[28rem] h-[28rem] rounded-full bg-[#9333EA]/12 blur-3xl animate-pulse-glow" />

        {/* Faint interconnected neural mesh */}
        <svg
          className="absolute inset-0 w-full h-full opacity-40"
          viewBox="0 0 1440 820"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="meshGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.32" />
            </linearGradient>
          </defs>
          <g stroke="url(#meshGrad)" strokeWidth="1.2">
            <line x1="90" y1="140" x2="290" y2="230" />
            <line x1="290" y1="230" x2="180" y2="450" />
            <line x1="180" y1="450" x2="410" y2="590" />
            <line x1="290" y1="230" x2="520" y2="120" />
            <line x1="1080" y1="120" x2="1290" y2="240" />
            <line x1="1290" y1="240" x2="1170" y2="470" />
            <line x1="1170" y1="470" x2="1340" y2="650" />
            <line
              x1="410"
              y1="590"
              x2="860"
              y2="680"
              strokeDasharray="6 6"
              className="animate-dash-flow"
            />
            <line
              x1="860"
              y1="680"
              x2="1170"
              y2="470"
              strokeDasharray="6 6"
              className="animate-dash-flow"
            />
          </g>
          {[
            [90, 140, 4],
            [290, 230, 5],
            [180, 450, 4],
            [410, 590, 4.5],
            [520, 120, 3.5],
            [1080, 120, 4],
            [1290, 240, 5],
            [1170, 470, 4.5],
            [1340, 650, 4],
            [860, 680, 4],
          ].map(([cx, cy, r], i) => (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              fill={i % 2 === 0 ? '#6D28D9' : '#2563EB'}
              fillOpacity="0.35"
            />
          ))}
        </svg>
      </div>

      {/* Hero Inner Container */}
      <div className="relative z-10 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Left / Center Primary Copy */}
          <div className="lg:col-span-7 text-center lg:text-left flex flex-col items-center lg:items-start">
            {/* Pill Badge */}
            <div className="animate-fade-up inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/85 backdrop-blur-sm border border-purple-200/90 shadow-xs text-xs font-semibold text-[#6D28D9]">
              <Sparkles className="w-3.5 h-3.5 text-[#9333EA]" />
              <span>AI-Powered Incident Knowledge &amp; Collaboration Platform</span>
            </div>

            {/* Serif Headline */}
            <h1 className="animate-fade-up-delay-1 font-serif-display mt-5 text-4xl sm:text-5xl xl:text-[3.75rem] font-bold tracking-tight text-[#111827] leading-[1.12] max-w-2xl">
              Why{' '}
              <span className="bg-gradient-to-r from-[#6D28D9] via-[#9333EA] to-[#2563EB] bg-clip-text text-transparent">
                remember
              </span>
              , when{' '}
              <span className="relative inline-block">
                <span className="bg-gradient-to-r from-[#6D28D9] via-[#9333EA] to-[#2563EB] bg-clip-text text-transparent">
                  Precedent
                </span>
                <span
                  aria-hidden="true"
                  className="absolute left-0 right-0 -bottom-1 h-1 rounded-full bg-gradient-to-r from-[#6D28D9] via-[#9333EA] to-[#2563EB]"
                />
              </span>{' '}
              is there?
            </h1>

            {/* Description with highlighted keywords */}
            <p className="animate-fade-up-delay-2 mt-6 text-base sm:text-lg text-[#64748B] leading-relaxed max-w-xl">
              <strong className="font-semibold text-[#6D28D9]">Precedent</strong>{' '}
              turns past{' '}
              <strong className="font-semibold text-[#6D28D9]">incidents</strong>{' '}
              and team decisions into{' '}
              <strong className="font-semibold text-[#9333EA]">memory</strong>{' '}
              your on-call team can search.
            </p>

            {/* Call-to-Action Buttons */}
            <div className="animate-fade-up-delay-3 mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-3.5 w-full sm:w-auto">
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#6D28D9] to-[#9333EA] hover:from-[#5B21B6] hover:to-[#7E22CE] shadow-md shadow-purple-500/25 hover:-translate-y-0.5 transition-all"
              >
                <span>Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={handleExploreDemo}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-[#6D28D9] bg-white border border-purple-200 shadow-sm hover:shadow-md hover:border-[#6D28D9]/40 hover:-translate-y-0.5 transition-all cursor-pointer"
              >
                <span>Explore Demo</span>
              </button>

              <a
                href="#workflow"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-[#111827] hover:text-[#6D28D9] transition-colors"
              >
                <span>Learn More</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Right: AI Knowledge Graph & Organizational Memory Illustration */}
          <div className="lg:col-span-5 hidden sm:flex justify-center">
            <div className="relative w-full max-w-[460px] aspect-square flex items-center justify-center">
              {/* Outer glass ring */}
              <div className="relative w-full h-full rounded-3xl bg-white/55 backdrop-blur-md border border-white/80 shadow-xl shadow-purple-900/10 p-6 flex items-center justify-center overflow-hidden">
                {/* Connected Knowledge Graph SVG */}
                <svg
                  viewBox="0 0 400 400"
                  className="w-full h-full"
                  fill="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="nodeLine" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#2563EB" stopOpacity="0.45" />
                    </linearGradient>
                  </defs>

                  {/* Orbit rings */}
                  <circle
                    cx="200"
                    cy="200"
                    r="138"
                    stroke="#6D28D9"
                    strokeOpacity="0.12"
                    strokeDasharray="4 6"
                  />
                  <circle
                    cx="200"
                    cy="200"
                    r="86"
                    stroke="#2563EB"
                    strokeOpacity="0.15"
                  />

                  {/* Connecting edges */}
                  <g stroke="url(#nodeLine)" strokeWidth="2">
                    <line x1="200" y1="200" x2="92" y2="104" />
                    <line x1="200" y1="200" x2="312" y2="108" />
                    <line x1="200" y1="200" x2="88" y2="292" />
                    <line x1="200" y1="200" x2="314" y2="290" />
                    <line
                      x1="92"
                      y1="104"
                      x2="312"
                      y2="108"
                      strokeDasharray="5 5"
                      className="animate-dash-flow"
                    />
                    <line
                      x1="88"
                      y1="292"
                      x2="314"
                      y2="290"
                      strokeDasharray="5 5"
                      className="animate-dash-flow"
                    />
                  </g>

                  {/* Subtle satellite nodes */}
                  <circle cx="92" cy="104" r="8" fill="#EF4444" fillOpacity="0.85" />
                  <circle cx="312" cy="108" r="8" fill="#2563EB" fillOpacity="0.85" />
                  <circle cx="88" cy="292" r="8" fill="#9333EA" fillOpacity="0.85" />
                  <circle cx="314" cy="290" r="8" fill="#16A34A" fillOpacity="0.85" />
                </svg>

                {/* Center AI Memory Core */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-[#6D28D9] to-[#2563EB] text-white flex items-center justify-center shadow-lg shadow-purple-600/30 animate-float-slow">
                    <BrainCircuit className="w-10 h-10" />
                  </div>
                </div>

                {/* Floating Glass Node Cards */}
                <div className="absolute top-6 left-6 bg-white/90 backdrop-blur-sm border border-rose-200 rounded-xl px-3 py-2 shadow-sm flex items-center gap-2 animate-float-slow">
                  <Activity className="w-4 h-4 text-rose-600 shrink-0" />
                  <div className="text-[11px] leading-tight">
                    <div className="font-semibold text-[#111827]">INC-031</div>
                    <div className="text-[#64748B]">p99 Latency Spike</div>
                  </div>
                </div>

                <div className="absolute top-6 right-6 bg-white/90 backdrop-blur-sm border border-blue-200 rounded-xl px-3 py-2 shadow-sm flex items-center gap-2 animate-float-slower">
                  <Database className="w-4 h-4 text-[#2563EB] shrink-0" />
                  <div className="text-[11px] leading-tight">
                    <div className="font-semibold text-[#111827]">Hindsight</div>
                    <div className="text-[#64748B]">96% Recall Match</div>
                  </div>
                </div>

                <div className="absolute bottom-6 left-6 bg-white/90 backdrop-blur-sm border border-purple-200 rounded-xl px-3 py-2 shadow-sm flex items-center gap-2 animate-float-slower">
                  <GitBranch className="w-4 h-4 text-[#6D28D9] shrink-0" />
                  <div className="text-[11px] leading-tight">
                    <div className="font-semibold text-[#111827]">DEC-011</div>
                    <div className="text-[#64748B]">Pool Cap Decision</div>
                  </div>
                </div>

                <div className="absolute bottom-6 right-6 bg-white/90 backdrop-blur-sm border border-emerald-200 rounded-xl px-3 py-2 shadow-sm flex items-center gap-2 animate-float-slow">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <div className="text-[11px] leading-tight">
                    <div className="font-semibold text-[#111827]">Verified Fix</div>
                    <div className="text-[#64748B]">Avoided Repeat</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
