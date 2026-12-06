import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { AppShell } from './components/AppShell.tsx';
import { AuthProvider, defaultRouteForRole, useAuth } from './context/AuthContext.tsx';
import { AccountManagement } from './pages/AccountManagement.tsx';
import { AdminDashboard } from './pages/AdminDashboard.tsx';
import { AuditAndReports } from './pages/AuditAndReports.tsx';
import { CommandCenter } from './pages/CommandCenter.tsx';
import { DependencyMap } from './pages/DependencyMap.tsx';
import { DoctorDashboard } from './pages/DoctorDashboard.tsx';
import { ImpactAnalyzer } from './pages/ImpactAnalyzer.tsx';
import { IncidentSimulator } from './pages/IncidentSimulator.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { PatientDashboard } from './pages/PatientDashboard.tsx';
import { RecoveryPriorityEngine } from './pages/RecoveryPriorityEngine.tsx';
import { SafeAlternativePlanner } from './pages/SafeAlternativePlanner.tsx';
import { SafetyAlertCenter } from './pages/SafetyAlertCenter.tsx';
import type { AppRoute, UserRole } from './types.ts';

const ROUTE_PERMISSIONS: Record<AppRoute, { title: string; roles: UserRole[] | 'public' }> = {
  '/': { title: 'NEEDLENS – CARECONTINUITY', roles: 'public' },
  '/login': { title: 'Sign In', roles: 'public' },
  '/doctor': { title: 'Doctor Dashboard', roles: ['Doctor'] },
  '/patient': { title: 'Patient Dashboard', roles: ['Patient'] },
  '/admin': { title: 'Hospital Admin Dashboard', roles: ['Hospital Admin'] },
  '/command-center': { title: 'Hospital Command Center', roles: ['Doctor', 'Hospital Admin'] },
  '/dependency-map': { title: 'Dependency Map', roles: ['Doctor', 'Hospital Admin'] },
  '/simulator': { title: 'Cyber Incident Simulator', roles: ['Doctor', 'Hospital Admin'] },
  '/impact-analyzer': { title: 'Patient Care Impact Analyzer', roles: ['Doctor', 'Hospital Admin'] },
  '/safe-alternatives': { title: 'Safe Alternative Planner', roles: ['Doctor', 'Hospital Admin'] },
  '/recovery-priority': { title: 'Recovery Priority Engine', roles: ['Doctor', 'Hospital Admin'] },
  '/alerts': { title: 'Patient Safety Alert Center', roles: ['Doctor', 'Hospital Admin'] },
  '/audit-reports': { title: 'Incident Audit & Reports', roles: ['Hospital Admin'] },
  '/account-management': { title: 'Account & Role Management', roles: ['Hospital Admin'] },
};

function parseRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean in ROUTE_PERMISSIONS) {
    return clean as AppRoute;
  }
  return '/';
}

function RouterContent() {
  const { user, loading } = useAuth();
  const [route, setRoute] = useState<AppRoute>(() => parseRoute(window.location.pathname));

  const navigate = useCallback((nextRoute: AppRoute) => {
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPop = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">Verifying continuity session...</div>
      </div>
    );
  }

  if (route === '/') {
    return <LandingPage onNavigate={navigate} />;
  }

  if (route === '/login') {
    if (user) {
      return (
        <AppShell
          currentRoute={defaultRouteForRole(user.role)}
          onNavigate={navigate}
          pageTitle={ROUTE_PERMISSIONS[defaultRouteForRole(user.role)].title}
        >
          {user.role === 'Doctor' && <DoctorDashboard onNavigate={navigate} />}
          {user.role === 'Patient' && <PatientDashboard />}
          {user.role === 'Hospital Admin' && <AdminDashboard onNavigate={navigate} />}
        </AppShell>
      );
    }
    return <LoginPage onNavigate={navigate} />;
  }

  const meta = ROUTE_PERMISSIONS[route];

  // Unauthenticated access to protected route -> enforce sign-in
  if (!user) {
    return (
      <LoginPage
        onNavigate={navigate}
        notice={`Authentication required before opening "${meta.title}". Please sign in with an authorized demo account.`}
      />
    );
  }

  // Unauthorized role access via direct URL -> block and offer return to own dashboard
  if (meta.roles !== 'public' && !meta.roles.includes(user.role)) {
    return (
      <AppShell currentRoute={route} onNavigate={navigate} pageTitle="Access Restricted">
        <div className="max-w-xl mx-auto rounded-xl bg-white border border-red-200 p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 text-red-600 mx-auto" />
          <h2 className="font-display text-xl font-bold text-slate-900">
            Access Restricted for {user.role} Role
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your account ({user.login_id}) is not authorized to open {meta.title}. Role permissions are strictly enforced on both navigation and backend APIs.
          </p>
          <button
            type="button"
            onClick={() => navigate(defaultRouteForRole(user.role))}
            className="px-5 py-2.5 rounded-lg bg-[#0A1628] text-white text-sm font-semibold hover:bg-[#112240]"
          >
            Return to My Dashboard
          </button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell currentRoute={route} onNavigate={navigate} pageTitle={meta.title}>
      {route === '/doctor' && <DoctorDashboard onNavigate={navigate} />}
      {route === '/patient' && <PatientDashboard />}
      {route === '/admin' && <AdminDashboard onNavigate={navigate} />}
      {route === '/command-center' && <CommandCenter />}
      {route === '/dependency-map' && <DependencyMap />}
      {route === '/simulator' && <IncidentSimulator />}
      {route === '/impact-analyzer' && <ImpactAnalyzer />}
      {route === '/safe-alternatives' && <SafeAlternativePlanner />}
      {route === '/recovery-priority' && <RecoveryPriorityEngine />}
      {route === '/alerts' && <SafetyAlertCenter />}
      {route === '/audit-reports' && <AuditAndReports />}
      {route === '/account-management' && <AccountManagement />}
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <RouterContent />
    </AuthProvider>
  );
}
