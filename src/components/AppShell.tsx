import React, { useState } from 'react';
import {
  Activity,
  AlertOctagon,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Network,
  Shield,
  ShieldCheck,
  Sliders,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { AppRoute, UserRole } from '../types.ts';

export const EDUCATIONAL_DISCLAIMER =
  'Educational simulation only. This prototype does not monitor real hospitals, real medical devices or real patients, and it does not provide clinical or treatment advice.';

interface NavItem {
  label: string;
  route: AppRoute;
  roles: UserRole[];
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Doctor Dashboard', route: '/doctor', roles: ['Doctor'], icon: LayoutDashboard },
  { label: 'Patient Dashboard', route: '/patient', roles: ['Patient'], icon: UserCheck },
  { label: 'Admin Dashboard', route: '/admin', roles: ['Hospital Admin'], icon: LayoutDashboard },
  { label: 'Command Center', route: '/command-center', roles: ['Doctor', 'Hospital Admin'], icon: Activity },
  { label: 'Dependency Map', route: '/dependency-map', roles: ['Doctor', 'Hospital Admin'], icon: Network },
  { label: 'Incident Simulator', route: '/simulator', roles: ['Doctor', 'Hospital Admin'], icon: Sliders },
  { label: 'Impact Analyzer', route: '/impact-analyzer', roles: ['Doctor', 'Hospital Admin'], icon: ShieldCheck },
  { label: 'Safe Alternatives', route: '/safe-alternatives', roles: ['Doctor', 'Hospital Admin'], icon: ClipboardList },
  { label: 'Recovery Priority', route: '/recovery-priority', roles: ['Doctor', 'Hospital Admin'], icon: ListChecks },
  { label: 'Safety Alerts', route: '/alerts', roles: ['Doctor', 'Hospital Admin'], icon: AlertOctagon },
  { label: 'Audit & Reports', route: '/audit-reports', roles: ['Hospital Admin'], icon: FileSpreadsheet },
  { label: 'Demo Accounts', route: '/account-management', roles: ['Hospital Admin'], icon: Users },
];

interface AppShellProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  pageTitle: string;
  children: React.ReactNode;
}

export function AppShell({ currentRoute, onNavigate, pageTitle, children }: AppShellProps) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  const handleNav = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    onNavigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col bg-[#0A1628] text-slate-100 shrink-0 border-r border-slate-800">
        <div className="px-5 py-5 border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-md"
          >
            <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <div className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
                NEEDLENS
              </div>
              <div className="text-[11px] font-medium tracking-wider text-cyan-300">
                CARECONTINUITY
              </div>
            </div>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Workspace navigation">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                  active
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div className="text-xs text-slate-300">
            <div className="font-semibold text-white truncate">{user.name}</div>
            <div className="text-slate-400 mt-0.5">
              {user.role} · <span className="font-mono">{user.login_id}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-200 bg-slate-800 hover:bg-slate-700 transition-colors min-h-[40px]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0A1628] text-slate-100 flex flex-col h-full shadow-xl z-10">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Shield className="w-5 h-5 text-cyan-400" />
                <span className="font-display font-bold text-white">NEEDLENS</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 text-slate-300 hover:text-white rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const active = currentRoute === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleNav(item.route)}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium transition-colors text-left min-h-[44px] ${
                      active
                        ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800 space-y-3">
              <div className="text-xs text-slate-300">
                <div className="font-semibold text-white">{user.name}</div>
                <div className="text-slate-400">
                  {user.role} · <span className="font-mono">{user.login_id}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 min-h-[44px]"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Context Header (compact on mobile to respect <=15% sticky cap) */}
        <header className="no-print bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-700 hover:text-slate-900 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">CARECONTINUITY</span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
              <h1 className="font-display font-semibold text-slate-900 truncate">{pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden md:block text-xs text-slate-600 whitespace-nowrap">
              {user.role} · <span className="font-semibold text-slate-900">{user.name}</span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Required Application Footer with Disclaimer */}
        <footer className="no-print border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-4 mt-auto">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs text-slate-600">
            <p className="max-w-3xl leading-relaxed">{EDUCATIONAL_DISCLAIMER}</p>
            <div className="text-slate-500 whitespace-nowrap shrink-0">
              NEEDLENS – CARECONTINUITY · HACKZ 2026 · Team PRIVACY PULSE
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
