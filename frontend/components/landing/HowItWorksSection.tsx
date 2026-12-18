'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Radio, Database, SearchCheck, ShieldCheck } from 'lucide-react';
import clsx from 'clsx';

interface TimelineStep {
  step: string;
  title: string;
  description: string;
  side: 'left' | 'right';
  icon: React.ReactNode;
}

const STEPS: TimelineStep[] = [
  {
    step: 'STEP 01',
    title: 'Capture',
    description:
      'Collect relevant incident information, deploy context, and team discussions as events unfold.',
    side: 'left',
    icon: <Radio className="w-5 h-5 text-[#6D28D9]" />,
  },
  {
    step: 'STEP 02',
    title: 'Remember',
    description:
      'Retain and organize useful engineering knowledge, fixes, and anti-patterns using Hindsight.',
    side: 'right',
    icon: <Database className="w-5 h-5 text-[#2563EB]" />,
  },
  {
    step: 'STEP 03',
    title: 'Retrieve',
    description:
      'Bring relevant historical context and past decisions into future investigations automatically.',
    side: 'left',
    icon: <SearchCheck className="w-5 h-5 text-[#6D28D9]" />,
  },
  {
    step: 'STEP 04',
    title: 'Decide',
    description:
      'Help on-call teams make faster, better-informed decisions without repeating known failures.',
    side: 'right',
    icon: <ShieldCheck className="w-5 h-5 text-[#2563EB]" />,
  },
];

export const HowItWorksSection: React.FC = () => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="w-full py-20 lg:py-24 px-4 sm:px-6 lg:px-8 bg-[#F8FAFC] border-t border-slate-200/80"
    >
      <div className="max-w-[1160px] mx-auto">
        {/* Section Heading */}
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#6D28D9]">
            HOW IT WORKS
          </span>
          <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#111827]">
            From Incident Signal to Institutional Memory
          </h2>
        </div>

        {/* Centered Vertical Alternating Timeline */}
        <div className="relative">
          {/* Continuous Vertical Line: left-aligned on mobile, centered on md+ */}
          <div
            aria-hidden="true"
            className="absolute top-6 bottom-6 left-5 md:left-1/2 md:-translate-x-1/2 w-0.5 bg-slate-200 overflow-hidden rounded-full"
          >
            <div
              className={clsx(
                'w-full bg-gradient-to-b from-[#6D28D9] via-[#9333EA] to-[#2563EB] transition-all duration-1000 ease-out',
                visible ? 'h-full' : 'h-0'
              )}
            />
          </div>

          <div className="space-y-10 md:space-y-12">
            {STEPS.map((item, idx) => {
              const isLeft = item.side === 'left';
              return (
                <div
                  key={item.step}
                  className="relative grid grid-cols-1 md:grid-cols-2 items-center"
                >
                  {/* Central / Left Connection Point */}
                  <div
                    aria-hidden="true"
                    className={clsx(
                      'absolute left-5 md:left-1/2 -translate-x-1/2 z-10 w-4 h-4 rounded-full border-2 border-white shadow-md transition-all duration-500',
                      isLeft ? 'bg-[#6D28D9]' : 'bg-[#2563EB]',
                      visible
                        ? 'scale-100 ring-4 ring-purple-200/70'
                        : 'scale-75 opacity-0'
                    )}
                    style={{ transitionDelay: `${idx * 140}ms` }}
                  />

                  {/* Left Column */}
                  <div
                    className={clsx(
                      'pl-14 md:pl-0',
                      isLeft ? 'md:pr-12' : 'hidden md:block'
                    )}
                  >
                    {isLeft && (
                      <div className="relative">
                        {/* Horizontal connector on md+ */}
                        <span
                          aria-hidden="true"
                          className="hidden md:block absolute top-1/2 -right-12 w-12 h-0.5 bg-gradient-to-r from-purple-300 to-[#6D28D9]/70"
                        />
                        <TimelineCard
                          item={item}
                          visible={visible}
                          direction="left"
                          delayMs={idx * 140}
                        />
                      </div>
                    )}
                  </div>

                  {/* Right Column */}
                  <div
                    className={clsx(
                      'pl-14 md:pl-12',
                      !isLeft ? 'block' : 'hidden md:block'
                    )}
                  >
                    {!isLeft && (
                      <div className="relative">
                        {/* Horizontal connector on md+ */}
                        <span
                          aria-hidden="true"
                          className="hidden md:block absolute top-1/2 -left-12 w-12 h-0.5 bg-gradient-to-l from-blue-300 to-[#2563EB]/70"
                        />
                        <TimelineCard
                          item={item}
                          visible={visible}
                          direction="right"
                          delayMs={idx * 140}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

const TimelineCard: React.FC<{
  item: TimelineStep;
  visible: boolean;
  direction: 'left' | 'right';
  delayMs: number;
}> = ({ item, visible, direction, delayMs }) => (
  <article
    className={clsx(
      'bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md p-6 transition-all duration-700',
      visible
        ? 'opacity-100 translate-x-0'
        : direction === 'left'
          ? 'opacity-0 -translate-x-6'
          : 'opacity-0 translate-x-6'
    )}
    style={{ transitionDelay: `${delayMs}ms` }}
  >
    <div className="flex items-center gap-3 mb-3">
      <div className="w-10 h-10 rounded-xl bg-[#F3E8FF]/80 border border-purple-200/70 flex items-center justify-center shrink-0">
        {item.icon}
      </div>
      <div>
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#6D28D9]">
          {item.step}
        </span>
        <h3 className="text-lg font-bold text-[#111827] leading-tight">
          {item.title}
        </h3>
      </div>
    </div>
    <p className="text-sm text-[#64748B] leading-relaxed">{item.description}</p>
  </article>
);
