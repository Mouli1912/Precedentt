'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import clsx from 'clsx';
import {
  Activity,
  Bell,
  BrainCircuit,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  RotateCcw,
  Search,
  Scale,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { listIncidents } from '@/lib/api';
import type { Incident } from '@/lib/types';
import { useDemoMode } from '@/components/demo-mode-context';
import { useAuth } from '@/components/AuthProvider';

const PUBLIC_NAV_ROUTES = new Set([
  '/',
  '/login',
  '/register',
  '/signup',
  '/forgot-password',
  '/reset-password',
]);

const mainItems = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard },
  { label: 'Incidents', href: '/incidents', icon: Activity },
  { label: 'Assistant', href: '/decisions', icon: BrainCircuit },
  { label: 'Decision Memory', href: '/decision-memory', icon: Scale },
];

const workflowItems = [
  { label: 'Team Chat', href: '/chat', icon: MessageSquareText },
  { label: 'Replay', href: '/replay', icon: LifeBuoy },
  { label: 'Insights', href: '/insights', icon: Activity },
];

interface NavigationProps {
  children: React.ReactNode;
}

interface SearchResult {
  label: string;
  detail: string;
  href: string;
}

export const Navigation: React.FC<NavigationProps> = ({ children }) => {
  const pathname = usePathname();
  const router = useRouter();
  const { isDemo, resetKey, resetDemo, exitDemo } = useDemoMode();
  const { employee, signOut } = useAuth();
  const searchRef = useRef<HTMLInputElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [incidents, setIncidents] = useState<Incident[]>([]);

  useEffect(() => {
    const savedCollapsed = window.localStorage.getItem('precedent-sidebar-collapsed') === 'true';
    const savedTheme = window.localStorage.getItem('precedent-theme');
    const initialDark =
      savedTheme === 'dark' ||
      (savedTheme === null && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', initialDark);
    const frame = window.requestAnimationFrame(() => {
      setCollapsed(savedCollapsed);
      setDarkMode(initialDark);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
        setSearchOpen(true);
      }
      if (event.key === 'Escape') {
        setSearchOpen(false);
        setNotificationsOpen(false);
        setProfileOpen(false);
        setAvatarOpen(false);
        setTeamOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      listIncidents()
        .then((items) => {
          if (active) setIncidents(items);
        })
        .catch((error: unknown) => {
          console.error('Failed to search incidents', error);
          if (active) setIncidents([]);
        });
    }, 160);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const dashboardHref = isDemo ? '/demo' : '/dashboard';
  const resolvedMainItems = useMemo(
    () => mainItems.map((item) => (item.href === '/' ? { ...item, href: dashboardHref } : item)),
    [dashboardHref]
  );

  const searchResults = useMemo<SearchResult[]>(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    const pages = [...resolvedMainItems, ...workflowItems]
      .filter((item) => item.label.toLowerCase().includes(query))
      .map((item) => ({ label: item.label, detail: 'Go to page', href: item.href }));
    const matchingIncidents = incidents
      .filter((incident) =>
        [incident.id, incident.title, incident.service, incident.signature]
          .some((value) => value.toLowerCase().includes(query))
      )
      .slice(0, 5)
      .map((incident) => ({
        label: `${incident.id} · ${incident.title}`,
        detail: `${incident.service} · ${incident.severity.toUpperCase()}`,
        href: `/incidents/${incident.id}`,
      }));
    return [...matchingIncidents, ...pages].slice(0, 7);
  }, [incidents, resolvedMainItems, searchQuery]);

  const isActive = (href: string) => {
    if (href === '/dashboard' || href === '/demo') {
      return pathname === '/dashboard' || pathname === '/demo';
    }
    if (href === '/incidents') return pathname.startsWith('/incidents');
    return pathname.startsWith(href);
  };

  const navigate = (href: string) => {
    setSearchOpen(false);
    setSearchQuery('');
    setMobileOpen(false);
    router.push(href);
  };

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle('dark', next);
    window.localStorage.setItem('precedent-theme', next ? 'dark' : 'light');
  };

  const renderNavItem = (item: (typeof mainItems)[number]) => {
    const Icon = item.icon;
    const active = isActive(item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileOpen(false)}
        aria-current={active ? 'page' : undefined}
        title={collapsed ? item.label : undefined}
        className={clsx(
          'group flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
          collapsed && 'lg:justify-center lg:px-0',
          active
            ? 'bg-primary-soft text-primary'
            : 'text-text-muted hover:bg-surface hover:text-text'
        )}
      >
        <Icon className={clsx('h-[18px] w-[18px] shrink-0', active && 'text-primary')} />
        <span className={clsx('truncate', collapsed && 'lg:hidden')}>{item.label}</span>
      </Link>
    );
  };

  if (PUBLIC_NAV_ROUTES.has(pathname)) return <>{children}</>;

  const displayName = isDemo ? 'Demo Operator' : employee?.full_name || 'Employee';
  const displayEmail = isDemo ? 'demo@precedent.local' : employee?.email || '';
  const displayRole = isDemo ? 'Isolated Demo' : employee?.role || 'Authorized Employee';
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'PR';

  return (
    <div key={resetKey} className="flex min-h-screen w-full">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/35 lg:hidden"
        />
      )}

      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border bg-surface-muted transition-[width,transform] duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        )}
      >
        <div className={clsx('flex h-16 shrink-0 items-center border-b border-border px-4', collapsed && 'lg:justify-center lg:px-0')}>
          <Link
            href={dashboardHref}
            aria-label="Precedent dashboard"
            className="flex min-w-0 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-primary"
            onClick={() => setMobileOpen(false)}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
              <BrainCircuit className="h-[18px] w-[18px]" />
            </span>
            <span className={clsx('min-w-0', collapsed && 'lg:hidden')}>
              <span className="block truncate text-[15px] font-semibold tracking-tight text-text">Precedent</span>
              <span className="block text-[10px] uppercase tracking-[0.16em] text-text-muted">On-call memory</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="ml-auto rounded-md p-1.5 text-text-muted hover:bg-surface hover:text-text lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Main navigation">
          <div className="space-y-1">
            <p className={clsx('px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-text-faint', collapsed && 'lg:hidden')}>
              Main
            </p>
            {resolvedMainItems.map((item) => renderNavItem(item))}
          </div>
          <div className="space-y-1">
            <p className={clsx('px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-text-faint', collapsed && 'lg:hidden')}>
              Workflow
            </p>
            {workflowItems.map((item) => renderNavItem(item))}
          </div>
        </nav>

        <div className="relative space-y-1 border-t border-border px-3 py-3">
          {teamOpen && (
            <div className={clsx(
              'absolute bottom-16 left-3 right-3 z-20 rounded-xl border border-border bg-surface p-3 shadow-lg',
              collapsed && 'lg:left-[84px] lg:right-auto lg:w-64'
            )}>
              <p className="text-sm font-semibold text-text">Platform SRE</p>
              <p className="mt-1 text-xs text-text-muted">Primary on-call · Alex Chen</p>
              <div className="mt-3 flex items-center gap-2 text-xs text-success">
                <span className="h-2 w-2 rounded-full bg-success" />
                Team is on call
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setTeamOpen((open) => !open)}
            title={collapsed ? 'Team' : undefined}
            className={clsx('flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-text-muted hover:bg-surface hover:text-text', collapsed && 'lg:justify-center lg:px-0')}
          >
            <Users className="h-[18px] w-[18px] shrink-0" />
            <span className={clsx('flex-1 text-left', collapsed && 'lg:hidden')}>Team</span>
            <ChevronDown className={clsx('h-3.5 w-3.5', collapsed && 'lg:hidden')} />
          </button>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-pressed={darkMode}
            title={collapsed ? (darkMode ? 'Light mode' : 'Dark mode') : undefined}
            className={clsx('flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-text-muted hover:bg-surface hover:text-text', collapsed && 'lg:justify-center lg:px-0')}
          >
            {darkMode ? <Sun className="h-[18px] w-[18px] shrink-0" /> : <Moon className="h-[18px] w-[18px] shrink-0" />}
            <span className={clsx('flex-1 text-left', collapsed && 'lg:hidden')}>Dark mode</span>
          </button>
          <button
            type="button"
            onClick={() => setProfileOpen((open) => !open)}
            title={collapsed ? 'Profile' : undefined}
            className={clsx('flex h-12 w-full items-center gap-3 rounded-lg px-2.5 text-left hover:bg-surface', collapsed && 'lg:justify-center lg:px-0')}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">{initials}</span>
            <span className={clsx('min-w-0 flex-1', collapsed && 'lg:hidden')}>
              <span className="block truncate text-xs font-semibold text-text">{displayName}</span>
              <span className="block truncate text-[10px] text-text-muted">{displayRole}</span>
            </span>
            <ChevronDown className={clsx('h-3.5 w-3.5 text-text-muted', collapsed && 'lg:hidden')} />
          </button>
          {profileOpen && (
            <div className={clsx(
              'absolute bottom-3 left-[calc(100%+8px)] z-20 w-60 rounded-xl border border-border bg-surface p-3 shadow-lg',
              !collapsed && 'lg:bottom-16 lg:left-3'
            )}>
              <p className="text-sm font-semibold text-text">{displayName}</p>
              <p className="text-xs text-text-muted">{displayEmail}</p>
              <div className="my-3 border-t border-border" />
              {!isDemo && (
                <Link
                  href="/profile"
                  onClick={() => setProfileOpen(false)}
                  className="block rounded-md px-2 py-1.5 text-xs text-text-muted hover:bg-surface-muted"
                >
                  Profile
                </Link>
              )}
              {isDemo ? (
                <button type="button" onClick={() => { setProfileOpen(false); exitDemo(); }} className="w-full rounded-md px-2 py-1.5 text-left text-xs text-text-muted hover:bg-surface-muted">
                  Exit Demo
                </button>
              ) : (
                <button type="button" onClick={() => { setProfileOpen(false); void signOut(); }} className="w-full rounded-md px-2 py-1.5 text-left text-xs text-text-muted hover:bg-surface-muted">
                  Sign Out
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((value) => {
              const next = !value;
              window.localStorage.setItem('precedent-sidebar-collapsed', String(next));
              return next;
            })}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="absolute -right-3 top-5 hidden h-6 w-6 items-center justify-center rounded-full border border-border bg-surface text-text-muted shadow-sm hover:text-text lg:flex"
          >
            {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
            className="rounded-lg border border-border p-2 text-text-muted hover:bg-surface-muted hover:text-text lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="relative w-full max-w-xl">
            <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-text-faint">
              <Search className="h-4 w-4" />
            </div>
            <input
              ref={searchRef}
              type="search"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && searchResults[0]) {
                  event.preventDefault();
                  navigate(searchResults[0].href);
                }
              }}
              placeholder="Search incidents, services, or pages..."
              aria-label="Search incidents and pages"
              role="combobox"
              aria-autocomplete="list"
              aria-controls="global-search-results"
              aria-expanded={searchOpen && searchQuery.length > 0}
              className="h-10 w-full rounded-lg border border-border bg-surface-muted pl-9 pr-20 text-sm text-text outline-none placeholder:text-text-faint focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
            <span className="pointer-events-none absolute inset-y-0 right-2 hidden items-center text-[10px] text-text-faint sm:flex">
              Ctrl/Cmd K
            </span>
            {searchOpen && searchQuery && (
              <div
                id="global-search-results"
                role="listbox"
                className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-xl border border-border bg-surface shadow-xl"
              >
                {searchResults.length ? searchResults.map((result) => (
                  <button
                    key={`${result.href}-${result.label}`}
                    type="button"
                    role="option"
                    aria-selected="false"
                    onClick={() => navigate(result.href)}
                    className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-surface-muted"
                  >
                    <span className="min-w-0 truncate text-sm font-medium text-text">{result.label}</span>
                    <span className="shrink-0 text-xs text-text-muted">{result.detail}</span>
                  </button>
                )) : (
                  <p role="option" aria-selected="false" className="px-4 py-3 text-sm text-text-muted">No matching incidents or pages.</p>
                )}
              </div>
            )}
          </div>
          {searchOpen && (
            <button type="button" aria-label="Close search suggestions" onClick={() => setSearchOpen(false)} className="fixed inset-0 z-20 cursor-default" />
          )}

          <div className="ml-auto flex shrink-0 items-center gap-2">
            {isDemo && (
              <>
                <span className="inline-flex items-center rounded-full border border-memory/20 bg-memory-soft px-1.5 py-1 text-[9px] font-bold tracking-wider text-memory sm:px-2.5 sm:text-[10px]">
                  DEMO MODE
                </span>
                <button
                  type="button"
                  onClick={resetDemo}
                  aria-label="Reset demo data"
                  title="Reset demo data"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-2 text-xs font-medium text-text-muted hover:bg-surface-muted hover:text-text"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Reset</span>
                </button>
                <button
                  type="button"
                  onClick={exitDemo}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-surface-muted px-2.5 text-xs font-medium text-text hover:bg-border"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Exit Demo
                </button>
              </>
            )}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((open) => !open)}
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                className="relative rounded-lg p-2 text-text-muted hover:bg-surface-muted hover:text-text"
              >
                <Bell className="h-[18px] w-[18px]" />
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full border-2 border-surface bg-danger" />
              </button>
              {notificationsOpen && (
                <div className="absolute right-0 top-12 z-40 w-80 rounded-xl border border-border bg-surface p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-semibold text-text">Notifications</p>
                    <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[10px] font-semibold text-danger">1 new</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNotificationsOpen(false);
                      router.push('/incidents/INC-031');
                    }}
                    className="w-full rounded-lg p-2 text-left hover:bg-surface-muted"
                  >
                    <span className="block text-xs font-semibold text-text">Checkout latency alert</span>
                    <span className="mt-1 block text-xs text-text-muted">INC-031 · Memory match found</span>
                  </button>
                </div>
              )}
            </div>
            <div className="relative">
              <button
                type="button"
                onClick={() => setAvatarOpen((open) => !open)}
                aria-label="Open profile menu"
                aria-expanded={avatarOpen}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/20 bg-primary-soft text-xs font-semibold text-primary"
              >
                {initials}
              </button>
              {avatarOpen && (
                <div className="absolute right-0 top-12 z-40 w-56 rounded-xl border border-border bg-surface p-3 shadow-xl">
                  <p className="text-sm font-semibold text-text">{displayName}</p>
                  <p className="text-xs text-text-muted">{displayEmail}</p>
                  <p className="mt-1 text-xs text-text-muted">{displayRole}</p>
                  <div className="my-2.5 border-t border-border" />
                  {!isDemo && (
                    <Link
                      href="/profile"
                      onClick={() => setAvatarOpen(false)}
                      className="block rounded-md px-2 py-1.5 text-xs text-text-muted hover:bg-surface-muted"
                    >
                      Profile
                    </Link>
                  )}
                  {isDemo ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarOpen(false);
                        exitDemo();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-text-muted hover:bg-surface-muted hover:text-text"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Exit Demo
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarOpen(false);
                        void signOut();
                      }}
                      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-text-muted hover:bg-surface-muted hover:text-text"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main
          className="min-w-0 flex-1 w-full bg-surface px-4 py-6 sm:px-6 lg:px-8"
          onClick={() => {
            if (searchOpen) setSearchOpen(false);
          }}
        >
          {children}
        </main>
      </div>
    </div>
  );
};
