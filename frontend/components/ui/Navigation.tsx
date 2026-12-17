'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import clsx from 'clsx';
import { BrainCircuit, Menu, X, Cpu, ChevronDown, Check } from 'lucide-react';
import { useAppContext, ROLE_OPTIONS, UserRole } from '@/lib/app-context';
import { useToast } from '@/components/ui/Toast';
import { logOut } from '@/lib/api';

const navItems = [
  { label: 'Incidents', href: '/' },
  { label: 'Deploys', href: '/deploys' },
  { label: 'Decisions', href: '/decisions' },
  { label: 'Insights', href: '/insights' },
  { label: 'Replay', href: '/replay' },
];

export const Navigation: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const roleMenuRef = useRef<HTMLDivElement | null>(null);

  const { demoMode, toggleDemoMode, role, setRole, roleMeta, user, clearUser } = useAppContext();
  const { info, memory: toastMemory, error: toastError } = useToast();

  const isActive = (href: string) => {
    if (href === '/') {
      return pathname === '/' || pathname.startsWith('/incidents');
    }
    return pathname.startsWith(href);
  };

  // Close role dropdown on click outside or Escape
  useEffect(() => {
    if (!roleMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (roleMenuRef.current && !roleMenuRef.current.contains(e.target as Node)) {
        setRoleMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRoleMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [roleMenuOpen]);

  const handleToggleDemo = () => {
    const next = !demoMode;
    toggleDemoMode();
    if (next) {
      toastMemory('Demo Mode ON', 'Using sample data and role preview.');
    } else {
      info('Demo Mode OFF', 'Connecting to live backend API.');
    }
  };

  const handleSelectRole = (nextRole: UserRole) => {
    setRole(nextRole);
    setRoleMenuOpen(false);
    info('Role switched', `Previewing UI as ${nextRole}`);
  };

  const handleLogout = async () => {
    try {
      await logOut();
      clearUser();
      setMobileOpen(false);
      router.push('/login');
    } catch (reason) {
      toastError('Could not log out', reason instanceof Error ? reason.message : undefined);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-surface border-b border-border h-14 no-print">
      <div className="max-w-[1280px] mx-auto h-full px-6 flex items-center justify-between">
        {/* Left: Brand logo */}
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 group focus-visible:outline-2 focus-visible:outline-primary rounded-btn py-1"
          >
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-white shadow-sm transition-transform group-hover:scale-105">
              <BrainCircuit className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-text text-base tracking-tight">
                Precedent
              </span>
              <span className="text-[10px] uppercase font-mono tracking-wider px-1.5 py-0.5 rounded bg-surface-muted text-text-muted border border-border">
                On-Call Agent
              </span>
            </div>
          </Link>

          {/* Center Navigation (Desktop) */}
          <nav className="hidden md:flex items-center gap-1 h-14">
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={clsx(
                    'relative h-14 px-3 flex items-center text-sm font-medium transition-colors',
                    active
                      ? 'text-primary'
                      : 'text-text-muted hover:text-text hover:bg-slate-50'
                  )}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Demo Mode Toggle, Role Switcher & Avatar */}
        <div className="flex items-center gap-2.5">
          {/* Demo Mode Badge (shown when ON) */}
          {demoMode && (
            <span className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono bg-violet-50 text-violet-700 border border-violet-200">
              <Cpu className="w-3 h-3" />
              Demo Mode
            </span>
          )}

          {/* Demo Mode On/Off Toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={demoMode}
            aria-label="Toggle Demo Mode"
            onClick={handleToggleDemo}
            title={
              demoMode
                ? 'Demo Mode is ON (sample data). Click to switch to live backend.'
                : 'Demo Mode is OFF (calling live backend). Click to use sample data.'
            }
            className={clsx(
              'hidden sm:inline-flex items-center gap-2 px-2.5 py-1 rounded-full border text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary',
              demoMode
                ? 'bg-violet-50 text-violet-800 border-violet-200 hover:bg-violet-100'
                : 'bg-surface-muted text-text-muted border-border hover:text-text hover:bg-slate-100'
            )}
          >
            <span className="text-[11px]">Demo</span>
            <span
              className={clsx(
                'relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors',
                demoMode ? 'bg-violet-600' : 'bg-slate-300'
              )}
            >
              <span
                className={clsx(
                  'inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform',
                  demoMode ? 'translate-x-3.5' : 'translate-x-0.5'
                )}
              />
            </span>
            <span className="font-mono text-[10px] uppercase font-semibold">
              {demoMode ? 'ON' : 'OFF'}
            </span>
          </button>

          {/* Role Switcher Dropdown */}
          {demoMode && (
            <div className="relative hidden sm:block" ref={roleMenuRef}>
            <button
              type="button"
              onClick={() => setRoleMenuOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={roleMenuOpen}
              aria-label="Switch active role"
              className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-surface-muted border border-border text-xs text-text-muted hover:text-text hover:bg-slate-100 transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className={clsx('w-2 h-2 rounded-full', roleMeta.dotColor)} />
              <span className="font-medium text-text">{role}</span>
              <ChevronDown
                className={clsx(
                  'w-3.5 h-3.5 text-text-muted transition-transform',
                  roleMenuOpen && 'rotate-180'
                )}
              />
            </button>

            {roleMenuOpen && (
              <div
                role="listbox"
                aria-label="Select role"
                className="absolute right-0 mt-2 w-72 rounded-card bg-surface border border-border shadow-lg py-1.5 z-50"
              >
                <div className="px-3 py-1.5 border-b border-border/70 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Role Preview
                  </span>
                  {demoMode && (
                    <span className="text-[10px] font-mono text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded border border-violet-200">
                      Demo
                    </span>
                  )}
                </div>
                {ROLE_OPTIONS.map((option) => {
                  const selected = option.role === role;
                  return (
                    <button
                      key={option.role}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => handleSelectRole(option.role)}
                      className={clsx(
                        'w-full text-left px-3 py-2 flex items-start gap-2.5 transition-colors',
                        selected
                          ? 'bg-primary-soft/60 text-text'
                          : 'hover:bg-surface-muted text-text'
                      )}
                    >
                      <span
                        className={clsx(
                          'w-2 h-2 rounded-full mt-1.5 shrink-0',
                          option.dotColor
                        )}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-text">
                            {option.role}
                          </span>
                          {selected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                        </div>
                        <p className="text-[11px] text-text-muted leading-snug mt-0.5">
                          {option.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            </div>
          )}

          {user ? (
            <>
              <Link
                href="/profile"
                aria-label={`Profile for ${user.email}`}
                title={`${user.email} (${user.role})`}
                className="w-8 h-8 rounded-full bg-primary-soft border border-primary/20 text-primary font-semibold text-xs flex items-center justify-center select-none"
              >
                {user.email.slice(0, 2).toUpperCase()}
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="hidden sm:inline-flex px-2.5 py-1 rounded-btn text-xs font-medium text-text-muted hover:text-text hover:bg-surface-muted"
              >
                Log out
              </button>
            </>
          ) : (
            <Link href="/login" className="hidden sm:inline-flex px-2.5 py-1 rounded-btn text-xs font-medium text-primary hover:bg-primary-soft">
              Log in
            </Link>
          )}

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-1.5 rounded-btn text-text-muted hover:text-text hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-b border-border bg-surface px-6 py-3 shadow-lg flex flex-col gap-2">
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={clsx(
                  'px-3 py-2 rounded-btn text-sm font-medium transition-colors',
                  active
                    ? 'bg-primary-soft text-primary font-semibold'
                    : 'text-text-muted hover:text-text hover:bg-surface-muted'
                )}
              >
                {item.label}
              </Link>
            );
          })}
          {user ? (
            <div className="flex items-center justify-between px-3 py-2 border-t border-border mt-1">
              <Link href="/profile" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-primary">
                Profile
              </Link>
              <button type="button" onClick={() => void handleLogout()} className="text-sm text-text-muted">
                Log out
              </button>
            </div>
          ) : (
            <Link href="/login" onClick={() => setMobileOpen(false)} className="px-3 py-2 text-sm font-medium text-primary">
              Log in
            </Link>
          )}

          <div className="pt-2 mt-1 border-t border-border flex flex-col gap-2">
            <div className="flex items-center justify-between px-3 py-1.5">
              <span className="text-xs font-medium text-text">Demo Mode</span>
              <button
                type="button"
                role="switch"
                aria-checked={demoMode}
                onClick={handleToggleDemo}
                className={clsx(
                  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-mono font-semibold',
                  demoMode
                    ? 'bg-violet-50 text-violet-800 border-violet-200'
                    : 'bg-surface-muted text-text-muted border-border'
                )}
              >
                {demoMode ? 'ON' : 'OFF'}
              </button>
            </div>

            {demoMode && (
              <div className="px-3 py-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-text">Role Preview</span>
                <select
                  aria-label="Select role"
                  value={role}
                  onChange={(e) => handleSelectRole(e.target.value as UserRole)}
                  className="text-xs px-2 py-1 rounded-btn border border-border bg-surface text-text"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.role} value={opt.role}>
                      {opt.role}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
