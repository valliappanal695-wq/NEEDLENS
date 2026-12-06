import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiFetch, formatTimestamp } from '../api.ts';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import type { ConnectedSystem, SystemDependency } from '../types.ts';

interface DependencyMapResponse {
  systems: ConnectedSystem[];
  dependencies: SystemDependency[];
}

function nodeColors(status: string) {
  if (status === 'Disrupted') {
    return { stroke: '#ef4444', fill: '#3f151b', badge: '#fca5a5', label: 'Simulated Disruption' };
  }
  if (status === 'Warning') {
    return { stroke: '#f97316', fill: '#3b210e', badge: '#fdba74', label: 'Warning' };
  }
  return { stroke: '#22c55e', fill: '#0d2b22', badge: '#86efac', label: 'Normal' };
}

export function DependencyMap() {
  const [data, setData] = useState<DependencyMapResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string>('sys-ehr');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<DependencyMapResponse>('/api/dependency-map');
      setData(res);
      if (res.systems.length > 0 && !res.systems.some((s) => s.id === selectedId)) {
        setSelectedId(res.systems[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Dependency Map.');
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return <div className="h-96 rounded-xl bg-white border border-slate-200 animate-pulse" />;
  }

  if (error || !data) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-sm text-red-800">
        {error || 'Failed to load dependency map.'}
      </div>
    );
  }

  const selectedSystem = data.systems.find((s) => s.id === selectedId) || data.systems[0];
  const upstream = data.dependencies
    .filter((d) => d.target_system_id === selectedSystem.id)
    .map((d) => ({
      edge: d,
      system: data.systems.find((s) => s.id === d.source_system_id),
    }));
  const downstream = data.dependencies
    .filter((d) => d.source_system_id === selectedSystem.id)
    .map((d) => ({
      edge: d,
      system: data.systems.find((s) => s.id === d.target_system_id),
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0A1628]">
            Medical Device &amp; System Dependency Map
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Interactive synthetic architecture map linking digital clinical systems and hospital departments. Select any node to inspect dependencies.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[40px] self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Map</span>
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Interactive SVG Graph */}
        <div className="lg:col-span-8 rounded-xl bg-[#0A1628] border border-slate-800 p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
            <span className="font-medium text-white">Synthetic System Topology (Click any node)</span>
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Normal
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-orange-500 inline-block" /> Warning
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-500 inline-block" /> Simulated Disruption
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <svg
              viewBox="0 0 860 490"
              className="w-full min-w-[540px] h-auto select-none"
              role="img"
              aria-label="Interactive hospital system dependency map"
            >
              <defs>
                <marker id="arrowCyan" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="#06b6d4" />
                </marker>
                <marker id="arrowAlert" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="#f97316" />
                </marker>
              </defs>

              {/* Edges */}
              {data.dependencies.map((edge) => {
                const src = data.systems.find((s) => s.id === edge.source_system_id);
                const tgt = data.systems.find((s) => s.id === edge.target_system_id);
                if (!src || !tgt) return null;

                const isRelated =
                  src.id === selectedSystem.id || tgt.id === selectedSystem.id;
                const isImpaired =
                  src.operational_status !== 'Normal' || tgt.operational_status !== 'Normal';

                return (
                  <line
                    key={edge.id}
                    x1={src.node_x + 75}
                    y1={src.node_y + 28}
                    x2={tgt.node_x + 75}
                    y2={tgt.node_y + 28}
                    stroke={isImpaired ? '#f97316' : isRelated ? '#22d3ee' : '#334155'}
                    strokeWidth={isRelated ? 2.5 : 1.6}
                    strokeOpacity={isRelated ? 1 : 0.75}
                    strokeDasharray={isImpaired ? '5 4' : undefined}
                    markerEnd={isImpaired ? 'url(#arrowAlert)' : 'url(#arrowCyan)'}
                  />
                );
              })}

              {/* Nodes */}
              {data.systems.map((sys) => {
                const c = nodeColors(sys.operational_status);
                const isSelected = sys.id === selectedSystem.id;
                return (
                  <g
                    key={sys.id}
                    onClick={() => setSelectedId(sys.id)}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(sys.id);
                      }
                    }}
                  >
                    <rect
                      x={sys.node_x}
                      y={sys.node_y}
                      width={150}
                      height={58}
                      rx={10}
                      fill={c.fill}
                      stroke={isSelected ? '#22d3ee' : c.stroke}
                      strokeWidth={isSelected ? 3 : 2}
                    />
                    <text
                      x={sys.node_x + 75}
                      y={sys.node_y + 22}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="700"
                    >
                      {sys.code}
                    </text>
                    <text
                      x={sys.node_x + 75}
                      y={sys.node_y + 38}
                      textAnchor="middle"
                      fill="#cbd5e1"
                      fontSize="9"
                    >
                      {sys.name.length > 22 ? `${sys.name.slice(0, 21)}…` : sys.name}
                    </text>
                    <text
                      x={sys.node_x + 75}
                      y={sys.node_y + 51}
                      textAnchor="middle"
                      fill={c.badge}
                      fontSize="8.5"
                      fontWeight="600"
                    >
                      {c.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Mobile-friendly quick system selector chips */}
          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
            {data.systems.map((sys) => (
              <button
                key={sys.id}
                type="button"
                onClick={() => setSelectedId(sys.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[34px] ${
                  sys.id === selectedSystem.id
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {sys.code}
              </button>
            ))}
          </div>
        </div>

        {/* Node Details Inspector */}
        <div className="lg:col-span-4 rounded-xl bg-white border border-slate-200 p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-cyan-700">{selectedSystem.code}</span>
              <StatusIndicator
                status={
                  selectedSystem.operational_status === 'Disrupted'
                    ? 'Simulated Disruption'
                    : selectedSystem.operational_status
                }
              />
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 mt-1">
              {selectedSystem.name}
            </h3>
            <div className="text-xs text-slate-500 mt-0.5">
              Connected Department: <span className="font-semibold text-slate-800">{selectedSystem.department_name}</span>
            </div>
          </div>

          <div className="space-y-3 text-sm border-t border-slate-100 pt-4">
            <div>
              <div className="text-xs font-semibold text-slate-500">Potential Operational Impact</div>
              <p className="text-slate-700 mt-1 text-xs leading-relaxed">
                {selectedSystem.potential_operational_impact}
              </p>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-500">Recovery Dependencies</div>
              <p className="text-slate-700 mt-1 text-xs leading-relaxed">
                {selectedSystem.recovery_dependencies}
              </p>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-500">Upstream Dependencies ({upstream.length})</div>
              {upstream.length === 0 ? (
                <p className="text-xs text-slate-500 mt-1">Core foundational tier (no upstream software dependency).</p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {upstream.map((u) => (
                    <li key={u.edge.id} className="text-xs text-slate-700 flex items-center justify-between">
                      <span>{u.system?.name}</span>
                      <span className="font-mono text-[11px] text-slate-500">{u.edge.criticality}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-500">Dependent Systems ({downstream.length})</div>
              {downstream.length === 0 ? (
                <p className="text-xs text-slate-500 mt-1">Leaf clinical application tier.</p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {downstream.map((d) => (
                    <li key={d.edge.id} className="text-xs text-slate-700 flex items-center justify-between">
                      <span>{d.system?.name}</span>
                      <span className="font-mono text-[11px] text-slate-500">{d.edge.dependency_type}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 font-mono tabular-nums">
            Synthetic node only · Updated {formatTimestamp(selectedSystem.updated_at)}
          </div>
        </div>
      </div>
    </div>
  );
}
