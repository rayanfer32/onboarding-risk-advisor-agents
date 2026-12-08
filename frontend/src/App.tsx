import { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { NewCaseModal } from './components/NewCaseModal';
import type { AgentName, AutonomyMode, CaseDetail, CaseSummary } from './types';

const STATUS_BADGE: Record<string, string> = {
  NEW: 'bg-slate-100 text-slate-700',
  RUNNING: 'bg-blue-100 text-blue-700',
  AWAITING_APPROVAL: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-emerald-100 text-emerald-800',
  REJECTED: 'bg-red-100 text-red-800',
  INFO_REQUESTED: 'bg-purple-100 text-purple-800',
  FAILED: 'bg-red-100 text-red-800',
};

const REC_BADGE: Record<string, string> = {
  APPROVE: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  REJECT: 'bg-red-100 text-red-800 border-red-300',
  REFER_MANUAL_REVIEW: 'bg-amber-100 text-amber-800 border-amber-300',
};

export default function App() {
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CaseDetail | null>(null);
  const [llmMode, setLlmMode] = useState<string>('...');
  const [autonomyMode, setAutonomyMode] = useState<AutonomyMode>('HUMAN_REVIEW_ON_EXCEPTION');
  const [simulateFailure, setSimulateFailure] = useState<AgentName | ''>('');
  const [running, setRunning] = useState(false);
  const [decisionNotes, setDecisionNotes] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function refreshCases(selectId?: string) {
    const list = await api.listCases();
    setCases(list);
    const target = selectId ?? selectedId ?? list[0]?.id ?? null;
    if (target) {
      setSelectedId(target);
      const d = await api.getCase(target);
      setDetail(d);
      setAutonomyMode(d.autonomyMode);
    }
  }

  useEffect(() => {
    api.health().then((h) => setLlmMode(h.llmMode)).catch(() => setLlmMode('offline'));
    refreshCases().catch((err) => setError(err.message));
  }, []);

  async function handleSelectCase(id: string) {
    setError(null);
    setSelectedId(id);
    const d = await api.getCase(id);
    setDetail(d);
    setAutonomyMode(d.autonomyMode);
  }

  async function handleRunReview() {
    if (!detail) return;
    setRunning(true);
    setError(null);
    try {
      await api.runReview(detail.id, {
        autonomyMode,
        simulateFailureAgent: simulateFailure || null,
      });
      await refreshCases(detail.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review failed');
    } finally {
      setRunning(false);
    }
  }

  async function handleDecision(
    action: 'APPROVE_ONBOARDING' | 'REJECT_ONBOARDING' | 'REQUEST_MORE_INFO',
  ) {
    if (!detail) return;
    setError(null);
    try {
      await api.submitDecision(detail.id, {
        action,
        notes: decisionNotes,
        runId: detail.runs[0]?.id,
      });
      setDecisionNotes('');
      await refreshCases(detail.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Decision failed');
    }
  }

  async function handleUploadJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const created = await api.createCase({
        title: parsed.title || file.name.replace(/\.json$/i, ''),
        autonomyMode: parsed.autonomyMode || 'HUMAN_APPROVAL_REQUIRED',
        payload: parsed.payload ?? parsed,
      });
      await refreshCases(created.id);
    } catch (err) {
      setError(err instanceof Error ? `JSON upload failed: ${err.message}` : 'Invalid JSON');
    } finally {
      e.target.value = '';
    }
  }

  const rec = detail?.latestRecommendation;
  const keyFactors: string[] = rec ? JSON.parse(rec.key_factors_json) : [];
  const degradedAgents: string[] = rec ? JSON.parse(rec.degraded_agents_json) : [];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-6 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Multi-Agent Onboarding Case Reviewer
            </h1>
            <p className="text-xs text-slate-500">
              Synthetic Banking KYC/AML Collaboration Workbench
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            LLM Mode: {llmMode}
          </span>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 p-6 lg:grid-cols-12">
        {/* Left Sidebar: Case List */}
        <aside className="space-y-3 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
              Onboarding Cases ({cases.length})
            </h2>
            <div className="flex gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
              >
                Upload JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleUploadJson}
                className="hidden"
              />
              <button
                onClick={() => setShowNewModal(true)}
                className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
              >
                + New Case
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {cases.map((c) => (
              <button
                key={c.id}
                onClick={() => handleSelectCase(c.id)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  selectedId === c.id
                    ? 'border-slate-900 bg-white shadow-sm'
                    : 'border-slate-200 bg-white/70 hover:bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-slate-900">{c.title}</p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      STATUS_BADGE[c.status] ?? 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Mode: {c.autonomy_mode === 'HUMAN_REVIEW_ON_EXCEPTION' ? 'Exception' : 'Approval Required'}
                </p>
              </button>
            ))}
          </div>
        </aside>

        {/* Right Main Area */}
        <section className="space-y-5 lg:col-span-8">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {!detail ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Select or create a synthetic onboarding case to begin.
            </div>
          ) : (
            <>
              {/* Case Header & Orchestrator Controls */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-semibold text-slate-900">{detail.title}</h2>
                    <p className="text-xs text-slate-500">Case ID: {detail.id}</p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      STATUS_BADGE[detail.status] ?? 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {detail.status}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Autonomy Mode
                    </label>
                    <select
                      value={autonomyMode}
                      onChange={(e) => setAutonomyMode(e.target.value as AutonomyMode)}
                      className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    >
                      <option value="HUMAN_APPROVAL_REQUIRED">1. Human Approval Required</option>
                      <option value="HUMAN_REVIEW_ON_EXCEPTION">2. Human Review Only on Exception</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Simulate Agent Failure (Demo)
                    </label>
                    <select
                      value={simulateFailure}
                      onChange={(e) => setSimulateFailure(e.target.value as AgentName | '')}
                      className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    >
                      <option value="">None (Normal Run)</option>
                      <option value="DOCUMENT_COMPLETENESS">Fail Document Agent</option>
                      <option value="IDENTITY_CONSISTENCY">Fail Identity Agent</option>
                      <option value="RISK_INDICATOR">Fail Risk Agent</option>
                      <option value="RECOMMENDATION">Fail Recommendation Agent</option>
                    </select>
                  </div>

                  <button
                    onClick={handleRunReview}
                    disabled={running}
                    className="ml-auto rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {running ? 'Running Agents...' : 'Run Multi-Agent Review'}
                  </button>
                </div>
              </div>

              {/* Case Data Summary */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 text-xs md:grid-cols-3">
                <div>
                  <h3 className="font-semibold text-slate-800">Customer & Identity</h3>
                  <p className="mt-1 text-slate-600">Name: {detail.payload.customerProfile.fullName}</p>
                  <p className="text-slate-600">Nationality: {detail.payload.customerProfile.nationality}</p>
                  <p className="text-slate-600">
                    ID: {detail.payload.identityDetails.documentType} ({detail.payload.identityDetails.issuingCountry})
                  </p>
                  <p className="text-slate-600">Name on ID: {detail.payload.identityDetails.nameOnDocument}</p>
                  <p className="text-slate-600">Expires: {detail.payload.identityDetails.expiryDate}</p>
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800">Address & Employment</h3>
                  <p className="mt-1 text-slate-600">
                    {detail.payload.addressDetails.city}, {detail.payload.addressDetails.country}
                  </p>
                  <p className="text-slate-600">
                    {detail.payload.employmentInfo.status} — {detail.payload.employmentInfo.employerOrCompanyName}
                  </p>
                  <p className="text-slate-600">
                    Income: ${detail.payload.employmentInfo.annualIncomeUsd.toLocaleString()}/yr
                  </p>
                  <p className="text-slate-600">
                    Expected Vol: ${detail.payload.riskIndicators.expectedMonthlyVolumeUsd.toLocaleString()}/mo
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800">Documents & Risk Signals</h3>
                  <ul className="mt-1 space-y-0.5 text-slate-600">
                    {detail.payload.supportingDocuments.map((d, i) => (
                      <li key={i}>
                        {d.type}: <span className="font-medium">{d.status}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1.5 text-slate-600">
                    PEP: {detail.payload.riskIndicators.pepStatus ? 'YES' : 'No'} | Sanctions:{' '}
                    {detail.payload.riskIndicators.sanctionsHit ? 'YES' : 'No'}
                  </p>
                </div>
              </div>

              {/* AI Recommendation vs Executable Action */}
              {rec && (
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
                      AI Advisory Recommendation
                    </h3>
                    <span
                      className={`rounded-lg border px-3 py-1 text-xs font-bold ${
                        REC_BADGE[rec.recommendation] ?? 'bg-slate-100'
                      }`}
                    >
                      {rec.recommendation} ({Math.round(rec.confidence * 100)}% confidence)
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-800">{rec.basis}</p>
                  {keyFactors.length > 0 && (
                    <ul className="mt-2 list-disc pl-5 text-xs text-slate-600">
                      {keyFactors.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  )}
                  {degradedAgents.length > 0 && (
                    <p className="mt-2 rounded bg-amber-50 px-2.5 py-1 text-xs text-amber-800">
                      Degraded agents: {degradedAgents.join(', ')}
                    </p>
                  )}

                  {detail.status === 'AWAITING_APPROVAL' && (
                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <h4 className="text-xs font-semibold uppercase text-slate-600">
                        Human Executable Decision
                      </h4>
                      <input
                        value={decisionNotes}
                        onChange={(e) => setDecisionNotes(e.target.value)}
                        placeholder="Optional reviewer notes..."
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                      />
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          onClick={() => handleDecision('APPROVE_ONBOARDING')}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Approve Onboarding
                        </button>
                        <button
                          onClick={() => handleDecision('REJECT_ONBOARDING')}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                        >
                          Reject Onboarding
                        </button>
                        <button
                          onClick={() => handleDecision('REQUEST_MORE_INFO')}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Request More Info
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Execution Trace & Agent Findings */}
              {detail.latestExecutions.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-600">
                    Execution Trace & Agent Findings
                  </h3>
                  <div className="space-y-3">
                    {detail.latestExecutions.map((exec) => {
                      const output = exec.output_json ? JSON.parse(exec.output_json) : null;
                      return (
                        <div
                          key={exec.id}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              Step {exec.step_order}: {exec.agent_name}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-slate-500">
                                Attempts: {exec.attempts} | {exec.duration_ms}ms
                              </span>
                              <span
                                className={`rounded px-2 py-0.5 font-semibold ${
                                  exec.status === 'COMPLETED'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {exec.status}
                              </span>
                            </div>
                          </div>
                          {exec.error_message && (
                            <p className="mt-1.5 text-red-700">Error: {exec.error_message}</p>
                          )}
                          {output && (
                            <pre className="mt-2 overflow-x-auto rounded bg-white p-2 text-[11px] text-slate-700">
                              {JSON.stringify(output, null, 2)}
                            </pre>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Audit Action Log */}
              {detail.auditActions.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-600">
                    Executable Audit Trail
                  </h3>
                  <div className="space-y-2 text-xs">
                    {detail.auditActions.map((act) => (
                      <div
                        key={act.id}
                        className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">{act.action}</span>
                          <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium">
                            {act.actor_type}
                          </span>
                          <p className="mt-0.5 text-slate-600">{act.notes}</p>
                        </div>
                        <span className="text-slate-400">
                          {new Date(act.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {showNewModal && (
        <NewCaseModal
          onClose={() => setShowNewModal(false)}
          onCreate={async (data) => {
            const created = await api.createCase(data);
            await refreshCases(created.id);
          }}
        />
      )}
    </div>
  );
}
