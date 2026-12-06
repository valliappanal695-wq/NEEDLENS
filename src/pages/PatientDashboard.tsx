import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, Lock, ShieldCheck, User } from 'lucide-react';
import { apiFetch, formatTimestamp } from '../api.ts';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import type { NotificationItem, PatientDemoProfile } from '../types.ts';

interface PatientDashboardData {
  profile: PatientDemoProfile;
  ownDepartment: {
    name: string;
    operational_status: string;
    last_updated_at: string;
  } | null;
  notifications: NotificationItem[];
  recentActivity: {
    id: string;
    event_type: string;
    summary: string;
    created_at: string;
  }[];
}

export function PatientDashboard() {
  const [data, setData] = useState<PatientDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<PatientDashboardData>('/api/patient/dashboard');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Patient Dashboard.');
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
        <div className="h-48 rounded-xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-sm text-red-800 space-y-3">
        <div className="font-semibold">{error || 'Unable to load patient profile.'}</div>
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

  const { profile, ownDepartment, notifications, recentActivity } = data;

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <section className="rounded-xl bg-[#0A1628] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold">Welcome, {profile.full_name}</h2>
          <p className="text-sm text-slate-300 mt-1">
            Personal Synthetic Demo Profile · Restricted strictly to your own case status and safety updates.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs text-cyan-300 font-medium">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Patient Record Isolation Active</span>
        </div>
      </section>

      {/* Own Synthetic Demo Profile & Case Status */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <User className="w-5 h-5 text-teal-700" />
              <h3 className="font-display text-lg font-bold text-slate-900">Own Synthetic Demo Profile</h3>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-600">{profile.patient_code}</span>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-sm">
            <div>
              <div className="text-xs text-slate-500">Name</div>
              <div className="font-semibold text-slate-900 mt-0.5">{profile.full_name}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Profile Classification</div>
              <div className="font-medium text-slate-800 mt-0.5">{profile.age_group}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Assigned Department</div>
              <div className="font-medium text-slate-800 mt-0.5">{profile.department_name}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Assigned Doctor</div>
              <div className="font-medium text-slate-800 mt-0.5">{profile.assigned_doctor_name}</div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="text-xs text-slate-500">Synthetic Demo Case Status</div>
            <div className="font-display font-semibold text-slate-900">{profile.synthetic_case_title}</div>
            <div className="text-sm text-teal-800 font-medium">{profile.case_status}</div>
            <p className="text-sm text-slate-600 leading-relaxed">{profile.continuity_plan_note}</p>
          </div>
        </div>

        {/* Own Department Safety Update */}
        <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-700" />
            <h3 className="font-display text-lg font-bold text-slate-900">Relevant Safety Updates</h3>
          </div>

          {ownDepartment && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">{ownDepartment.name}</span>
                <StatusIndicator status={ownDepartment.operational_status} />
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                Last simulated update: {formatTimestamp(ownDepartment.last_updated_at)}
              </div>
            </div>
          )}

          <div className="text-sm text-slate-700 leading-relaxed">{profile.safety_guidance}</div>
          <div className="text-xs text-slate-500 pt-2 border-t border-slate-100">
            Access Notice: Simulation controls, admin panels, and other patients’ records are strictly restricted from Patient accounts.
          </div>
        </div>
      </section>

      {/* Relevant Notifications & Recent Activity */}
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-cyan-700" />
            <h3 className="font-display text-base font-bold text-slate-900">Your Notifications</h3>
          </div>
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-500">No personal notifications at this time.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {notifications.map((n) => (
                <div key={n.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.message}</p>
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
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900">Recent Account Activity</h3>
          {recentActivity.length === 0 ? (
            <p className="text-sm text-slate-500">No recent account activity recorded.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivity.map((act) => (
                <div key={act.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-800">{act.summary}</span>
                  <span className="font-mono text-slate-400 shrink-0 tabular-nums">
                    {formatTimestamp(act.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
