import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import type { SqliteDb } from '../db/database.js';
import type { LLMClient } from '../llm/client.js';
import { runOnboardingReview } from '../orchestrator/orchestrator.js';
import {
  AgentNameSchema,
  AutonomyModeSchema,
  ExecutableActionSchema,
  OnboardingCasePayloadSchema,
  type CaseStatus,
} from '../types/domain.js';

const CreateCaseBodySchema = z.object({
  title: z.string().min(1),
  autonomyMode: AutonomyModeSchema.default('HUMAN_APPROVAL_REQUIRED'),
  payload: OnboardingCasePayloadSchema,
});

const ReviewBodySchema = z.object({
  autonomyMode: AutonomyModeSchema,
  simulateFailureAgent: AgentNameSchema.nullable().optional(),
});

const DecisionBodySchema = z.object({
  action: ExecutableActionSchema,
  notes: z.string().default(''),
  runId: z.string().optional(),
});

export function createCasesRouter(db: SqliteDb, llmClient: LLMClient): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT id, title, status, autonomy_mode, created_at, updated_at
         FROM cases
         ORDER BY updated_at DESC`,
      )
      .all();
    res.json(rows);
  });

  router.get('/:id', (req, res) => {
    const caseRow = db.prepare('SELECT * FROM cases WHERE id = ?').get(req.params.id) as
      | {
          id: string;
          title: string;
          status: string;
          autonomy_mode: string;
          payload_json: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    if (!caseRow) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }

    const runs = db
      .prepare('SELECT * FROM workflow_runs WHERE case_id = ? ORDER BY started_at DESC')
      .all(req.params.id) as Array<{ id: string }>;

    const latestRunId = runs[0]?.id ?? null;
    const executions = latestRunId
      ? db
          .prepare('SELECT * FROM agent_executions WHERE run_id = ? ORDER BY step_order ASC')
          .all(latestRunId)
      : [];

    const recommendation = latestRunId
      ? db.prepare('SELECT * FROM recommendations WHERE run_id = ?').get(latestRunId)
      : null;

    const auditActions = db
      .prepare('SELECT * FROM audit_actions WHERE case_id = ? ORDER BY created_at DESC')
      .all(req.params.id);

    res.json({
      id: caseRow.id,
      title: caseRow.title,
      status: caseRow.status,
      autonomyMode: caseRow.autonomy_mode,
      payload: JSON.parse(caseRow.payload_json),
      createdAt: caseRow.created_at,
      updatedAt: caseRow.updated_at,
      runs,
      latestExecutions: executions,
      latestRecommendation: recommendation,
      auditActions,
    });
  });

  router.post('/', (req, res) => {
    const parsed = CreateCaseBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid case payload', details: parsed.error.flatten() });
      return;
    }

    const id = `case-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO cases (id, title, status, autonomy_mode, payload_json, created_at, updated_at)
       VALUES (?, ?, 'NEW', ?, ?, ?, ?)`,
    ).run(
      id,
      parsed.data.title,
      parsed.data.autonomyMode,
      JSON.stringify(parsed.data.payload),
      now,
      now,
    );

    res.status(201).json({ id, title: parsed.data.title, status: 'NEW' });
  });

  router.post('/:id/review', async (req, res) => {
    const parsed = ReviewBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid review request', details: parsed.error.flatten() });
      return;
    }

    try {
      const result = await runOnboardingReview(db, llmClient, {
        caseId: req.params.id,
        autonomyMode: parsed.data.autonomyMode,
        simulateFailureAgent: parsed.data.simulateFailureAgent ?? null,
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Review failed';
      const status = message.startsWith('Case not found') ? 404 : 500;
      res.status(status).json({ error: message });
    }
  });

  router.post('/:id/decision', (req, res) => {
    const parsed = DecisionBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid decision payload', details: parsed.error.flatten() });
      return;
    }

    const caseRow = db.prepare('SELECT id FROM cases WHERE id = ?').get(req.params.id);
    if (!caseRow) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }

    const actionToStatus: Record<string, CaseStatus> = {
      APPROVE_ONBOARDING: 'APPROVED',
      REJECT_ONBOARDING: 'REJECTED',
      REQUEST_MORE_INFO: 'INFO_REQUESTED',
    };

    const newStatus = actionToStatus[parsed.data.action];
    const now = new Date().toISOString();
    const actionId = `act-${crypto.randomUUID().slice(0, 8)}`;

    db.prepare(
      `INSERT INTO audit_actions (id, case_id, run_id, actor_type, action, notes, created_at)
       VALUES (?, ?, ?, 'HUMAN', ?, ?, ?)`,
    ).run(
      actionId,
      req.params.id,
      parsed.data.runId ?? null,
      parsed.data.action,
      parsed.data.notes || `Human reviewer executed ${parsed.data.action}`,
      now,
    );

    db.prepare(`UPDATE cases SET status = ?, updated_at = ? WHERE id = ?`).run(
      newStatus,
      now,
      req.params.id,
    );

    if (parsed.data.runId) {
      db.prepare(`UPDATE workflow_runs SET status = 'COMPLETED', completed_at = ? WHERE id = ?`).run(
        now,
        parsed.data.runId,
      );
    }

    res.status(201).json({ id: actionId, status: newStatus, action: parsed.data.action });
  });

  return router;
}
