import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { apiFetch, formatTimestamp } from '../api.ts';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type { SafeAlternative } from '../types.ts';

interface SafeAltResponse {
  items: SafeAlternative[];
  departments: { id: string; name: string }[];
}

export function SafeAlternativePlanner() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Hospital Admin';

  const [data, setData] = useState<SafeAltResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [showForm, setShowForm] = useState(false);

  const [departmentId, setDepartmentId] = useState('dept-ed');
  const [category, setCategory] = useState('Approved Downtime Documentation');
  const [proposedAlternative, setProposedAlternative] = useState('');
  const [reason, setReason] = useState('');
  const [requiredStaffApproval, setRequiredStaffApproval] = useState('');
  const [priority, setPriority] = useState<'Critical' | 'High' | 'Medium' | 'Low'>('High');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await apiFetch<SafeAltResponse>('/api/safe-alternatives');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load safe alternatives.');
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePropose = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (!proposedAlternative.trim() || !reason.trim() || !requiredStaffApproval.trim()) {
      setError('Please fill in proposed alternative, reason, and required staff approval.');
      return;
    }

    setBusy(true);
    try {
      await apiFetch('/api/safe-alternatives', {
        method: 'POST',
        body: JSON.stringify({
          departmentId,
          category,
          proposedAlternative,
          reason,
          requiredStaffApproval,
          priority,
        }),
      });
      setProposedAlternative('');
      setReason('');
      setRequiredStaffApproval('');
      setShowForm(false);
      setFeedback('Continuity alternative submitted for authorized staff review.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create proposal.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/api/safe-alternatives/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback(`Updated workflow status to "${status}".`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  if (!data) {
    return <div className="h-64 rounded-xl bg-white border border-slate-200 animate-pulse" />;
  }

  const filtered =
    statusFilter === 'All'
      ? data.items
      : data.items.filter((i) => i.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0A1628]">Safe Alternative Planner</h2>
          <p className="text-sm text-slate-600 mt-1">
            Operational continuity planning options requiring authorized hospital staff approval. Does not provide medical or treatment alternatives.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0A1628] text-white text-xs font-semibold hover:bg-[#112240] min-h-[40px] self-start"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? 'Close Form' : 'Propose Continuity Option'}</span>
        </button>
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

      {showForm && (
        <form onSubmit={handlePropose} className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900">
            Propose Continuity Planning Alternative
          </h3>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="alt-dept" className="block text-xs font-semibold text-slate-700 mb-1">
                Affected Department
              </label>
              <select
                id="alt-dept"
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
              >
                {data.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="alt-cat" className="block text-xs font-semibold text-slate-700 mb-1">
                Planning Category
              </label>
              <select
                id="alt-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
              >
                <option>Approved Downtime Documentation</option>
                <option>Authorized Communication Alternative</option>
                <option>Manual Coordination Workflow</option>
                <option>Department-Level Escalation</option>
                <option>Approved Backup &amp; Recovery Process</option>
              </select>
            </div>
            <div>
              <label htmlFor="alt-prio" className="block text-xs font-semibold text-slate-700 mb-1">
                Priority
              </label>
              <select
                id="alt-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'Critical' | 'High' | 'Medium' | 'Low')}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="alt-prop" className="block text-xs font-semibold text-slate-700 mb-1">
              Proposed Operational Alternative
            </label>
            <input
              id="alt-prop"
              type="text"
              value={proposedAlternative}
              onChange={(e) => setProposedAlternative(e.target.value)}
              placeholder="e.g. Deploy pre-numbered downtime intake forms at Emergency triage desk"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="alt-reason" className="block text-xs font-semibold text-slate-700 mb-1">
                Reason for Alternative
              </label>
              <input
                id="alt-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Operational continuity rationale"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
              />
            </div>
            <div>
              <label htmlFor="alt-approval" className="block text-xs font-semibold text-slate-700 mb-1">
                Required Staff Approval
              </label>
              <input
                id="alt-approval"
                type="text"
                value={requiredStaffApproval}
                onChange={(e) => setRequiredStaffApproval(e.target.value)}
                placeholder="e.g. Duty Charge Nurse & Department Head"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm min-h-[40px]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-lg bg-[#0A1628] text-white text-sm font-semibold hover:bg-[#112240] disabled:opacity-50 min-h-[42px]"
          >
            {busy ? 'Submitting...' : 'Submit Continuity Proposal'}
          </button>
        </form>
      )}

      {/* Status Filter */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-200/70 rounded-lg w-fit">
        {['All', 'Proposed', 'Under Review', 'Approved', 'Rejected', 'Completed'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              statusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Alternatives List */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-600">
            No continuity alternatives match the selected filter.
          </div>
        ) : (
          filtered.map((item) => (
            <div key={item.id} className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-teal-700">
                    {item.department_name} · {item.category}
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 mt-0.5">
                    {item.proposed_alternative}
                  </h3>
                </div>
                <div className="flex items-center gap-4">
                  <StatusIndicator status={item.priority} />
                  <StatusIndicator status={item.status} />
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed">{item.reason}</p>

              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="text-slate-600">
                  <span className="font-semibold text-slate-800">Required Staff Approval:</span>{' '}
                  {item.required_staff_approval}
                  {item.reviewed_by && (
                    <span className="ml-3 text-slate-500 font-mono">
                      · Reviewed by {item.reviewed_by} ({formatTimestamp(item.reviewed_at)})
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {item.status === 'Proposed' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(item.id, 'Under Review')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Mark Under Review
                    </button>
                  )}
                  {isAdmin && item.status !== 'Approved' && item.status !== 'Completed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(item.id, 'Approved')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(item.id, 'Rejected')}
                        className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {isAdmin && item.status === 'Approved' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(item.id, 'Completed')}
                      className="px-3 py-1.5 rounded-lg bg-[#0A1628] text-white text-xs font-semibold hover:bg-[#112240]"
                    >
                      Mark Completed
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
