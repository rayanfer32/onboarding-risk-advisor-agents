import crypto from 'node:crypto';
import type { SqliteDb } from '../db/database.js';
import { documentAgent } from '../agents/documentAgent.js';
import { identityAgent } from '../agents/identityAgent.js';
import { recommendationAgent } from '../agents/recommendationAgent.js';
import { riskAgent } from '../agents/riskAgent.js';
import type { SpecializedAgent } from '../agents/types.js';
import type { LLMClient } from '../llm/client.js';
import {
  OnboardingCasePayloadSchema,
  type AgentName,
  type AgentResult,
  type AutonomyMode,
  type CaseStatus,
  type RecommendationOutput,
} from '../types/domain.js';

const MAX_ATTEMPTS = 3;
const AUTO_APPROVE_CONFIDENCE_THRESHOLD = 0.85;

export interface RunReviewOptions {
  caseId: string;
  autonomyMode: AutonomyMode;
  simulateFailureAgent?: AgentName | null;
}

export interface RunReviewResult {
  runId: string;
  caseId: string;
  caseStatus: CaseStatus;
  runStatus: string;
  autonomyMode: AutonomyMode;
  recommendation: RecommendationOutput;
  autoExecuted: boolean;
}

export async function runOnboardingReview(
  db: SqliteDb,
  llmClient: LLMClient,
  options: RunReviewOptions,
): Promise<RunReviewResult> {
  const caseRow = db
    .prepare('SELECT id, payload_json FROM cases WHERE id = ?')
    .get(options.caseId) as { id: string; payload_json: string } | undefined;

  if (!caseRow) {
    throw new Error(`Case not found: ${options.caseId}`);
  }

  const payload = OnboardingCasePayloadSchema.parse(JSON.parse(caseRow.payload_json));
  const runId = `run-${crypto.randomUUID().slice(0, 8)}`;
  const startedAt = new Date().toISOString();

  db.prepare(
    `INSERT INTO workflow_runs (id, case_id, autonomy_mode, status, started_at)
     VALUES (?, ?, ?, 'RUNNING', ?)`,
  ).run(runId, options.caseId, options.autonomyMode, startedAt);

  db.prepare(
    `UPDATE cases SET status = 'RUNNING', autonomy_mode = ?, updated_at = ? WHERE id = ?`,
  ).run(options.autonomyMode, startedAt, options.caseId);

  const degradedAgents: AgentName[] = [];

  // Stage 1: Specialist Agents (Document, Identity, Risk)
  const docResult = await executeAgentWithRetry(
    db,
    runId,
    1,
    documentAgent,
    payload,
    llmClient,
    options.simulateFailureAgent,
  );
  if (docResult.status !== 'COMPLETED') degradedAgents.push('DOCUMENT_COMPLETENESS');

  const identityResult = await executeAgentWithRetry(
    db,
    runId,
    2,
    identityAgent,
    payload,
    llmClient,
    options.simulateFailureAgent,
  );
  if (identityResult.status !== 'COMPLETED') degradedAgents.push('IDENTITY_CONSISTENCY');

  const riskResult = await executeAgentWithRetry(
    db,
    runId,
    3,
    riskAgent,
    payload,
    llmClient,
    options.simulateFailureAgent,
  );
  if (riskResult.status !== 'COMPLETED') degradedAgents.push('RISK_INDICATOR');

  // Stage 2: Recommendation Agent (Controlled Handoff)
  const recInput = {
    docOutput: docResult.output,
    identityOutput: identityResult.output,
    riskOutput: riskResult.output,
    degradedAgents,
  };

  const recResult = await executeAgentWithRetry(
    db,
    runId,
    4,
    recommendationAgent,
    recInput,
    llmClient,
    options.simulateFailureAgent,
  );

  let finalRecommendation: RecommendationOutput;
  if (recResult.output) {
    finalRecommendation = recResult.output;
  } else {
    const allDegraded: AgentName[] = [...degradedAgents, 'RECOMMENDATION'];
    finalRecommendation = {
      recommendation: 'REFER_MANUAL_REVIEW',
      confidence: 0,
      basis: `Recommendation agent failed after ${recResult.attempts} attempts (${recResult.error ?? 'unknown error'}). Safe fallback applied.`,
      keyFactors: ['Recommendation agent failure', ...allDegraded.map((a) => `Degraded: ${a}`)],
      degradedAgents: allDegraded,
    };
  }

  const now = new Date().toISOString();

  // Persist AI Recommendation (advisory only, separated from executable actions)
  db.prepare(
    `INSERT INTO recommendations
     (id, run_id, case_id, recommendation, confidence, basis, key_factors_json, degraded_agents_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    `rec-${crypto.randomUUID().slice(0, 8)}`,
    runId,
    options.caseId,
    finalRecommendation.recommendation,
    finalRecommendation.confidence,
    finalRecommendation.basis,
    JSON.stringify(finalRecommendation.keyFactors),
    JSON.stringify(finalRecommendation.degradedAgents),
    now,
  );

  // Autonomy Policy Gate
  const canAutoApprove =
    options.autonomyMode === 'HUMAN_REVIEW_ON_EXCEPTION' &&
    finalRecommendation.recommendation === 'APPROVE' &&
    riskResult.output?.riskLevel === 'LOW' &&
    finalRecommendation.confidence >= AUTO_APPROVE_CONFIDENCE_THRESHOLD &&
    finalRecommendation.degradedAgents.length === 0;

  let caseStatus: CaseStatus = 'AWAITING_APPROVAL';
  let runStatus = 'AWAITING_APPROVAL';
  let autoExecuted = false;

  if (canAutoApprove) {
    caseStatus = 'APPROVED';
    runStatus = 'COMPLETED';
    autoExecuted = true;
    db.prepare(
      `INSERT INTO audit_actions (id, case_id, run_id, actor_type, action, notes, created_at)
       VALUES (?, ?, ?, 'AUTONOMOUS_POLICY', 'APPROVE_ONBOARDING', ?, ?)`,
    ).run(
      `act-${crypto.randomUUID().slice(0, 8)}`,
      options.caseId,
      runId,
      `Auto-approved under HUMAN_REVIEW_ON_EXCEPTION (confidence ${finalRecommendation.confidence.toFixed(2)}, risk LOW).`,
      now,
    );
  }

  db.prepare(`UPDATE workflow_runs SET status = ?, completed_at = ? WHERE id = ?`).run(
    runStatus,
    now,
    runId,
  );
  db.prepare(`UPDATE cases SET status = ?, updated_at = ? WHERE id = ?`).run(
    caseStatus,
    now,
    options.caseId,
  );

  return {
    runId,
    caseId: options.caseId,
    caseStatus,
    runStatus,
    autonomyMode: options.autonomyMode,
    recommendation: finalRecommendation,
    autoExecuted,
  };
}

async function executeAgentWithRetry<TInput, TOutput>(
  db: SqliteDb,
  runId: string,
  stepOrder: number,
  agent: SpecializedAgent<TInput, TOutput>,
  input: TInput,
  llmClient: LLMClient,
  simulateFailureAgent?: AgentName | null,
): Promise<AgentResult<TOutput>> {
  const start = Date.now();
  let lastError = '';

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      if (simulateFailureAgent === agent.name) {
        throw new Error(`Simulated failure/malformed output on ${agent.name} (attempt ${attempt})`);
      }
      const output = await agent.execute(input, llmClient);
      const durationMs = Date.now() - start;

      db.prepare(
        `INSERT INTO agent_executions
         (id, run_id, agent_name, step_order, status, attempts, input_json, output_json, error_message, duration_ms, created_at)
         VALUES (?, ?, ?, ?, 'COMPLETED', ?, ?, ?, NULL, ?, ?)`,
      ).run(
        `exec-${crypto.randomUUID().slice(0, 8)}`,
        runId,
        agent.name,
        stepOrder,
        attempt,
        JSON.stringify(input),
        JSON.stringify(output),
        durationMs,
        new Date().toISOString(),
      );

      return {
        agentName: agent.name,
        status: 'COMPLETED',
        attempts: attempt,
        durationMs,
        output,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  const durationMs = Date.now() - start;
  db.prepare(
    `INSERT INTO agent_executions
     (id, run_id, agent_name, step_order, status, attempts, input_json, output_json, error_message, duration_ms, created_at)
     VALUES (?, ?, ?, ?, 'DEGRADED', ?, ?, NULL, ?, ?, ?)`,
  ).run(
    `exec-${crypto.randomUUID().slice(0, 8)}`,
    runId,
    agent.name,
    stepOrder,
    MAX_ATTEMPTS,
    JSON.stringify(input),
    lastError,
    durationMs,
    new Date().toISOString(),
  );

  return {
    agentName: agent.name,
    status: 'DEGRADED',
    attempts: MAX_ATTEMPTS,
    durationMs,
    output: null,
    error: lastError,
  };
}
