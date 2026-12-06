import { useCallback, useEffect, useState } from 'react';
import { apiFetch, formatTimestamp } from '../api.ts';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type { SafetyAlert } from '../types.ts';

interface AlertsResponse {
  alerts: SafetyAlert[];
  departments: { id: string; name: string }[];
}

export function SafetyAlertCenter() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Hospital Admin';

  const [data, setData] = useState<AlertsResponse | null>(null);
  const [severity, setSeverity] = useState('All');
  const [departmentId, setDepartmentId] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (severity !== 'All') params.set('severity', severity);
      if (departmentId !== 'All') params.set('departmentId', departmentId);
      if (statusFilter !== 'All') params.set('status', statusFilter);
      const res = await apiFetch<AlertsResponse>(`/api/alerts?${params.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load alerts.');
    } finally {
      setLoading(false);
    }
  }, [severity, departmentId, statusFilter]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const handleAction = async (id: string, action: 'acknowledge' | 'resolve') => {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/api/alerts/${id}/${action}`, { method: 'POST' });
      setFeedback(`Alert ${action === 'acknowledge' ? 'acknowledged' : 'resolved'}.`);
      await loadAlerts();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} alert.`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0A1628]">Patient Safety Alert Center</h2>
        <p className="text-sm text-slate-600 mt-1">
          Central simulated alert stream across critical incidents, department disruptions, dependency warnings, and recovery milestones.
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-xl bg-white border border-slate-200 p-4 grid sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="flt-sev" className="block text-xs font-semibold text-slate-700 mb-1">
            Filter by Severity
          </label>
          <select
            id="flt-sev"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Moderate">Moderate</option>
            <option value="Low">Low</option>
          </select>
        </div>

        <div>
          <label htmlFor="flt-dept" className="block text-xs font-semibold text-slate-700 mb-1">
            Filter by Department
          </label>
          <select
            id="flt-dept"
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
          >
            <option value="All">All Departments</option>
            {data?.departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="flt-status" className="block text-xs font-semibold text-slate-700 mb-1">
            Filter by Status
          </label>
          <select
            id="flt-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
          >
            <option value="All">All Statuses</option>
            <option value="New">New</option>
            <option value="Acknowledged">Acknowledged</option>
            <option value="Resolved">Resolved</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="h-64 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ) : !data || data.alerts.length === 0 ? (
        <div className="rounded-xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-600">
          No safety alerts match the active filters.
        </div>
      ) : (
        <div className="space-y-3">
          {data.alerts.map((alert) => (
            <div key={alert.id} className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                    <span className="font-semibold text-[#0A1628]">{alert.alert_code}</span>
                    <span>·</span>
                    <span>{alert.alert_type}</span>
                    <span>·</span>
                    <span>{alert.department_name}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 mt-1">{alert.title}</h3>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <StatusIndicator status={alert.severity} />
                  <StatusIndicator status={alert.status} />
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed">{alert.description}</p>

              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="font-mono text-slate-500 tabular-nums">
                  Created {formatTimestamp(alert.created_at)}
                  {alert.acknowledged_by ? ` · Acknowledged by ${alert.acknowledged_by}` : ''}
                </div>

                <div className="flex flex-wrap gap-2">
                  {alert.status === 'New' && (
                    <button
                      type="button"
                      onClick={() => handleAction(alert.id, 'acknowledge')}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0A1628] text-white text-xs font-semibold hover:bg-[#112240] min-h-[34px]"
                    >
                      Acknowledge Alert
                    </button>
                  )}
                  {isAdmin && alert.status !== 'Resolved' && (
                    <button
                      type="button"
                      onClick={() => handleAction(alert.id, 'resolve')}
                      className="px-3.5 py-1.5 rounded-lg border border-emerald-600 text-emerald-700 text-xs font-semibold hover:bg-emerald-50 min-h-[34px]"
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
