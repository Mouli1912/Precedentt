'use client';

import React from 'react';
import {
  LayoutDashboard,
  Scale,
  MessageSquare,
  History,
  LineChart,
  BrainCircuit,
} from 'lucide-react';

const CAPABILITIES = [
  {
    title: 'Dashboard',
    description:
      'Real-time incident triage queue with severity tracking, deploy correlation, and grounded hypotheses.',
    icon: <LayoutDashboard className="w-5 h-5 text-[#6D28D9]" />,
  },
  {
    title: 'Decision Memory',
    description:
      'Record architectural choices, rejected options, and outcomes so future responders never repeat mistakes.',
    icon: <Scale className="w-5 h-5 text-[#6D28D9]" />,
  },
  {
    title: 'Team Chat',
    description:
      'Capture responder discussions and resolution rationale directly alongside active incident timelines.',
    icon: <MessageSquare className="w-5 h-5 text-[#6D28D9]" />,
  },
  {
    title: 'Replay',
    description:
      'Empirical learning curves comparing Memory ON vs. baseline accuracy across successive outages.',
    icon: <History className="w-5 h-5 text-[#6D28D9]" />,
  },
  {
    title: 'Insights',
    description:
      'Weekly reliability briefs and natural-language memory recall across past post-mortems and fixes.',
    icon: <LineChart className="w-5 h-5 text-[#6D28D9]" />,
  },
  {
    title: 'Hindsight Integration',
    description:
      'Semantic retain, recall, and reflect powered by a unified Hindsight bank for incidents and decisions.',
    icon: <BrainCircuit className="w-5 h-5 text-[#6D28D9]" />,
  },
];

export const FeaturesSection: React.FC = () => {
  return (
    <section
      id="features"
      className="w-full py-20 lg:py-24 px-4 sm:px-6 lg:px-8 bg-white border-t border-slate-200/80"
    >
      <div className="max-w-[1200px] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#6D28D9]">
            FEATURES
          </span>
          <h2 className="mt-3 text-3xl sm:text-4xl font-bold tracking-tight text-[#111827]">
            Built for High-Stakes Incident Response
          </h2>
          <p className="mt-3 text-base text-[#64748B]">
            Every capability is designed to turn operational history into fast, trustworthy guidance when production is on the line.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {CAPABILITIES.map((cap) => (
            <div
              key={cap.title}
              className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-xs hover:shadow-md hover:border-purple-200 transition-all"
            >
              <div className="w-10 h-10 rounded-xl bg-[#F3E8FF] border border-purple-200/80 flex items-center justify-center mb-4">
                {cap.icon}
              </div>
              <h3 className="text-base font-bold text-[#111827]">{cap.title}</h3>
              <p className="mt-2 text-sm text-[#64748B] leading-relaxed">
                {cap.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
