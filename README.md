# Multi-Agent Onboarding Case Reviewer

A simple, full-stack TypeScript application where four specialized AI agents collaborate under a custom orchestrator to review synthetic banking onboarding cases, persist workflow state and audit trails in SQLite, and enforce configurable human-in-the-loop autonomy modes.

> **Synthetic Data Only:** All seeded and sample cases use fictional/synthetic data. No real customer or banking information is used.

---

## Architecture

- **Frontend (`frontend/`)**: React 19 + TypeScript + Vite + Tailwind CSS v4. Provides case selection, case creation, JSON upload, autonomy mode controls, failure simulation toggle, execution trace viewer, agent findings, and human decision actions.
- **Backend (`backend/`)**: Node.js + Express + TypeScript + SQLite (`node:sqlite` `DatabaseSync`). Exposes REST endpoints for case management, orchestrator execution, and human decision recording.
- **Database (`backend/src/db/schema.sql`)**: 5 relational tables (`cases`, `workflow_runs`, `agent_executions`, `recommendations`, `audit_actions`) with foreign keys.
- **LLM Client (`backend/src/llm/client.ts`)**: OpenAI-compatible HTTP client (`OPENAI_BASE_URL`, `OPENAI_API_KEY`, `OPENAI_MODEL`) supporting Gemini's OpenAI-compatible endpoint or OpenAI, with a deterministic `MockLLMClient` fallback when `OPENAI_API_KEY` is unset or `USE_MOCK_LLM=true`.

---

## Agent Responsibilities

1. **Document Completeness Agent (`documentAgent.ts`)**
   - *Goal*: Verify required supporting documents, expiry dates, and identity verification flags.
   - *Output*: `DocumentCompletenessOutput` (`isComplete`, `missingDocuments`, `expiredDocuments`, `warnings`, `summary`).
2. **Identity Consistency Agent (`identityAgent.ts`)**
   - *Goal*: Cross-check customer profile, identity document, address, and employment details for discrepancies.
   - *Output*: `IdentityConsistencyOutput` (`isConsistent`, `mismatches`, `confidence`, `summary`).
3. **Risk Indicator Agent (`riskAgent.ts`)**
   - *Goal*: Evaluate PEP status, sanctions hits, high-risk jurisdictions, adverse media, and expected monthly volume vs. declared income.
   - *Output*: `RiskIndicatorOutput` (`riskLevel`, `triggeredFlags`, `rationale`).
4. **Recommendation Agent (`recommendationAgent.ts`)**
   - *Goal*: Synthesize the three upstream typed outputs into a final advisory recommendation (`APPROVE`, `REJECT`, or `REFER_MANUAL_REVIEW`) with confidence and explainable basis.

---

## Workflow & Orchestration Approach

The custom TypeScript orchestrator (`backend/src/orchestrator/orchestrator.ts`) manages a deterministic state machine (`NEW` -> `RUNNING` -> `AWAITING_APPROVAL` | `APPROVED` | `REJECTED` | `INFO_REQUESTED`):

1. **Stage 1 (Specialists)**: Runs Document, Identity, and Risk agents sequentially with Zod schema validation on every output.
2. **Retry & Graceful Degradation**: Each agent retries up to 3 attempts on failure or malformed JSON. If an upstream agent exhausts retries, it is marked `DEGRADED` in `agent_executions` and passed to the Recommendation Agent, which is programmatically prevented from recommending `APPROVE`. If the Recommendation Agent itself fails, a safe `REFER_MANUAL_REVIEW` fallback is recorded.
3. **Separation of Recommendation vs. Executable Action**: AI agents only write to `recommendations` (advisory). Executable decisions (`APPROVE_ONBOARDING`, `REJECT_ONBOARDING`, `REQUEST_MORE_INFO`) are written to `audit_actions`.
4. **Autonomy Modes**:
   - `HUMAN_APPROVAL_REQUIRED`: Always pauses at `AWAITING_APPROVAL` for a human reviewer.
   - `HUMAN_REVIEW_ON_EXCEPTION`: Auto-executes `APPROVE_ONBOARDING` (logged as `AUTONOMOUS_POLICY`) only when `recommendation === 'APPROVE'`, `riskLevel === 'LOW'`, `confidence >= 0.85`, and `degradedAgents.length === 0`; otherwise routes to `AWAITING_APPROVAL`.

---

## Setup Instructions

### Prerequisites
- Node.js 22+ (tested on Node v26.5.0)

### 1. Configure Environment
```powershell
Copy-Item .env.example .env
```
Leave `OPENAI_API_KEY` blank to use the built-in deterministic mock LLM, or set your OpenAI / Gemini OpenAI-compatible credentials:
```env
OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
OPENAI_API_KEY=your_key_here
OPENAI_MODEL=gemini-2.5-flash
```

### 2. Install & Run Backend
```powershell
cd backend
npm install
npm run dev
```
The backend starts on `http://localhost:3001` and automatically initializes SQLite (`backend/data/onboarding.db`) and seeds 4 synthetic cases.

### 3. Install & Run Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. You can also upload `sample-upload-case.json` via the **Upload JSON** button.

### 4. Run Automated Tests
```powershell
cd backend
npm test
```

---

## Assumptions, Limitations & Security Considerations

- **Assumptions**: Synthetic case JSON conforms to `OnboardingCasePayloadSchema`; single-reviewer local session without multi-user authentication.
- **Completed Functionality**: Case CRUD + JSON upload, 4 typed agents, custom orchestrator with retries/fallback, 2 autonomy modes, SQLite persistence, execution trace & audit UI, and 4 automated Vitest tests.
- **Known Limitations**: Sequential Stage 1 execution (could be parallelized with `Promise.all`), no authentication/RBAC, and no live document OCR/verification integrations.
- **Security Considerations**: Strict Zod validation on all API inputs and LLM JSON outputs; parameterized SQLite queries; separation of AI advisory output from executable actions; `.env` excluded from git.

---

## Productionisation & Safe Autonomy Progression

- **Productionisation**: Add OIDC/RBAC authentication for reviewers, migrate SQLite to PostgreSQL with connection pooling, move workflow execution to an async job queue (e.g., BullMQ), add structured OpenTelemetry tracing, and enforce PII redaction before external LLM calls.
- **Safe Autonomy Progression**: Start in `HUMAN_APPROVAL_REQUIRED` (shadow mode) to measure AI-human agreement -> enable `HUMAN_REVIEW_ON_EXCEPTION` for low-risk retail cases with strict confidence/invariant gates -> gradually expand exception thresholds using audited precision/recall metrics while keeping high-risk/PEP/sanctions cases permanently human-gated.

---

## AI Tooling & Personal Decisions Disclosure

- **AI Development Tools Used**: Antigravity coding assistant for scaffolding TypeScript modules, React components, and tests.
- **Architectural & Implementation Decisions Made**: Chose a custom lightweight TypeScript state-machine orchestrator over heavy frameworks, Node's built-in `node:sqlite` for zero-native-build persistence, OpenAI-compatible HTTP client with deterministic mock fallback, and explicit separation of `recommendations` and `audit_actions` tables.
