import { useCallback, useEffect, useState } from 'react';
import { apiFetch, formatTimestamp } from '../api.ts';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import type { DepartmentImpactRecord, SimulationSession } from '../types.ts';

interface ImpactResponse {
  session: SimulationSession | null;
  impacts: DepartmentImpactRecord[];
  sessions: { id: string; scenario_name: string; status: string; started_at: string }[];
}

const IMPACT_SCORE: Record<string, number> = {
  Low: 25,
  Moderate: 55,
  High: 80,
  Critical: 100,
};

const IMPACT_BAR_COLOR: Record<string, string> = {
  Low: 'bg-emerald-500',
  Moderate: 'bg-amber-400',
  High: 'bg-orange-500',
  Critical: 'bg-red-600',
};

export function ImpactAnalyzer() {
  const [data, setData] = useState<ImpactResponse | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (sessionId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : '';
      const res = await apiFetch<ImpactResponse>(`/api/impact-analysis${qs}`);
      setData(res);
      if (res.session && !sessionId) {
        setSelectedSessionId(res.session.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Impact Analyzer.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return <div className="h-80 rounded-xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (error || !data) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-sm text-red-800">
        {error || 'Failed to load impact analysis.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0A1628]">Patient Care Impact Analyzer</h2>
          <p className="text-sm text-slate-600 mt-1">
            Rule-based simulation analysis of operational workflow impact. All results represent simulated planning estimates only and do not claim clinical outcomes or patient harm.
          </p>
        </div>

        {data.sessions.length > 0 && (
          <select
            value={selectedSessionId || data.session?.id || ''}
            onChange={(e) => {
              setSelectedSessionId(e.target.value);
              loadData(e.target.value);
            }}
            aria-label="Select simulation session for impact analysis"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-900 min-h-[40px]"
          >
            {data.sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.scenario_name} ({s.status})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Transparent Predefined Rules Box */}
      <div className="rounded-xl bg-slate-100 border border-slate-200 p-4 text-xs text-slate-700 space-y-1">
        <div className="font-semibold text-slate-900">Transparent Predefined Assessment Rules</div>
        <p>
          • <strong>Critical</strong>: Direct department disruption under Critical severity or Criticality Weight ≥ 10 under High severity.
          · <strong>High</strong>: Direct disruption with Criticality Weight ≥ 8 or High severity.
          · <strong>Moderate</strong>: Indirect upstream system degradation or Moderate direct impact.
          · <strong>Low</strong>: No direct or upstream system overlap.
        </p>
      </div>

      {data.impacts.length === 0 ? (
        <div className="rounded-xl bg-white border border-slate-200 p-8 text-center space-y-2">
          <div className="font-display font-semibold text-slate-900">No Impact Analysis Records for Selected Session</div>
          <p className="text-sm text-slate-600">
            Start a simulation in the Cyber Incident Simulator to generate rule-based operational impact evaluations across all six departments.
          </p>
        </div>
      ) : (
        <>
          {/* Visual Operational Impact Matrix */}
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-900">
                Simulated Operational Impact Matrix — {data.session?.scenario_name}
              </h3>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {formatTimestamp(data.session?.started_at)}
              </span>
            </div>

            <div className="space-y-3">
              {data.impacts.map((imp) => {
                const pct = IMPACT_SCORE[imp.impact_level] || 25;
                const barCls = IMPACT_BAR_COLOR[imp.impact_level] || 'bg-slate-400';
                return (
                  <div key={imp.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">{imp.department_name}</span>
                      <span className="font-mono text-slate-600">
                        {imp.is_simulated_label}: <strong>{imp.impact_level}</strong>
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div className={`h-full rounded-full ${barCls}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detailed Impact Cards */}
          <div className="grid md:grid-cols-2 gap-5">
            {data.impacts.map((imp) => {
              const systems: string[] = JSON.parse(imp.affected_systems_json);
              return (
                <div key={imp.id} className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-cyan-700">{imp.is_simulated_label}</div>
                      <h4 className="font-display text-base font-bold text-slate-900 mt-0.5">
                        {imp.department_name}
                      </h4>
                    </div>
                    <StatusIndicator status={imp.impact_level} />
                  </div>

                  <div className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Department Priority:</span> {imp.department_priority}
                    {' · '}
                    <span className="font-semibold text-slate-800">Affected Systems:</span> {systems.join(', ')}
                  </div>

                  <div className="text-sm text-slate-800 font-medium">{imp.potential_operational_impact}</div>
                  <p className="text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-100">
                    {imp.assessment_explanation}
                  </p>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
