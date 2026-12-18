'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  BrainCircuit,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  ArrowDown,
} from 'lucide-react';
import clsx from 'clsx';

export const WorkflowStickySection: React.FC = () => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [activeStage, setActiveStage] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);

    let rafId = 0;
    const updateStageFromScroll = () => {
      rafId = 0;
      if (!wrapperRef.current) return;
      const rect = wrapperRef.current.getBoundingClientRect();
      const scrollable = Math.max(rect.height - window.innerHeight, 1);
      const progress = Math.min(Math.max(-rect.top / scrollable, 0), 1);

      if (progress < 0.34) {
        setActiveStage(0);
      } else if (progress < 0.68) {
        setActiveStage(1);
      } else {
        setActiveStage(2);
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateStageFromScroll);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    updateStageFromScroll();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section
      id="workflow"
      ref={wrapperRef}
      className="relative w-full bg-[#F8FAFC] px-4 sm:px-6 lg:px-8 py-12 md:py-16 md:min-h-[180vh]"
    >
      <div className="md:sticky md:top-20 z-20 w-full max-w-[1500px] mx-auto">
        <div
          className={clsx(
            'rounded-3xl bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-xl shadow-slate-900/5 p-6 sm:p-8 lg:p-10 transition-all duration-700',
            inView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
          )}
        >
          {/* Top Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-6 mb-7 border-b border-slate-200/80">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#F3E8FF] border border-purple-200 flex items-center justify-center text-[#6D28D9]">
                <BrainCircuit className="w-4 h-4" />
              </div>
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-[0.12em] text-[#111827]">
                MEMORY-BACKED INCIDENT WORKFLOW
              </h2>
            </div>

            <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1 rounded-full text-xs font-semibold bg-[#F3E8FF] text-[#6D28D9] border border-purple-200">
              <Sparkles className="w-3.5 h-3.5 text-[#9333EA]" />
              Powered by Hindsight
            </span>
          </div>

          {/* 3 Workflow Cards with Arrows */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr_auto_1fr] gap-4 lg:gap-5 items-stretch">
            {/* Card 1 - ALERT */}
            <div
              className={clsx(
                'rounded-2xl border p-6 flex flex-col justify-between transition-all duration-500',
                'bg-[#FFF1F2] border-rose-200/90',
                inView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4',
                activeStage === 0
                  ? 'ring-2 ring-rose-400/70 shadow-md'
                  : 'opacity-90'
              )}
              style={{ transitionDelay: '80ms' }}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-700">
                    <AlertCircle className="w-3.5 h-3.5" />
                    ALERT
                  </span>
                  <span className="text-[11px] font-mono font-semibold text-rose-700 bg-white/80 px-2 py-0.5 rounded-full border border-rose-200">
                    03:02 AM
                  </span>
                </div>
                <h3 className="text-lg font-bold text-[#111827] leading-snug">
                  Checkout slows down at 3:02 AM.
                </h3>
                <p className="mt-2.5 text-sm text-[#64748B] leading-relaxed font-mono">
                  p99 latency &gt; 2,400ms · DB pool exhausted.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-rose-200/70 flex items-center gap-2 text-xs font-medium text-rose-700">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                Incoming production signal
              </div>
            </div>

            {/* Arrow 1 */}
            <div className="flex items-center justify-center py-1 lg:py-0">
              <div
                className={clsx(
                  'w-9 h-9 rounded-full border flex items-center justify-center transition-all duration-300',
                  activeStage >= 1
                    ? 'bg-[#F3E8FF] border-purple-300 text-[#6D28D9] shadow-sm scale-105'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                )}
              >
                <ArrowRight className="w-4 h-4 hidden lg:block" />
                <ArrowDown className="w-4 h-4 lg:hidden" />
              </div>
            </div>

            {/* Card 2 - MEMORY */}
            <div
              className={clsx(
                'rounded-2xl border p-6 flex flex-col justify-between transition-all duration-500',
                'bg-[#F5F3FF] border-purple-200/90',
                inView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4',
                activeStage === 1
                  ? 'ring-2 ring-[#6D28D9]/70 shadow-md'
                  : 'opacity-90'
              )}
              style={{ transitionDelay: '220ms' }}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
                    <BrainCircuit className="w-3.5 h-3.5" />
                    MEMORY
                  </span>
                  <span className="text-[11px] font-semibold text-[#6D28D9] bg-white/85 px-2.5 py-0.5 rounded-full border border-purple-200">
                    Hindsight Recall
                  </span>
                </div>
                <h3 className="text-lg font-bold text-[#111827] leading-snug">
                  Previous incidents and lessons recalled.
                </h3>
                <p className="mt-2.5 text-sm text-[#64748B] leading-relaxed">
                  Matched <span className="font-mono font-semibold text-[#6D28D9]">INC-001</span> &amp;{' '}
                  <span className="font-mono font-semibold text-[#6D28D9]">DEC-011</span>: pod restarts worsen connection storms.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-purple-200/70 flex items-center gap-2 text-xs font-medium text-[#6D28D9]">
                <Sparkles className="w-3.5 h-3.5" />
                Institutional precedent surfaced
              </div>
            </div>

            {/* Arrow 2 */}
            <div className="flex items-center justify-center py-1 lg:py-0">
              <div
                className={clsx(
                  'w-9 h-9 rounded-full border flex items-center justify-center transition-all duration-300',
                  activeStage >= 2
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700 shadow-sm scale-105'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                )}
              >
                <ArrowRight className="w-4 h-4 hidden lg:block" />
                <ArrowDown className="w-4 h-4 lg:hidden" />
              </div>
            </div>

            {/* Card 3 - DECISION */}
            <div
              className={clsx(
                'rounded-2xl border p-6 flex flex-col justify-between transition-all duration-500',
                'bg-[#ECFDF5] border-emerald-200/90',
                inView ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4',
                activeStage === 2
                  ? 'ring-2 ring-emerald-500/70 shadow-md'
                  : 'opacity-90'
              )}
              style={{ transitionDelay: '360ms' }}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    DECISION
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-700 bg-white/85 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    Verified Fix
                  </span>
                </div>
                <h3 className="text-lg font-bold text-[#111827] leading-snug">
                  Act on what the team already knows.
                </h3>
                <p className="mt-2.5 text-sm text-[#64748B] leading-relaxed">
                  Apply connection pool cap &amp; retain resolution rationale for future responders.
                </p>
              </div>
              <div className="mt-5 pt-3 border-t border-emerald-200/70 flex items-center gap-2 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Resolution retained in memory
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
