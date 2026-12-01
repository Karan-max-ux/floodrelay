'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useOperatorAuth } from '@/lib/auth/OperatorAuthContext';
import { useOperatorTheme } from '@/lib/theme/OperatorThemeContext';
import {
  IconOverview,
  IconRequests,
  IconLiveMap,
  IconAssignments,
  IconEvents,
  IconAudit,
  IconBrandMark,
  IconLogout,
  IconMenu,
  IconClose,
  IconChevronRight,
  IconInfo,
  IconFleet,
  IconSun,
  IconMoon,
} from './OperatorIcons';

export interface NavItem {
  label: string;
  href: string;
  icon: 'overview' | 'requests' | 'map' | 'assignments' | 'events' | 'audit';
  exact: boolean;
}

export const OPERATOR_NAV_ITEMS: NavItem[] = [
  { label: 'Overview', href: '/operator', icon: 'overview', exact: true },
  { label: 'Requests', href: '/operator/requests', icon: 'requests', exact: false },
  { label: 'Live Map', href: '/operator/map', icon: 'map', exact: false },
  { label: 'Assignments', href: '/operator/assignments', icon: 'assignments', exact: false },
  { label: 'Events', href: '/operator/events', icon: 'events', exact: false },
  { label: 'Audit', href: '/operator/audit', icon: 'audit', exact: false },
];

export function isItemActive(pathname: string, href: string, exact: boolean): boolean {
  if (exact) {
    return pathname === href;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function renderNavIcon(icon: NavItem['icon'], className?: string) {
  switch (icon) {
    case 'overview':
      return <IconOverview className={className} />;
    case 'requests':
      return <IconRequests className={className} />;
    case 'map':
      return <IconLiveMap className={className} />;
    case 'assignments':
      return <IconAssignments className={className} />;
    case 'events':
      return <IconEvents className={className} />;
    case 'audit':
      return <IconAudit className={className} />;
  }
}

function getHeaderMeta(pathname: string): { breadcrumb: string; title: string; route: string } {
  if (pathname.startsWith('/operator/requests')) {
    return { breadcrumb: 'Requests', title: 'Rescue Requests', route: '/operator/requests' };
  }
  if (pathname.startsWith('/operator/map')) {
    return { breadcrumb: 'Live Map', title: 'Delhi NCR Tactical Map', route: '/operator/map' };
  }
  if (pathname.startsWith('/operator/assignments/')) {
    return {
      breadcrumb: 'Assignments',
      title: 'Assignment Review & Human Commit',
      route: pathname,
    };
  }
  if (pathname.startsWith('/operator/assignments')) {
    return {
      breadcrumb: 'Assignments',
      title: 'Resource Assignments',
      route: '/operator/assignments',
    };
  }
  if (pathname.startsWith('/operator/events')) {
    return { breadcrumb: 'Events', title: 'Operational Events', route: '/operator/events' };
  }
  if (pathname.startsWith('/operator/audit')) {
    return { breadcrumb: 'Audit', title: 'Audit Trail', route: '/operator/audit' };
  }
  if (pathname.startsWith('/operator/fleet')) {
    return {
      breadcrumb: 'Fleet Registry',
      title: 'Rescue Fleet Registry',
      route: '/operator/fleet',
    };
  }
  return { breadcrumb: 'Overview', title: 'Operations Overview', route: '/operator' };
}

function getOperatorInitials(name?: string, username?: string): string {
  const source = (name || username || 'OP').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function OperatorTopNav() {
  const pathname = usePathname() || '/operator';
  const { operator, logout } = useOperatorAuth();
  const { isLight, toggleTheme } = useOperatorTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
    return undefined;
  }, [mobileMenuOpen]);

  const headerMeta = getHeaderMeta(pathname);
  const operatorInitials = getOperatorInitials(operator?.name, operator?.username);

  return (
    <>
      {/* FIXED 64PX LEFT ICON RAIL (Desktop lg+) */}
      <aside
        aria-label="Primary operator rail"
        className="hidden lg:flex fixed inset-y-0 left-0 z-40 w-16 flex-col items-center justify-between bg-[#0A0A0A] border-r border-[#262626] py-3 select-none"
      >
        {/* Top FloodRelay Brand Mark */}
        <div className="flex flex-col items-center gap-3 w-full">
          <Link
            aria-label="FloodRelay Command Overview"
            className="group relative w-10 h-10 rounded-lg bg-[#141414] border border-[#262626] hover:border-[#333333] hover:bg-[#1C1C1C] flex items-center justify-center text-[#FAFAFA] transition-colors focus:outline-none focus:ring-1 focus:ring-[#FAFAFA]/40"
            href="/operator"
            title="FloodRelay Command"
          >
            <IconBrandMark className="w-[18px] h-[18px] text-[#2DD4BF]" />
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-14 z-50 px-2.5 py-1 rounded-md bg-[#1C1C1C] border border-[#333333] text-[#FAFAFA] text-xs font-medium whitespace-nowrap shadow-lg">
              FloodRelay Command
            </span>
          </Link>

          <div className="w-6 h-px bg-[#262626]" />

          {/* Exact 6 Core Routes */}
          <nav
            aria-label="Operator Portal navigation"
            className="flex flex-col items-center gap-1.5 w-full px-2"
          >
            {OPERATOR_NAV_ITEMS.map((item) => {
              const active = isItemActive(pathname, item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.label}
                  className={`group relative w-10 h-10 rounded-lg flex items-center justify-center transition-colors focus:outline-none focus:ring-1 focus:ring-[#FAFAFA]/40 ${
                    active
                      ? 'bg-[#232323] text-[#FAFAFA] border border-[#333333]'
                      : 'text-[#8A8A8A] hover:text-[#FAFAFA] hover:bg-[#1C1C1C] border border-transparent'
                  }`}
                  href={item.href}
                  title={item.label}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute -left-2 top-2 bottom-2 w-[2px] rounded-r bg-[#FAFAFA]"
                    />
                  )}
                  {renderNavIcon(item.icon, 'w-[18px] h-[18px]')}
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-14 z-50 px-2.5 py-1 rounded-md bg-[#1C1C1C] border border-[#333333] text-[#FAFAFA] text-xs font-medium whitespace-nowrap shadow-lg">
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Operator Identity & Sign Out */}
        <div className="flex flex-col items-center gap-2 w-full px-2">
          <div className="w-6 h-px bg-[#262626] mb-1" />

          {operator && (
            <div
              aria-label={`${operator.name || operator.username} (${operator.role})`}
              className="group relative w-9 h-9 rounded-full bg-[#1C1C1C] border border-[#333333] flex items-center justify-center text-[11px] font-geist-mono font-semibold text-[#FAFAFA]"
              title={`${operator.name || operator.username} (${operator.role})`}
            >
              <span>{operatorInitials}</span>
              <span className="w-2 h-2 rounded-full bg-[#4ADE80] ring-2 ring-[#0A0A0A] absolute -bottom-0.5 -right-0.5" />
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-12 z-50 px-2.5 py-1 rounded-md bg-[#1C1C1C] border border-[#333333] text-[#FAFAFA] text-xs whitespace-nowrap shadow-lg">
                {operator.name || operator.username} · {operator.role}
              </span>
            </div>
          )}

          <button
            aria-label="Sign Out"
            className="group relative w-10 h-9 rounded-lg flex items-center justify-center text-[#8A8A8A] hover:text-[#F87171] hover:bg-[#1C1C1C] transition-colors focus:outline-none focus:ring-1 focus:ring-[#FAFAFA]/40"
            onClick={() => logout()}
            title="Sign Out"
            type="button"
          >
            <IconLogout className="w-4 h-4" />
            <span className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute left-14 z-50 px-2.5 py-1 rounded-md bg-[#1C1C1C] border border-[#333333] text-[#FAFAFA] text-xs font-medium whitespace-nowrap shadow-lg">
              Sign Out
            </span>
          </button>
        </div>
      </aside>

      {/* COMPACT 64PX TOP BAR */}
      <header className="sticky top-0 z-30 w-full h-16 lg:pl-16 bg-[#0A0A0A]/95 backdrop-blur-sm border-b border-[#262626] text-[#FAFAFA]">
        <div className="h-full px-4 lg:px-6 flex items-center justify-between gap-3">
          {/* Leading: Mobile Drawer Trigger, Breadcrumb, Page Title & Operational Scope */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              aria-controls="operator-mobile-drawer"
              aria-expanded={mobileMenuOpen}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-md bg-[#141414] border border-[#262626] text-[#FAFAFA] hover:bg-[#1C1C1C] transition-colors shrink-0"
              onClick={() => setMobileMenuOpen(true)}
              type="button"
            >
              <IconMenu className="w-4 h-4" />
            </button>

            <Link
              className="lg:hidden flex items-center justify-center w-8 h-8 rounded-md bg-[#141414] border border-[#262626] shrink-0"
              href="/operator"
            >
              <IconBrandMark className="w-4 h-4 text-[#2DD4BF]" />
            </Link>

            <div className="min-w-0 flex flex-col">
              <div className="flex items-center gap-1.5 text-[11px] font-geist-mono text-[#8A8A8A]">
                <Link className="hover:text-[#FAFAFA] transition-colors truncate" href="/operator">
                  FloodRelay Command
                </Link>
                <IconChevronRight className="w-3 h-3 text-[#525252] shrink-0" />
                <span className="text-[#A3A3A3] truncate">{headerMeta.breadcrumb}</span>
                <span className="hidden xl:inline text-[#525252]">·</span>
                <span className="hidden xl:inline uppercase tracking-wider text-[#8A8A8A]">
                  OPERATOR PORTAL
                </span>
              </div>
              <div className="flex items-center gap-2.5 min-w-0">
                <h1 className="text-sm sm:text-[15px] font-semibold text-[#FAFAFA] tracking-tight truncate">
                  {headerMeta.title}
                </h1>
                <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded bg-[#141414] border border-[#262626] text-[10px] font-geist-mono text-[#A3A3A3] uppercase tracking-wider shrink-0">
                  Delhi NCR
                </span>
                <span className="hidden xl:inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#141414] border border-[#262626] text-[10px] font-geist-mono text-[#2DD4BF] shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2DD4BF]" />
                  <span>Human-Supervised</span>
                </span>
              </div>
            </div>
          </div>

          {/* Trailing: Reference Link, Theme Toggle, Operator Identity & Sign Out */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-[#141414] border border-[#262626] hover:border-[#333333] hover:bg-[#1C1C1C] text-[11px] font-medium text-[#A3A3A3] hover:text-[#FAFAFA] transition-colors"
              href="/limitations"
              title="View system boundaries and safety guarantees"
            >
              <IconInfo className="w-3.5 h-3.5 text-[#8A8A8A]" />
              <span className="hidden md:inline">Limitations</span>
            </Link>

            <button
              aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
              aria-pressed={isLight}
              className="h-8 w-8 rounded-md bg-[#141414] border border-[#262626] hover:border-[#333333] hover:bg-[#1C1C1C] text-[#FAFAFA] flex items-center justify-center transition-colors shrink-0 cursor-pointer select-none focus:outline-none focus:ring-1 focus:ring-[#FAFAFA]/40"
              data-testid="operator-theme-toggle"
              onClick={toggleTheme}
              title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
              type="button"
            >
              {isLight ? (
                <IconMoon className="w-4 h-4 text-[#A3A3A3]" />
              ) : (
                <IconSun className="w-4 h-4 text-[#FBBF24]" />
              )}
            </button>

            {operator && (
              <div className="hidden md:flex items-center gap-2 h-8 px-2.5 rounded-md bg-[#141414] border border-[#262626] text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80]" />
                <span className="font-medium text-[#FAFAFA] max-w-[140px] truncate">
                  {operator.name || operator.username}
                </span>
                <span className="text-[10px] font-geist-mono text-[#8A8A8A]">
                  ({operator.role})
                </span>
              </div>
            )}

            <button
              className="h-8 px-2.5 rounded-md bg-[#1C1C1C] border border-[#262626] hover:bg-[#232323] hover:border-[#333333] text-xs font-medium text-[#FAFAFA] transition-colors inline-flex items-center gap-1.5"
              onClick={() => logout()}
              title="Sign out of operator session"
              type="button"
            >
              <IconLogout className="w-3.5 h-3.5 text-[#A3A3A3]" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE NAVIGATION SLIDE-OVER DRAWER */}
      {mobileMenuOpen && (
        <div
          aria-modal="true"
          className="fixed inset-0 z-50 lg:hidden flex"
          id="operator-mobile-drawer"
          role="dialog"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />

          <div className="relative w-72 max-w-[85vw] bg-[#0A0A0A] border-r border-[#262626] text-[#FAFAFA] h-full flex flex-col justify-between shadow-2xl z-10">
            <div>
              <div className="h-16 px-4 border-b border-[#262626] flex items-center justify-between">
                <Link
                  className="flex items-center gap-2.5"
                  href="/operator"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <div className="w-8 h-8 rounded-md bg-[#141414] border border-[#262626] flex items-center justify-center">
                    <IconBrandMark className="w-4 h-4 text-[#2DD4BF]" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold leading-tight text-[#FAFAFA]">
                      FloodRelay
                    </span>
                    <span className="text-[10px] font-geist-mono text-[#8A8A8A] uppercase tracking-wider">
                      Delhi NCR Console
                    </span>
                  </div>
                </Link>
                <button
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-md text-[#8A8A8A] hover:text-[#FAFAFA] hover:bg-[#1C1C1C]"
                  onClick={() => setMobileMenuOpen(false)}
                  type="button"
                >
                  <IconClose className="w-4 h-4" />
                </button>
              </div>

              <nav aria-label="Mobile operator navigation" className="p-3 space-y-1">
                {OPERATOR_NAV_ITEMS.map((item) => {
                  const active = isItemActive(pathname, item.href, item.exact);
                  return (
                    <Link
                      key={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[#232323] text-[#FAFAFA] border border-[#333333]'
                          : 'text-[#A3A3A3] hover:text-[#FAFAFA] hover:bg-[#141414]'
                      }`}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {renderNavIcon(item.icon, 'w-4 h-4')}
                      <span>{item.label}</span>
                    </Link>
                  );
                })}

                <div className="my-3 border-t border-[#262626]" />

                <Link
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isItemActive(pathname, '/operator/fleet', false)
                      ? 'bg-[#232323] text-[#FAFAFA] border border-[#333333]'
                      : 'text-[#8A8A8A] hover:text-[#FAFAFA] hover:bg-[#141414]'
                  }`}
                  href="/operator/fleet"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <IconFleet className="w-4 h-4" />
                  <span>Fleet Registry</span>
                </Link>

                <Link
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-[#8A8A8A] hover:text-[#FAFAFA] hover:bg-[#141414] transition-colors"
                  href="/limitations"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <IconInfo className="w-4 h-4" />
                  <span>System Limitations</span>
                </Link>
              </nav>
            </div>

            <div className="p-4 border-t border-[#262626] space-y-3 bg-[#141414]/60">
              {operator && (
                <div className="flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-[#FAFAFA]">
                      {operator.name || operator.username}
                    </div>
                    <div className="font-geist-mono text-[10px] text-[#8A8A8A] uppercase">
                      Role: {operator.role}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-[#2DD4BF]/10 border border-[#2DD4BF]/30 text-[#2DD4BF] text-[10px] font-geist-mono">
                    ACTIVE
                  </span>
                </div>
              )}
              <button
                className="w-full py-2 px-3 rounded-lg bg-[#1C1C1C] border border-[#333333] hover:bg-[#232323] text-xs font-semibold text-[#FAFAFA] flex items-center justify-center gap-2 transition-colors"
                onClick={() => {
                  setMobileMenuOpen(false);
                  logout();
                }}
                type="button"
              >
                <IconLogout className="w-4 h-4 text-[#A3A3A3]" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
