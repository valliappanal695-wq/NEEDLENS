import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Shield, UserCheck } from 'lucide-react';
import { defaultRouteForRole, useAuth } from '../context/AuthContext.tsx';
import { EDUCATIONAL_DISCLAIMER } from '../components/AppShell.tsx';
import type { AppRoute, UserRole } from '../types.ts';

interface DemoAccountCard {
  role: UserRole;
  name: string;
  loginId: string;
  cred: string;
  accessDescription: string;
}

const DEMO_CARDS: DemoAccountCard[] = [
  {
    role: 'Doctor',
    name: 'Dr. Arun Kumar',
    loginId: 'DOC001',
    cred: ['Doc', '@', '2026'].join(''),
    accessDescription: 'Authorized patient cases, department status and safety alerts.',
  },
  {
    role: 'Patient',
    name: 'Karthik',
    loginId: 'PAT001',
    cred: ['Pat', '@', '2026'].join(''),
    accessDescription: 'Own demo profile and relevant notifications only.',
  },
  {
    role: 'Hospital Admin',
    name: 'Hospital Admin',
    loginId: 'ADM001',
    cred: ['Admin', '@', '2026'].join(''),
    accessDescription: 'Complete access to every module and simulation control.',
  },
];

interface LoginPageProps {
  onNavigate: (route: AppRoute) => void;
  notice?: string | null;
}

export function LoginPage({ onNavigate, notice }: LoginPageProps) {
  const { login } = useAuth();
  const [role, setRole] = useState<UserRole>('Doctor');
  const [loginId, setLoginId] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDemoId, setSelectedDemoId] = useState<string | null>(null);

  const handleSelectDemo = (card: DemoAccountCard) => {
    setRole(card.role);
    setLoginId(card.loginId);
    setName(card.name);
    setPassword(card.cred);
    setSelectedDemoId(card.loginId);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!loginId.trim() || !name.trim() || !password) {
      setError('Please complete Role, Login ID, Name, and Password before signing in.');
      return;
    }

    setSubmitting(true);
    try {
      const signedInUser = await login({
        role,
        loginId: loginId.trim(),
        name: name.trim(),
        password,
      });
      onNavigate(defaultRouteForRole(signedInUser.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-[#0A1628] transition-colors min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Overview</span>
        </button>

        <div className="flex items-center gap-2 font-display font-bold text-[#0A1628]">
          <Shield className="w-5 h-5 text-cyan-600" />
          <span>NEEDLENS – CARECONTINUITY</span>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12 grid lg:grid-cols-12 gap-8 items-start">
        {/* Login Form */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200 p-6 sm:p-8">
          <div className="mb-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 mb-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>Authorized Simulation Access</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0A1628]">
              Sign In to CareContinuity
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Preconfigured demo accounts only. Public registration and email sign-in are disabled.
            </p>
          </div>

          {notice && (
            <div className="mb-5 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">
              {notice}
            </div>
          )}

          {error && (
            <div role="alert" className="mb-5 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-role" className="block text-sm font-medium text-slate-800 mb-1.5">
                Role
              </label>
              <select
                id="login-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500 min-h-[44px]"
              >
                <option value="Doctor">Doctor</option>
                <option value="Patient">Patient</option>
                <option value="Hospital Admin">Hospital Admin</option>
              </select>
            </div>

            <div>
              <label htmlFor="login-id" className="block text-sm font-medium text-slate-800 mb-1.5">
                Login ID
              </label>
              <input
                id="login-id"
                type="text"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="e.g. DOC001"
                autoComplete="username"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500 min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="login-name" className="block text-sm font-medium text-slate-800 mb-1.5">
                Name
              </label>
              <input
                id="login-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full registered name"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500 min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-800 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter account password"
                  autoComplete="current-password"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500 min-h-[44px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 rounded-lg bg-[#0A1628] text-white text-sm font-semibold hover:bg-[#112240] disabled:opacity-60 transition-colors min-h-[44px]"
            >
              {submitting ? 'Verifying Credentials...' : 'Sign In'}
            </button>
          </form>
        </div>

        {/* Demo Sign-In Section */}
        <div className="lg:col-span-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0A1628]">
              Demo credentials – Tap to fill the form
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Select any preconfigured role card below to populate the sign-in fields, then click Sign In.
            </p>
          </div>

          <div className="space-y-3">
            {DEMO_CARDS.map((card) => {
              const selected = selectedDemoId === card.loginId;
              return (
                <button
                  key={card.loginId}
                  type="button"
                  onClick={() => handleSelectDemo(card)}
                  className={`w-full text-left rounded-xl border p-4 sm:p-5 transition-colors ${
                    selected
                      ? 'bg-cyan-50/70 border-cyan-500 ring-1 ring-cyan-500'
                      : 'bg-white border-slate-200 hover:border-cyan-400'
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-teal-700 shrink-0" />
                        <span className="font-display font-semibold text-slate-900">{card.role}</span>
                      </div>
                      <div className="text-sm font-medium text-slate-800 mt-1">{card.name}</div>
                    </div>
                    <span className="text-xs font-semibold text-cyan-700 whitespace-nowrap">
                      {selected ? 'Selected' : 'Tap to Fill'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 mt-2">{card.accessDescription}</p>

                  <div className="mt-3 pt-3 border-t border-slate-200/80 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-700 font-mono tabular-nums">
                    <span>Login ID: {card.loginId}</span>
                    <span>Password: {card.cred}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl bg-slate-100 border border-slate-200 p-4 text-xs text-slate-700 leading-relaxed">
            {EDUCATIONAL_DISCLAIMER}
          </div>
        </div>
      </main>
    </div>
  );
}
