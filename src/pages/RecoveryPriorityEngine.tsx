import { useCallback, useEffect, useState } from 'react';
import { apiFetch, formatTimestamp } from '../api.ts';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type { RecoveryTask } from '../types.ts';

export function RecoveryPriorityEngine() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Hospital Admin';

  const [tasks, setTasks] = useState<RecoveryTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ tasks: RecoveryTask[] }>('/api/recovery-tasks');
      setTasks(res.tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load recovery tasks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const updateStatus = async (id: string, status: 'Pending' | 'In Progress' | 'Completed') => {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/api/recovery-tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback(`Updated recovery task status to "${status}".`);
      await loadTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update recovery task.');
    }
  };

  if (loading) {
    return <div className="h-64 rounded-xl bg-white border border-slate-200 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#0A1628]">Recovery Priority Engine</h2>
        <p className="text-sm text-slate-600 mt-1">
          Rule-based recovery sequencing weighted by department criticality, dependent systems, incident severity, and infrastructure prerequisites.
        </p>
      </div>

      <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
        Planning Aid Notice: Priority scores shown here are deterministic simulation aids for recovery sequencing and are not clinically validated.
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

      {tasks.length === 0 ? (
        <div className="rounded-xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-600">
          No recovery tasks queued. Start a simulation to generate prioritized recovery steps.
        </div>
      ) : (
        <div className="space-y-4">
          {tasks.map((task) => {
            const systems: string[] = JSON.parse(task.related_systems_json);
            return (
              <div key={task.id} className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-slate-600 tabular-nums">
                      <span className="font-semibold text-[#0A1628]">Sequence #{task.suggested_sequence}</span>
                      <span>·</span>
                      <span>Score {task.priority_score}/100</span>
                      <span>·</span>
                      <span>{task.department_name}</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-slate-900">{task.task_title}</h3>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <StatusIndicator status={task.priority_category} />
                    <StatusIndicator status={task.status} />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-700">
                  <div>
                    <span className="font-semibold text-slate-900">Related Systems:</span> {systems.join(', ')}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">Dependencies:</span> {task.dependencies_text}
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{task.priority_rationale}</p>

                <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <span className="font-mono text-slate-500 tabular-nums">
                    Updated {formatTimestamp(task.updated_at)}
                    {task.updated_by ? ` by ${task.updated_by}` : ''}
                  </span>

                  {isAdmin && (
                    <div className="flex flex-wrap gap-2">
                      {(['Pending', 'In Progress', 'Completed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={task.status === st}
                          onClick={() => updateStatus(task.id, st)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[34px] ${
                            task.status === st
                              ? 'bg-[#0A1628] text-white'
                              : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
