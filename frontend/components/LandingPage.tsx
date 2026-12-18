'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Activity,
  ArrowRight,
  Bell,
  BrainCircuit,
  CheckCircle2,
  Database,
  ExternalLink,
  History,
  LayoutDashboard,
  Lightbulb,
  Menu,
  MessageSquareText,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/components/AuthProvider';
import styles from './LandingPage.module.css';

const features = [
  {
    title: 'Dashboard',
    description:
      'Central operational overview of active incidents, severity metrics, service health, and team activity.',
    icon: LayoutDashboard,
    accent: 'text-indigo-600 bg-indigo-50 border-indigo-200/70',
  },
  {
    title: 'Decision Memory',
    description:
      'Preserves the reasoning behind engineering decisions, rejected options, and outcomes so teams retrieve proven knowledge.',
    icon: Scale,
    accent: 'text-violet-600 bg-violet-50 border-violet-200/70',
  },
  {
    title: 'Team Chat',
    description:
      'Provides a shared space for grounded incident Q&A, team communication, and precedent-backed discussions.',
    icon: MessageSquareText,
    accent: 'text-sky-600 bg-sky-50 border-sky-200/70',
  },
  {
    title: 'Replay',
    description:
      'Allows teams to revisit previous incidents, event timelines, and accuracy benchmarks with and without memory.',
    icon: History,
    accent: 'text-emerald-600 bg-emerald-50 border-emerald-200/70',
  },
  {
    title: 'Insights',
    description:
      'Provides operational analytics, recurring root-cause patterns, riskiest services, and historical reliability trends.',
    icon: TrendingUp,
    accent: 'text-amber-600 bg-amber-50 border-amber-200/70',
  },
  {
    title: 'Hindsight Integration',
    description:
      'Powered by Hindsight for long-term AI memory retention, semantic recall, and contextual reflection across incidents.',
    icon: BrainCircuit,
    accent: 'text-purple-600 bg-purple-50 border-purple-200/70',
  },
];

const steps = [
  {
    step: '01',
    title: 'Capture',
    description: 'Collect relevant incident information, deploy context, and team discussions as events unfold.',
    icon: Activity,
  },
  {
    step: '02',
    title: 'Remember',
    description: 'Retain and organize useful engineering knowledge, fixes, and anti-patterns using Hindsight.',
    icon: Database,
  },
  {
    step: '03',
    title: 'Retrieve',
    description: 'Bring relevant historical context and past decisions into future investigations automatically.',
    icon: Sparkles,
  },
  {
    step: '04',
    title: 'Decide',
    description: 'Help on-call teams make faster, better-informed decisions without repeating known failures.',
    icon: Lightbulb,
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const githubUrl = process.env.NEXT_PUBLIC_GITHUB_URL;

  return (
    <div id="home" className={`${styles.landing} min-h-screen text-slate-900`}>
      {/* Public Navigation */}
      <header className={`${styles.header} sticky top-0 z-40 border-b border-indigo-100/80 bg-white/75 backdrop-blur-md`}>
        <div className={`${styles.headerInner} flex h-16 items-center justify-between`}>
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
              <BrainCircuit className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-base font-semibold tracking-tight text-slate-900">Precedent</span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">
                On-call memory
              </span>
            </span>
          </Link>

          <nav className={`${styles.desktopNav} hidden items-center gap-7 text-sm font-medium text-slate-600 lg:flex`} aria-label="Public navigation">
            <a href="#home" className={styles.navLink}>Home</a>
            <a href="#features" className={styles.navLink}>Features</a>
            <a href="#how-it-works" className={styles.navLink}>How It Works</a>
            <a href="#about" className={styles.navLink}>About</a>
          </nav>

          <div className={`${styles.headerActions} hidden items-center gap-3 lg:flex`}>
            {isAuthenticated ? (
              <Link href="/dashboard">
                <Button size="sm" variant="primary">Open Dashboard</Button>
              </Link>
            ) : (
              <Link href="/login">
                <Button size="sm" variant="secondary">Sign In</Button>
              </Link>
            )}
            <Link href="/demo">
              <Button
                size="sm"
                variant="primary"
                className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-700 hover:to-violet-700"
                leftIcon={<Sparkles className="h-3.5 w-3.5 text-white" />}
              >
                Explore Demo
              </Button>
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label="Toggle public menu"
            className={`${styles.menuButton} rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden`}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className={`${styles.mobileMenu} border-t border-slate-200 bg-white px-4 py-4 lg:hidden`}>
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
              <a href="#home" className={styles.navLink} onClick={() => setMobileMenuOpen(false)}>Home</a>
              <a href="#features" className={styles.navLink} onClick={() => setMobileMenuOpen(false)}>Features</a>
              <a href="#how-it-works" className={styles.navLink} onClick={() => setMobileMenuOpen(false)}>How It Works</a>
              <a href="#about" className={styles.navLink} onClick={() => setMobileMenuOpen(false)}>About</a>
              <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-3">
                <Link href={isAuthenticated ? '/dashboard' : '/login'} onClick={() => setMobileMenuOpen(false)}>
                  <Button size="sm" variant="secondary" className="w-full">
                    {isAuthenticated ? 'Open Dashboard' : 'Sign In'}
                  </Button>
                </Link>
                <Link href="/demo" onClick={() => setMobileMenuOpen(false)}>
                  <Button size="sm" variant="primary" className="w-full">Explore Demo</Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className={`${styles.hero} relative overflow-hidden`}>
        <Image
          className={styles.heroArtwork}
          src="/images/memory-network.svg"
          width={1600}
          height={900}
          sizes="100vw"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
        />
        <div className={`${styles.heroContent} relative z-10 text-center`}>
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1.5 text-xs font-semibold text-violet-700 shadow-xs">
            <Sparkles className="h-3.5 w-3.5" />
            AI-Powered Incident Knowledge &amp; Collaboration Platform
          </div>

          <h1 className={`${styles.heroTitle} mx-auto font-semibold tracking-tight text-slate-900`}>
            Why <span className={styles.remember}>remember</span>, when{' '}
            <span className={styles.precedent}>Precedent</span> is there?
          </h1>

          <p className={`${styles.subtitle} mx-auto text-slate-600`}>
            <span className="font-semibold text-violet-800">Precedent</span> turns past{' '}
            <span className="font-semibold text-violet-800">incidents</span> and team decisions into{' '}
            <span className="font-semibold text-violet-800">memory</span> your on-call team can search.
            <span className={styles.hindsight}>Hindsight</span>
          </p>

          <div className={`${styles.heroActions} flex items-center justify-center gap-3.5`}>
            <Link className={styles.actionLink} href={isAuthenticated ? '/dashboard' : '/login'}>
              <Button
                size="md"
                variant="primary"
                className={`${styles.heroButton} bg-gradient-to-r from-indigo-600 to-violet-600 px-6 shadow-md hover:from-indigo-700 hover:to-violet-700`}
              >
                {isAuthenticated ? 'Go to Dashboard' : 'Sign In'}
              </Button>
            </Link>
            <Link className={styles.actionLink} href="/demo">
              <Button
                size="md"
                variant="secondary"
                className={`${styles.heroButton} border-violet-200 bg-white px-6 text-violet-700 shadow-sm hover:bg-violet-50`}
                leftIcon={<Sparkles className="h-4 w-4 text-violet-600" />}
              >
                Explore Demo
              </Button>
            </Link>
            <a className={styles.actionLink} href="#how-it-works">
              <Button size="md" variant="ghost" className={styles.heroButton} rightIcon={<ArrowRight className={styles.learnArrow} />}>
                Learn More
              </Button>
            </a>
          </div>

          {/* Workflow Illustration: ALERT -> MEMORY -> DECISION */}
          <div className={`${styles.workflowCard} mt-14 rounded-3xl border border-indigo-100 bg-white/90 p-5 shadow-xl shadow-indigo-950/5 sm:p-8`}>
            <div className="mb-6 flex items-center justify-between border-b border-slate-100 pb-4 text-left">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <BrainCircuit className="h-4 w-4 text-violet-600" />
                Memory-Backed Incident Workflow
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                Powered by Hindsight
              </span>
            </div>

            <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
              {/* ALERT */}
              <div className={`${styles.workflowStep} rounded-2xl border border-rose-200/80 bg-rose-50/50 p-5 text-left`}>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                    <Bell className="h-3 w-3" />
                    ALERT
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">03:02 AM</span>
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  Checkout slows down at 3:02 AM.
                </p>
                <p className="mt-1.5 font-mono text-xs text-slate-600">
                  p99 latency &gt; 2,400ms · DB pool exhausted
                </p>
              </div>

              <div className="flex justify-center text-indigo-400">
                <ArrowRight className="h-5 w-5 rotate-90 lg:rotate-0" />
              </div>

              {/* MEMORY */}
              <div className={`${styles.workflowStep} rounded-2xl border-2 border-violet-300 bg-gradient-to-br from-violet-50 to-indigo-50/60 p-5 text-left shadow-sm`}>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    <BrainCircuit className="h-3 w-3" />
                    MEMORY
                  </span>
                  <span className="text-[11px] font-medium text-violet-700">Hindsight Recall</span>
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  Previous incidents and lessons recalled.
                </p>
                <p className="mt-1.5 text-xs text-slate-600">
                  Matched <span className="font-mono font-semibold text-violet-700">INC-001</span> &amp;{' '}
                  <span className="font-mono font-semibold text-violet-700">DEC-011</span>: pod restarts worsen connection storms.
                </p>
              </div>

              <div className="flex justify-center text-indigo-400">
                <ArrowRight className="h-5 w-5 rotate-90 lg:rotate-0" />
              </div>

              {/* DECISION */}
              <div className={`${styles.workflowStep} rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-5 text-left`}>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    DECISION
                  </span>
                  <span className="text-[11px] font-medium text-emerald-700">Verified Fix</span>
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  Act on what the team already knows.
                </p>
                <p className="mt-1.5 text-xs text-slate-600">
                  Apply connection pool cap &amp; retain resolution rationale for future responders.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Features Section */}
      <section id="features" className="border-t border-slate-200/70 bg-white py-20">
        <div className={styles.sectionContent}>
          <div className={`${styles.sectionIntro} text-center`}>
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">
              Platform Capabilities
            </span>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              Built for High-Stakes Incident Response
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Every module in Precedent connects live operational triage with institutional engineering memory.
            </p>
          </div>

          <div className={`${styles.featureGrid} mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3`}>
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className={`${styles.liftCard} group rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition-all duration-200 hover:border-indigo-200`}
                >
                  <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${feature.accent}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-slate-900 group-hover:text-indigo-700">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="border-t border-indigo-100 bg-gradient-to-b from-[#F5F3FF]/50 to-white py-20">
        <div className={styles.sectionContent}>
          <div className={`${styles.sectionIntro} text-center`}>
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-600">
              How It Works
            </span>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              From Incident Signal to Institutional Memory
            </h2>
          </div>

          <div className={`${styles.stepsGrid} mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4`}>
            {steps.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className={`${styles.liftCard} relative rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:border-violet-300`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-indigo-600">STEP {item.step}</span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About / CTA Banner */}
      <section id="about" className="border-t border-slate-200/70 bg-white py-16">
        <div className={`${styles.aboutCard} flex flex-col items-start justify-between gap-8 rounded-3xl border border-indigo-100 bg-gradient-to-r from-indigo-600 to-violet-600 p-8 text-white shadow-lg sm:p-12 lg:flex-row lg:items-center`}>
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
              <ShieldCheck className="h-3.5 w-3.5" />
              Enterprise-Ready Memory Architecture
            </div>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
              Building Memory-Backed Intelligence for Smarter Incident Response.
            </h2>
            <p className="mt-2 text-sm leading-6 text-indigo-100">
              In collaboration with Hindsight, Precedent keeps incident narratives, engineering decisions, and verified remediations searchable for every on-call responder.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/demo">
              <Button size="md" variant="secondary" className="bg-white text-indigo-700 hover:bg-indigo-50">
                Explore Demo
              </Button>
            </Link>
            <Link href="/login">
              <Button size="md" variant="secondary" className="border-white/40 bg-transparent text-white hover:bg-white/10">
                Employee Sign In
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-12">
        <div className={`${styles.footerContent} grid grid-cols-1 gap-8 md:grid-cols-4`}>
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <BrainCircuit className="h-4 w-4" />
              </span>
              <span className="text-base font-semibold text-slate-900">Precedent</span>
            </div>
            <p className="mt-3 max-w-md text-xs leading-5 text-slate-600">
              Incident-response and decision-memory platform that pairs active alerts with past outages, team discussions, and verified fixes.
            </p>
            <p className="mt-3 text-xs text-slate-500">
              AI memory retention and retrieval powered in collaboration with{' '}
              <span className="font-semibold text-violet-700">Hindsight</span>.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">Platform</h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              <li><a href="#features" className="hover:text-indigo-600">Features</a></li>
              <li><a href="#how-it-works" className="hover:text-indigo-600">How It Works</a></li>
              <li><Link href="/demo" className="hover:text-indigo-600">Interactive Demo</Link></li>
              <li><Link href="/login" className="hover:text-indigo-600">Employee Sign In</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">Project</h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              <li><a href="#about" className="hover:text-indigo-600">About Precedent</a></li>
              <li><Link href="/register" className="hover:text-indigo-600">Employee Registration</Link></li>
              {githubUrl && (
                <li>
                  <a
                    href={githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-indigo-600"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    GitHub Repository
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className={`${styles.footerContent} mt-10 flex flex-col items-center justify-between gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row`}>
          <p>&copy; {new Date().getFullYear()} Precedent. All rights reserved.</p>
          <p>Memory-Backed Incident Response &amp; Decision Intelligence</p>
        </div>
      </footer>
    </div>
  );
}
