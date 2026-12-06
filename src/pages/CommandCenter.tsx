import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiFetch, formatTimestamp } from '../api.ts';
import { StatusIndicator, statusAccentSurface } from '../components/StatusIndicator.tsx';
import type { Department, SimulationSession } from '../types.ts';

interface CommandCenterResponse {
  departments: Department[];
  activeSession: SimulationSession | null;
  stats: {
    totalDepartments: number;
    normalDepartments: number;
    affectedDepartments: number;
    activeSimulatedIncidents: number;
    pendingRecoveryTasks: number;
    resolvedSimulatedIncidents: number;
  };
}

export function CommandCenter() {
  const [data, setData] = useState<CommandCenterResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<CommandCenterResponse>('/api/command-center');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Hospital Command Center.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return <div className="h-64 rounded-xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (error || !data) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-sm text-red-800">
        {error || 'Failed to load command center.'}
      </div>
    );
  }

  const filtered =
    statusFilter === 'All'
      ? data.departments
      : data.departments.filter((d) => d.operational_status === statusFilter);

  const counts = {
    Normal: data.departments.filter((d) => d.operational_status === 'Normal').length,
    Warning: data.departments.filter((d) => d.operational_status === 'Warning').length,
    'At Risk': data.departments.filter((d) => d.operational_status === 'At Risk').length,
    Critical: data.departments.filter((d) => d.operational_status === 'Critical').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0A1628]">Hospital Command Center</h2>
          <p className="text-sm text-slate-600 mt-1">
            Central synthetic operations overview across all six core hospital departments.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[40px] self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Status</span>
        </button>
      </div>

      {/* Summary Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Departments', val: data.stats.totalDepartments, cls: 'text-slate-900' },
          { label: 'Normal Departments', val: data.stats.normalDepartments, cls: 'text-emerald-700' },
          { label: 'Affected Departments', val: data.stats.affectedDepartments, cls: data.stats.affectedDepartments > 0 ? 'text-red-700' : 'text-slate-900' },
          { label: 'Active Simulated Incidents', val: data.stats.activeSimulatedIncidents, cls: 'text-cyan-700' },
          { label: 'Pending Recovery Tasks', val: data.stats.pendingRecoveryTasks, cls: 'text-orange-700' },
          { label: 'Resolved Simulated Incidents', val: data.stats.resolvedSimulatedIncidents, cls: 'text-teal-700' },
        ].map((s) => (
          <div key={s.label} className="rounded-xl bg-white border border-slate-200 p-4">
            <div className={`font-mono text-2xl font-bold tabular-nums ${s.cls}`}>{s.val}</div>
            <div className="text-xs text-slate-600 mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Department Readiness Distribution Bar */}
      <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-slate-900">Department Readiness Distribution</div>
          <div className="text-xs text-slate-600 font-mono tabular-nums">
            Normal: {counts.Normal} · Warning: {counts.Warning} · At Risk: {counts['At Risk']} · Critical: {counts.Critical}
          </div>
        </div>
        <div className="h-3 rounded-full overflow-hidden bg-slate-100 flex">
          {counts.Normal > 0 && (
            <div style={{ width: `${(counts.Normal / 6) * 100}%` }} className="bg-emerald-500" title={`Normal: ${counts.Normal}`} />
          )}
          {counts.Warning > 0 && (
            <div style={{ width: `${(counts.Warning / 6) * 100}%` }} className="bg-amber-400" title={`Warning: ${counts.Warning}`} />
          )}
          {counts['At Risk'] > 0 && (
            <div style={{ width: `${(counts['At Risk'] / 6) * 100}%` }} className="bg-orange-500" title={`At Risk: ${counts['At Risk']}`} />
          )}
          {counts.Critical > 0 && (
            <div style={{ width: `${(counts.Critical / 6) * 100}%` }} className="bg-red-600" title={`Critical: ${counts.Critical}`} />
          )}
        </div>
      </div>

      {/* Segmented Status Filter */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-lg w-fit">
        {['All', 'Normal', 'Warning', 'At Risk', 'Critical'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors min-h-[34px] ${
              statusFilter === tab ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Six Department Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((dept) => (
          <div
            key={dept.id}
            className={`rounded-xl border p-5 flex flex-col justify-between space-y-4 ${statusAccentSurface(dept.operational_status)}`}
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-xs font-semibold text-slate-500">{dept.code}</div>
                  <h3 className="font-display text-base font-bold text-slate-900 mt-0.5">{dept.name}</h3>
                </div>
                <StatusIndicator status={dept.operational_status} />
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{dept.description}</p>
            </div>

            <div className="pt-3 border-t border-slate-200/80 space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Simulated Incident</span>
                <span className="font-medium text-slate-900 text-right">{dept.simulated_incident_status}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Dependency Status</span>
                <span className="font-medium text-slate-900">{dept.dependency_status}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Priority Level</span>
                <span className="font-semibold text-slate-900">{dept.priority_level}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Last Simulated Update</span>
                <span className="font-mono text-slate-600 tabular-nums">{formatTimestamp(dept.last_updated_at)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
