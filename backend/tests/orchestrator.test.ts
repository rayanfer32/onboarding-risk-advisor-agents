import { describe, expect, it } from 'vitest';
import { createDatabase } from '../src/db/database.js';
import { seedIfEmpty } from '../src/db/seed.js';
import { MockLLMClient } from '../src/llm/client.js';
import { runOnboardingReview } from '../src/orchestrator/orchestrator.js';

function setupTestDb() {
  const db = createDatabase(':memory:');
  seedIfEmpty(db);
  return db;
}

describe('Multi-Agent Onboarding Orchestrator', () => {
  it('auto-approves a clean low-risk case under HUMAN_REVIEW_ON_EXCEPTION', async () => {
    const db = setupTestDb();
    const llm = new MockLLMClient();

    const result = await runOnboardingReview(db, llm, {
      caseId: 'case-clean-retail-001',
      autonomyMode: 'HUMAN_REVIEW_ON_EXCEPTION',
    });

    expect(result.recommendation.recommendation).toBe('APPROVE');
    expect(result.autoExecuted).toBe(true);
    expect(result.caseStatus).toBe('APPROVED');

    const actions = db
      .prepare('SELECT actor_type, action FROM audit_actions WHERE case_id = ?')
      .all('case-clean-retail-001') as Array<{ actor_type: string; action: string }>;
    expect(actions).toHaveLength(1);
    expect(actions[0]).toEqual({
      actor_type: 'AUTONOMOUS_POLICY',
      action: 'APPROVE_ONBOARDING',
    });
  });

  it('pauses at AWAITING_APPROVAL for a clean case under HUMAN_APPROVAL_REQUIRED', async () => {
    const db = setupTestDb();
    const llm = new MockLLMClient();

    const result = await runOnboardingReview(db, llm, {
      caseId: 'case-clean-retail-001',
      autonomyMode: 'HUMAN_APPROVAL_REQUIRED',
    });

    expect(result.recommendation.recommendation).toBe('APPROVE');
    expect(result.autoExecuted).toBe(false);
    expect(result.caseStatus).toBe('AWAITING_APPROVAL');

    const actions = db
      .prepare('SELECT * FROM audit_actions WHERE case_id = ?')
      .all('case-clean-retail-001');
    expect(actions).toHaveLength(0);
  });

  it('routes high-risk PEP/sanctions case to AWAITING_APPROVAL even in exception mode', async () => {
    const db = setupTestDb();
    const llm = new MockLLMClient();

    const result = await runOnboardingReview(db, llm, {
      caseId: 'case-high-risk-pep-004',
      autonomyMode: 'HUMAN_REVIEW_ON_EXCEPTION',
    });

    expect(result.recommendation.recommendation).toBe('REJECT');
    expect(result.autoExecuted).toBe(false);
    expect(result.caseStatus).toBe('AWAITING_APPROVAL');
  });

  it('retries on agent failure, degrades gracefully, and forces REFER_MANUAL_REVIEW', async () => {
    const db = setupTestDb();
    const llm = new MockLLMClient();

    const result = await runOnboardingReview(db, llm, {
      caseId: 'case-clean-retail-001',
      autonomyMode: 'HUMAN_REVIEW_ON_EXCEPTION',
      simulateFailureAgent: 'IDENTITY_CONSISTENCY',
    });

    expect(result.recommendation.recommendation).toBe('REFER_MANUAL_REVIEW');
    expect(result.recommendation.degradedAgents).toContain('IDENTITY_CONSISTENCY');
    expect(result.autoExecuted).toBe(false);
    expect(result.caseStatus).toBe('AWAITING_APPROVAL');

    const execRow = db
      .prepare(
        `SELECT status, attempts, error_message FROM agent_executions
         WHERE run_id = ? AND agent_name = 'IDENTITY_CONSISTENCY'`,
      )
      .get(result.runId) as { status: string; attempts: number; error_message: string };

    expect(execRow.status).toBe('DEGRADED');
    expect(execRow.attempts).toBe(3);
    expect(execRow.error_message).toContain('Simulated failure');
  });
});
