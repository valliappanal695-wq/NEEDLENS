import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  ClipboardList,
  FileSpreadsheet,
  ListChecks,
  Network,
  Play,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Square,
  Users,
} from 'lucide-react';
import { apiFetch, formatTimestamp } from '../api.ts';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import type { AppRoute, Department, IncidentScenario, SimulationSession } from '../types.ts';

interface CommandCenterSummary {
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

export function AdminDashboard({ onNavigate }: { onNavigate: (route: AppRoute) => void }) {
  const [summary, setSummary] = useState<CommandCenterSummary | null>(null);
  const [scenarios, setScenarios] = useState<IncidentScenario[]>([]);
  const [selectedScenario, setSelectedScenario] = useState('scn-ransomware');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [cmdRes, simRes] = await Promise.all([
        apiFetch<CommandCenterSummary>('/api/command-center'),
        apiFetch<{ scenarios: IncidentScenario[] }>('/api/simulations'),
      ]);
      setSummary(cmdRes);
      setScenarios(simRes.scenarios);
      if (simRes.scenarios.length > 0 && !selectedScenario) {
        setSelectedScenario(simRes.scenarios[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Hospital Admin Dashboard.');
    }
  }, [selectedScenario]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleQuickStart = async () => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await apiFetch('/api/simulations/start', {
        method: 'POST',
        body: JSON.stringify({ scenarioId: selectedScenario }),
      });
      setFeedback('Simulation started. Command center, impact analyzer, alerts, and recovery tasks updated.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start simulation.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickAction = async (action: 'pause' | 'resume' | 'end' | 'reset') => {
    if (!summary?.activeSession && action !== 'reset') return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      if (action === 'reset') {
        await apiFetch('/api/simulations/reset', {
          method: 'POST',
          body: JSON.stringify({ sessionId: summary?.activeSession?.id }),
        });
        setFeedback('Hospital simulation reset to baseline readiness.');
      } else {
        await apiFetch(`/api/simulations/${summary!.activeSession!.id}/${action}`, { method: 'POST' });
        setFeedback(`Simulation ${action} completed.`);
      }
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} simulation.`);
    } finally {
      setBusy(false);
    }
  };

  const modules: { title: string; subtitle: string; route: AppRoute; icon: typeof Activity }[] = [
    { title: 'Hospital Command Center', subtitle: 'Six-department readiness & KPI metrics', route: '/command-center', icon: Activity },
    { title: 'Dependency Map', subtitle: 'Interactive 8-system relationship graph', route: '/dependency-map', icon: Network },
    { title: 'Incident Simulator', subtitle: '8 cyber disruption scenarios & controls', route: '/simulator', icon: Sliders },
    { title: 'Impact Analyzer', subtitle: 'Rule-based departmental impact evaluation', route: '/impact-analyzer', icon: ShieldCheck },
    { title: 'Safe Alternative Planner', subtitle: 'Staff-reviewed downtime workflows', route: '/safe-alternatives', icon: ClipboardList },
    { title: 'Recovery Priority Engine', subtitle: 'Scored restoration sequence & status', route: '/recovery-priority', icon: ListChecks },
    { title: 'Patient Safety Alert Center', subtitle: 'Acknowledge & resolve safety alerts', route: '/alerts', icon: AlertOctagon },
    { title: 'Incident Audit & Reports', subtitle: 'Audit ledger, CSV & printable PDF report', route: '/audit-reports', icon: FileSpreadsheet },
    { title: 'Account & Role Management', subtitle: 'Manage preconfigured demo accounts', route: '/account-management', icon: Users },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-[#0A1628] text-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold">Welcome, Hospital Admin</h2>
          <p className="text-sm text-slate-300 mt-1">
            Full Command Authority · Control cyber disruption simulations, review recovery priorities, and export audit reports.
          </p>
        </div>
        {summary?.activeSession ? (
          <div className="rounded-lg bg-white/10 border border-white/15 px-4 py-2.5 text-xs">
            <div className="text-cyan-300 font-semibold">Active Simulation</div>
            <div className="text-white font-medium mt-0.5">
              {summary.activeSession.scenario_name} · {summary.activeSession.status}
            </div>
          </div>
        ) : (
          <div className="rounded-lg bg-white/5 border border-white/10 px-4 py-2.5 text-xs text-slate-300">
            Baseline Readiness · No Active Simulation
          </div>
        )}
      </section>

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

      {/* Summary KPIs */}
      {summary && (
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { label: 'Total Departments', value: summary.stats.totalDepartments, color: 'text-slate-900' },
            { label: 'Normal Departments', value: summary.stats.normalDepartments, color: 'text-emerald-700' },
            { label: 'Affected Departments', value: summary.stats.affectedDepartments, color: summary.stats.affectedDepartments > 0 ? 'text-red-700' : 'text-slate-900' },
            { label: 'Active Simulations', value: summary.stats.activeSimulatedIncidents, color: 'text-cyan-700' },
            { label: 'Pending Recovery Tasks', value: summary.stats.pendingRecoveryTasks, color: 'text-orange-700' },
            { label: 'Resolved Incidents', value: summary.stats.resolvedSimulatedIncidents, color: 'text-teal-700' },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-xl bg-white border border-slate-200 p-4">
              <div className={`font-mono text-2xl font-bold tabular-nums ${kpi.color}`}>{kpi.value}</div>
              <div className="text-xs text-slate-600 mt-1">{kpi.label}</div>
            </div>
          ))}
        </section>
      )}

      {/* Quick Simulation Controls */}
      <section className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900">Simulation Control Bar</h3>
            <p className="text-xs text-slate-600">
              Trigger or manage an authorized synthetic cyber disruption drill directly from the admin cockpit.
            </p>
          </div>
          {summary?.activeSession && <StatusIndicator status={summary.activeSession.status} />}
        </div>

        <div className="flex flex-col lg:flex-row gap-3">
          <select
            value={selectedScenario}
            onChange={(e) => setSelectedScenario(e.target.value)}
            disabled={busy || Boolean(summary?.activeSession)}
            aria-label="Select simulation scenario"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 min-h-[44px] disabled:bg-slate-100"
          >
            {scenarios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name} ({s.simulated_severity})
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-2">
            {!summary?.activeSession ? (
              <button
                type="button"
                disabled={busy || !selectedScenario}
                onClick={handleQuickStart}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A1628] text-white text-sm font-semibold hover:bg-[#112240] disabled:opacity-50 min-h-[44px]"
              >
                <Play className="w-4 h-4" />
                <span>Start Simulation</span>
              </button>
            ) : (
              <>
                {summary.activeSession.status === 'Running' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleQuickAction('pause')}
                    className="px-4 py-2.5 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 disabled:opacity-50 min-h-[44px]"
                  >
                    Pause Simulation
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleQuickAction('resume')}
                    className="px-4 py-2.5 rounded-lg bg-cyan-600 text-white text-sm font-semibold hover:bg-cyan-700 disabled:opacity-50 min-h-[44px]"
                  >
                    Resume Simulation
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleQuickAction('end')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-50 min-h-[44px]"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>End Simulation</span>
                </button>
              </>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => handleQuickAction('reset')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Simulation</span>
            </button>
          </div>
        </div>

        {summary?.activeSession && (
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            Session {summary.activeSession.id} · Started {formatTimestamp(summary.activeSession.started_at)}
          </div>
        )}
      </section>

      {/* Navigation Directory */}
      <section className="space-y-3">
        <h3 className="font-display text-lg font-bold text-slate-900">Hospital Continuity Modules</h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.route}
                type="button"
                onClick={() => onNavigate(mod.route)}
                className="text-left rounded-xl bg-white border border-slate-200 p-5 hover:border-cyan-500 transition-colors flex items-start gap-4"
              >
                <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-[#0A1628]" />
                </div>
                <div>
                  <div className="font-display font-semibold text-slate-900">{mod.title}</div>
                  <div className="text-xs text-slate-600 mt-1">{mod.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
