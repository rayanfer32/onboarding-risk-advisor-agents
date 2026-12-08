import type { AgentName, AutonomyMode, CaseDetail, CaseSummary, OnboardingCasePayload } from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  health: () => request<{ ok: boolean; llmMode: string }>('/api/health'),
  listCases: () => request<CaseSummary[]>('/api/cases'),
  getCase: (id: string) => request<CaseDetail>(`/api/cases/${id}`),
  createCase: (body: {
    title: string;
    autonomyMode: AutonomyMode;
    payload: OnboardingCasePayload;
  }) =>
    request<{ id: string; title: string; status: string }>('/api/cases', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  runReview: (
    id: string,
    body: { autonomyMode: AutonomyMode; simulateFailureAgent?: AgentName | null },
  ) =>
    request(`/api/cases/${id}/review`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  submitDecision: (
    id: string,
    body: {
      action: 'APPROVE_ONBOARDING' | 'REJECT_ONBOARDING' | 'REQUEST_MORE_INFO';
      notes: string;
      runId?: string;
    },
  ) =>
    request(`/api/cases/${id}/decision`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};
