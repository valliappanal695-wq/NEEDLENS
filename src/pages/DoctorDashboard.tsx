import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertOctagon, Bell, Check, ClipboardList, Network, ShieldCheck } from 'lucide-react';
import { apiFetch, formatTimestamp } from '../api.ts';
import { StatusIndicator, statusAccentSurface } from '../components/StatusIndicator.tsx';
import type {
  AppRoute,
  AuditLog,
  Department,
  NotificationItem,
  PatientDemoProfile,
  SafetyAlert,
  SimulationSession,
} from '../types.ts';

interface DoctorDashboardData {
  cases: PatientDemoProfile[];
  departments: Department[];
  alerts: SafetyAlert[];
  activeSession: SimulationSession | null;
  notifications: NotificationItem[];
  recentActivity: AuditLog[];
}

export function DoctorDashboard({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const [data, setData] = useState<DoctorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<DoctorDashboardData>('/api/doctor/dashboard');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Doctor Dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const markRead = async (id: string) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'POST' });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update notification.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-sm text-red-800 space-y-3">
        <div className="font-semibold">{error || 'Unable to load dashboard.'}</div>
        <button
          type="button"
          onClick={loadData}
          className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="rounded-xl bg-[#0A1628] text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold">Welcome, Dr. Arun Kumar</h2>
          <p className="text-sm text-slate-300 mt-1">
            Clinical Continuity View · Authorized synthetic patient cases, department readiness, and safety alerts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/command-center')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 transition-colors min-h-[40px]"
          >
            <Activity className="w-4 h-4" />
            <span>Command Center</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/alerts')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-600 text-white text-xs font-semibold hover:bg-white/10 transition-colors min-h-[40px]"
          >
            <AlertOctagon className="w-4 h-4" />
            <span>Safety Alerts</span>
          </button>
        </div>
      </section>

      {/* Active Simulation Notice */}
      <section className="rounded-xl bg-white border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-slate-500">Current Simulation State</div>
          {data.activeSession ? (
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <span className="font-display font-semibold text-slate-900">
                {data.activeSession.scenario_name}
              </span>
              <StatusIndicator status={data.activeSession.status} />
            </div>
          ) : (
            <div className="mt-1 text-sm font-medium text-slate-800">
              Baseline Readiness — No active cyber disruption simulation running.
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/dependency-map')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[38px]"
          >
            <Network className="w-3.5 h-3.5" />
            <span>Dependency Map</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/impact-analyzer')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[38px]"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Impact Analysis</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/safe-alternatives')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[38px]"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Safe Alternatives</span>
          </button>
        </div>
      </section>

      {/* Authorized Synthetic Patient Cases */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-slate-900">
            Authorized Synthetic Patient Cases ({data.cases.length})
          </h3>
          <span className="text-xs text-slate-500">Educational synthetic records only</span>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {data.cases.map((c) => (
            <div key={c.id} className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-xs text-teal-700 font-semibold">{c.patient_code}</div>
                  <div className="font-display font-semibold text-slate-900 mt-0.5">{c.full_name}</div>
                </div>
                <span className="text-xs font-medium text-slate-600">{c.department_name}</span>
              </div>
              <div className="text-sm font-medium text-slate-800">{c.synthetic_case_title}</div>
              <div className="text-xs text-slate-600 leading-relaxed">{c.continuity_plan_note}</div>
              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                Status: <span className="font-medium text-slate-800">{c.case_status}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Six-Department Operational Status Snapshot */}
      <section className="space-y-3">
        <h3 className="font-display text-lg font-bold text-slate-900">
          Department Operational Status
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.departments.map((d) => (
            <div key={d.id} className={`rounded-xl border p-4 ${statusAccentSurface(d.operational_status)}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-semibold text-slate-900 text-sm">{d.name}</span>
                <StatusIndicator status={d.operational_status} />
              </div>
              <div className="text-xs text-slate-600 mt-2">{d.simulated_incident_status}</div>
              <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
                Dependency: {d.dependency_status} · Priority: {d.priority_level}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Alerts, Notifications & Recent Activity */}
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">Recent Safety Alerts</h3>
            <button
              type="button"
              onClick={() => onNavigate('/alerts')}
              className="text-xs font-semibold text-cyan-700 hover:underline"
            >
              Open Alert Center
            </button>
          </div>
          {data.alerts.length === 0 ? (
            <p className="text-sm text-slate-500">No safety alerts recorded.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.alerts.slice(0, 5).map((a) => (
                <div key={a.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{a.title}</span>
                    <StatusIndicator status={a.severity} />
                  </div>
                  <div className="text-xs text-slate-600 mt-1">{a.description}</div>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                    {a.alert_code} · {a.department_name} · {a.status} · {formatTimestamp(a.created_at)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-cyan-700" />
            <h3 className="font-display text-base font-bold text-slate-900">Clinical Continuity Notifications</h3>
          </div>
          {data.notifications.length === 0 ? (
            <p className="text-sm text-slate-500">No notifications at this time.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.notifications.slice(0, 5).map((n) => (
                <div key={n.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                    <div className="text-xs text-slate-600 mt-0.5">{n.message}</div>
                    <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                      {n.related_department} · {formatTimestamp(n.created_at)}
                    </div>
                  </div>
                  {n.is_read === 0 && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                    >
                      <Check className="w-3 h-3" />
                      <span>Read</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 border-t border-slate-200">
            <h4 className="text-xs font-semibold text-slate-700 mb-2">Recent Activity</h4>
            <div className="space-y-1.5">
              {data.recentActivity.slice(0, 4).map((act) => (
                <div key={act.id} className="text-xs text-slate-600 flex justify-between gap-2">
                  <span className="truncate">{act.summary}</span>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                    {formatTimestamp(act.created_at)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
