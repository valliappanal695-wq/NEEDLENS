import { useCallback, useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { apiFetch, formatTimestamp } from '../api.ts';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import type {
  AuditLog,
  Department,
  DepartmentImpactRecord,
  RecoveryTask,
  SafetyAlert,
  SimulationSession,
} from '../types.ts';

interface AuditReportResponse {
  logs: AuditLog[];
  sessions: SimulationSession[];
  departments: Department[];
  impacts: DepartmentImpactRecord[];
  recoveryTasks: RecoveryTask[];
  alerts: SafetyAlert[];
  dependencies: {
    id: string;
    source_name: string;
    target_name: string;
    department_name: string;
    dependency_type: string;
    criticality: string;
  }[];
}

export function AuditAndReports() {
  const [data, setData] = useState<AuditReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<AuditReportResponse>('/api/audit-reports');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load audit reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownloadCsv = async () => {
    try {
      const res = await fetch('/api/audit-reports/export.csv', {
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      if (!res.ok) throw new Error('CSV export failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'needlens-carecontinuity-audit-report.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export error.');
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  if (loading) {
    return <div className="h-96 rounded-xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (error || !data) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-sm text-red-800">
        {error || 'Failed to load audit reports.'}
      </div>
    );
  }

  const latestSession = data.sessions[0] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0A1628]">Incident Audit &amp; Reports</h2>
          <p className="text-sm text-slate-600 mt-1">
            Complete continuity simulation ledger built from live database records. Export as CSV or printable PDF report.
          </p>
        </div>

        <div className="no-print flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A1628] text-white text-xs font-semibold hover:bg-[#112240] min-h-[40px]"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 min-h-[40px]"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Incident Summary & Final Status */}
      <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-slate-900">Incident Summary &amp; Final Status</h3>
          {latestSession && <StatusIndicator status={latestSession.status} />}
        </div>
        {latestSession ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <div className="text-slate-500">Latest Scenario</div>
              <div className="font-semibold text-slate-900 mt-0.5">{latestSession.scenario_name}</div>
            </div>
            <div>
              <div className="text-slate-500">Initiated By</div>
              <div className="font-semibold text-slate-900 mt-0.5">{latestSession.initiated_by_name}</div>
            </div>
            <div>
              <div className="text-slate-500">Started</div>
              <div className="font-mono text-slate-800 mt-0.5 tabular-nums">{formatTimestamp(latestSession.started_at)}</div>
            </div>
            <div>
              <div className="text-slate-500">Ended</div>
              <div className="font-mono text-slate-800 mt-0.5 tabular-nums">{formatTimestamp(latestSession.ended_at)}</div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-600">No simulation sessions recorded yet.</p>
        )}
      </section>

      {/* Simulation Timeline & Affected Departments */}
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900">Simulation Timeline</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {data.sessions.slice(0, 6).map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900">{s.scenario_name}</div>
                  <div className="text-slate-500 font-mono tabular-nums">{formatTimestamp(s.started_at)}</div>
                </div>
                <StatusIndicator status={s.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900">Department Operational Snapshot</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {data.departments.map((d) => (
              <div key={d.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900">{d.name}</div>
                  <div className="text-slate-500">{d.simulated_incident_status}</div>
                </div>
                <StatusIndicator status={d.operational_status} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Dependency, Impact & Recovery Summary */}
      <section className="grid lg:grid-cols-3 gap-6">
        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900">Dependency Links ({data.dependencies.length})</h3>
          <div className="space-y-2 text-xs">
            {data.dependencies.slice(0, 8).map((dep) => (
              <div key={dep.id} className="flex justify-between gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-800">{dep.source_name} → {dep.target_name}</span>
                <span className="font-mono text-slate-500 shrink-0">{dep.criticality}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900">Impact Summary ({data.impacts.length})</h3>
          <div className="space-y-2 text-xs">
            {data.impacts.slice(0, 6).map((imp) => (
              <div key={imp.id} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-800 truncate">{imp.department_name}</span>
                <StatusIndicator status={imp.impact_level} />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-slate-900">Recovery Priority Summary ({data.recoveryTasks.length})</h3>
          <div className="space-y-2 text-xs">
            {data.recoveryTasks.slice(0, 6).map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                <span className="text-slate-800 truncate">#{t.suggested_sequence} {t.department_name}</span>
                <StatusIndicator status={t.status} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Audit Logs Ledger */}
      <section className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
        <h3 className="font-display text-base font-bold text-slate-900">
          Security &amp; Operations Audit Ledger ({data.logs.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-semibold">Timestamp</th>
                <th className="py-2 pr-3 font-semibold">Event</th>
                <th className="py-2 pr-3 font-semibold">Actor</th>
                <th className="py-2 pr-3 font-semibold">Role</th>
                <th className="py-2 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                    {formatTimestamp(log.created_at)}
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                    {log.event_type}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-800 whitespace-nowrap">
                    {log.actor_name} ({log.actor_login_id})
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600 whitespace-nowrap">{log.actor_role}</td>
                  <td className="py-2.5 text-slate-700">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
