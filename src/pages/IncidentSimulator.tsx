import { useCallback, useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Square } from 'lucide-react';
import { apiFetch, formatTimestamp } from '../api.ts';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type { IncidentScenario, SimulationSession } from '../types.ts';

interface SimulationsResponse {
  scenarios: IncidentScenario[];
  sessions: SimulationSession[];
  activeSession: SimulationSession | null;
}

const DEPT_NAMES: Record<string, string> = {
  'dept-ed': 'Emergency Department',
  'dept-icu': 'Intensive Care Unit (ICU)',
  'dept-ot': 'Operation Theatre',
  'dept-rad': 'Radiology',
  'dept-lab': 'Laboratory',
  'dept-pharm': 'Pharmacy',
};

const SYS_NAMES: Record<string, string> = {
  'sys-net': 'Network Services',
  'sys-his': 'Hospital Information System',
  'sys-ehr': 'Electronic Health Record (EHR)',
  'sys-icu': 'ICU Monitoring System',
  'sys-ot': 'Operation Theatre Scheduling System',
  'sys-lab': 'Laboratory Information System',
  'sys-rad': 'Radiology Information System',
  'sys-pharm': 'Pharmacy Information System',
};

export function IncidentSimulator() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Hospital Admin';

  const [data, setData] = useState<SimulationsResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string>('scn-ransomware');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<SimulationsResponse>('/api/simulations');
      setData(res);
      if (res.activeSession) {
        setSelectedId(res.activeSession.scenario_id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Cyber Incident Simulator.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStart = async () => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      await apiFetch('/api/simulations/start', {
        method: 'POST',
        body: JSON.stringify({ scenarioId: selectedId, notes }),
      });
      setNotes('');
      setFeedback('Simulation started. Departments, connected systems, impact analyzer, alerts, and recovery tasks updated.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start simulation.');
    } finally {
      setBusy(false);
    }
  };

  const handleControl = async (action: 'pause' | 'resume' | 'end' | 'reset') => {
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      if (action === 'reset') {
        await apiFetch('/api/simulations/reset', {
          method: 'POST',
          body: JSON.stringify({ sessionId: data?.activeSession?.id }),
        });
        setFeedback('Simulation reset. All synthetic departments and systems restored to Normal.');
      } else if (data?.activeSession) {
        await apiFetch(`/api/simulations/${data.activeSession.id}/${action}`, { method: 'POST' });
        setFeedback(
          action === 'end'
            ? 'Simulation completed and archived. Baseline operational state restored.'
            : `Simulation ${action}d successfully.`
        );
      }
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} simulation.`);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="h-96 rounded-xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (!data) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-sm text-red-800">
        {error || 'Unable to load scenarios.'}
      </div>
    );
  }

  const scenario = data.scenarios.find((s) => s.id === selectedId) || data.scenarios[0];
  const affectedSys: string[] = JSON.parse(scenario.affected_systems_json);
  const affectedDepts: string[] = JSON.parse(scenario.affected_departments_json);
  const consequences: string[] = JSON.parse(scenario.possible_consequences_json);
  const steps: string[] = JSON.parse(scenario.recommended_steps_json);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0A1628]">Cyber Incident Simulator</h2>
        <p className="text-sm text-slate-600 mt-1">
          Controlled synthetic tabletop scenarios. Never executes real cyberattacks or interacts with live hospital infrastructure.
        </p>
      </div>

      {!isAdmin && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">
          Read-only view: Only Hospital Admin users are authorized to start, pause, resume, reset, or end simulations.
        </div>
      )}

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

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Scenario Selector List */}
        <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 divide-y divide-slate-200 overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 font-display text-sm font-bold text-slate-900">
            Predefined Scenarios (8)
          </div>
          {data.scenarios.map((sc) => {
            const active = sc.id === scenario.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => setSelectedId(sc.id)}
                className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-3 ${
                  active ? 'bg-cyan-50/70' : 'hover:bg-slate-50'
                }`}
              >
                <div>
                  <div className="font-mono text-xs text-slate-500">{sc.code}</div>
                  <div className="font-semibold text-sm text-slate-900 mt-0.5">{sc.name}</div>
                </div>
                <StatusIndicator status={sc.simulated_severity} />
              </button>
            );
          })}
        </div>

        {/* Scenario Detail & Controls */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-mono text-xs text-cyan-700 font-semibold">{scenario.code}</div>
                <h3 className="font-display text-xl font-bold text-[#0A1628] mt-0.5">{scenario.name}</h3>
              </div>
              <StatusIndicator status={scenario.simulated_severity} />
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{scenario.description}</p>

            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1.5">Affected Synthetic Systems</div>
                <ul className="space-y-1 text-xs text-slate-800">
                  {affectedSys.map((id) => (
                    <li key={id}>· {SYS_NAMES[id] || id}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1.5">Potentially Affected Departments</div>
                <ul className="space-y-1 text-xs text-slate-800">
                  {affectedDepts.map((id) => (
                    <li key={id}>· {DEPT_NAMES[id] || id}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1.5">Possible Operational Consequences</div>
                <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                  {consequences.map((c, idx) => (
                    <li key={idx}>• {c}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1.5">Recommended Response-Planning Steps</div>
                <ol className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                  {steps.map((s, idx) => (
                    <li key={idx}>
                      {idx + 1}. {s}
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Admin Controls */}
            {isAdmin && (
              <div className="pt-4 border-t border-slate-200 space-y-3">
                {!data.activeSession && (
                  <div>
                    <label htmlFor="sim-notes" className="block text-xs font-medium text-slate-700 mb-1">
                      Exercise Note (Optional)
                    </label>
                    <input
                      id="sim-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Tabletop shift briefing drill"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 min-h-[40px]"
                    />
                  </div>
                )}

                <div className="flex flex-wrap gap-2.5">
                  {!data.activeSession ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleStart}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A1628] text-white text-sm font-semibold hover:bg-[#112240] disabled:opacity-50 min-h-[44px]"
                    >
                      <Play className="w-4 h-4" />
                      <span>Start Simulation</span>
                    </button>
                  ) : (
                    <>
                      {data.activeSession.status === 'Running' ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleControl('pause')}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 disabled:opacity-50 min-h-[44px]"
                        >
                          <Pause className="w-4 h-4" />
                          <span>Pause Simulation</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleControl('resume')}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-cyan-600 text-white text-sm font-semibold hover:bg-cyan-700 disabled:opacity-50 min-h-[44px]"
                        >
                          <Play className="w-4 h-4" />
                          <span>Resume Simulation</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleControl('end')}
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
                    onClick={() => handleControl('reset')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 min-h-[44px]"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset Simulation</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Simulation Session History */}
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900">Simulation Session History</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Scenario</th>
                    <th className="py-2 pr-3 font-semibold">Status</th>
                    <th className="py-2 pr-3 font-semibold">Initiated By</th>
                    <th className="py-2 font-semibold">Started</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.sessions.map((sess) => (
                    <tr key={sess.id}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900">{sess.scenario_name}</td>
                      <td className="py-2.5 pr-3">
                        <StatusIndicator status={sess.status} />
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">{sess.initiated_by_name}</td>
                      <td className="py-2.5 font-mono text-slate-500 tabular-nums">
                        {formatTimestamp(sess.started_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
