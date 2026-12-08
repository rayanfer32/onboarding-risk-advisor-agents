import { z } from 'zod';
import type {
  AgentName,
  DocumentCompletenessOutput,
  IdentityConsistencyOutput,
  OnboardingCasePayload,
  RecommendationOutput,
  RiskIndicatorOutput,
} from '../types/domain.js';

export interface LLMClient {
  readonly mode: 'openai-compatible' | 'mock';
  completeJson<T>(params: {
    agentName: AgentName;
    systemPrompt: string;
    userPrompt: string;
    schema: z.ZodType<T>;
    contextData: unknown;
  }): Promise<T>;
}

export class OpenAICompatibleClient implements LLMClient {
  readonly mode = 'openai-compatible' as const;

  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  async completeJson<T>(params: {
    agentName: AgentName;
    systemPrompt: string;
    userPrompt: string;
    schema: z.ZodType<T>;
    contextData: unknown;
  }): Promise<T> {
    const endpoint = `${this.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: params.systemPrompt },
          { role: 'user', content: params.userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`LLM API error (${response.status}): ${errText.slice(0, 300)}`);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = data.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error('LLM API returned empty message content');
    }

    const cleaned = rawContent
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '');
    const parsed = JSON.parse(cleaned);
    return params.schema.parse(parsed);
  }
}

export class MockLLMClient implements LLMClient {
  readonly mode = 'mock' as const;

  async completeJson<T>(params: {
    agentName: AgentName;
    systemPrompt: string;
    userPrompt: string;
    schema: z.ZodType<T>;
    contextData: unknown;
  }): Promise<T> {
    let result: unknown;
    switch (params.agentName) {
      case 'DOCUMENT_COMPLETENESS':
        result = evaluateMockDocuments(params.contextData as OnboardingCasePayload);
        break;
      case 'IDENTITY_CONSISTENCY':
        result = evaluateMockIdentity(params.contextData as OnboardingCasePayload);
        break;
      case 'RISK_INDICATOR':
        result = evaluateMockRisk(params.contextData as OnboardingCasePayload);
        break;
      case 'RECOMMENDATION':
        result = evaluateMockRecommendation(
          params.contextData as {
            docOutput: DocumentCompletenessOutput | null;
            identityOutput: IdentityConsistencyOutput | null;
            riskOutput: RiskIndicatorOutput | null;
            degradedAgents: AgentName[];
          },
        );
        break;
    }
    return params.schema.parse(result);
  }
}

export function createLLMClient(): LLMClient {
  const forceMock = process.env.USE_MOCK_LLM === 'true';
  const apiKey = process.env.OPENAI_API_KEY?.trim() || '';
  if (forceMock || !apiKey) {
    return new MockLLMClient();
  }
  const baseUrl = process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1';
  const model = process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini';
  return new OpenAICompatibleClient(baseUrl, apiKey, model);
}

// --- Deterministic rule-based mock evaluators for local/test execution ---

function evaluateMockDocuments(payload: OnboardingCasePayload): DocumentCompletenessOutput {
  const missingDocuments = payload.supportingDocuments
    .filter((d) => d.status === 'MISSING')
    .map((d) => d.type);

  const expiredDocuments = payload.supportingDocuments
    .filter((d) => d.status === 'EXPIRED')
    .map((d) => d.type);

  const warnings: string[] = [];
  for (const doc of payload.supportingDocuments) {
    if (doc.status === 'UNVERIFIED') {
      warnings.push(`${doc.type} is marked UNVERIFIED`);
    }
  }
  if (new Date(payload.identityDetails.expiryDate) < new Date()) {
    if (!expiredDocuments.includes(payload.identityDetails.documentType)) {
      expiredDocuments.push(payload.identityDetails.documentType);
    }
  }
  if (!payload.identityDetails.verifiedFlag) {
    warnings.push('Primary identity document has not passed verification check');
  }

  const isComplete = missingDocuments.length === 0 && expiredDocuments.length === 0 && warnings.length === 0;
  return {
    isComplete,
    missingDocuments,
    expiredDocuments,
    warnings,
    summary: isComplete
      ? 'All required supporting and identity documents are submitted, valid, and verified.'
      : `Document review found ${missingDocuments.length} missing, ${expiredDocuments.length} expired, and ${warnings.length} warning(s).`,
  };
}

function evaluateMockIdentity(payload: OnboardingCasePayload): IdentityConsistencyOutput {
  const mismatches: string[] = [];

  if (
    payload.customerProfile.fullName.trim().toLowerCase() !==
    payload.identityDetails.nameOnDocument.trim().toLowerCase()
  ) {
    mismatches.push(
      `Profile name "${payload.customerProfile.fullName}" does not match document name "${payload.identityDetails.nameOnDocument}"`,
    );
  }

  if (
    payload.customerProfile.nationality.trim().toLowerCase() !==
    payload.identityDetails.issuingCountry.trim().toLowerCase()
  ) {
    mismatches.push(
      `Nationality "${payload.customerProfile.nationality}" differs from ID issuing country "${payload.identityDetails.issuingCountry}"`,
    );
  }

  if (
    payload.employmentInfo.status === 'EMPLOYED' &&
    !payload.employmentInfo.employerOrCompanyName.trim()
  ) {
    mismatches.push('Employed status declared without employer name');
  }

  const isConsistent = mismatches.length === 0;
  return {
    isConsistent,
    mismatches,
    confidence: isConsistent ? 0.96 : 0.72,
    summary: isConsistent
      ? 'Customer profile, identity document, address, and employment details are consistent.'
      : `Detected ${mismatches.length} consistency mismatch(es) across customer profile and identity records.`,
  };
}

function evaluateMockRisk(payload: OnboardingCasePayload): RiskIndicatorOutput {
  const flags: string[] = [];
  const r = payload.riskIndicators;

  if (r.sanctionsHit) flags.push('SANCTIONS_LIST_HIT');
  if (r.pepStatus) flags.push('POLITICALLY_EXPOSED_PERSON');
  if (r.highRiskJurisdiction) flags.push('HIGH_RISK_JURISDICTION');
  if (r.adverseMedia) flags.push('ADVERSE_MEDIA');

  const annualExpected = r.expectedMonthlyVolumeUsd * 12;
  if (payload.employmentInfo.annualIncomeUsd > 0 && annualExpected > payload.employmentInfo.annualIncomeUsd * 3) {
    flags.push('EXPECTED_VOLUME_EXCEEDS_DECLARED_INCOME');
  }

  let riskLevel: RiskIndicatorOutput['riskLevel'] = 'LOW';
  if (r.sanctionsHit) {
    riskLevel = 'CRITICAL';
  } else if (r.pepStatus || (r.highRiskJurisdiction && r.adverseMedia)) {
    riskLevel = 'HIGH';
  } else if (flags.length > 0) {
    riskLevel = 'MEDIUM';
  }

  return {
    riskLevel,
    triggeredFlags: flags,
    rationale:
      flags.length === 0
        ? 'No AML, PEP, sanctions, or volume anomaly indicators triggered.'
        : `Risk level assessed as ${riskLevel} due to: ${flags.join(', ')}.`,
  };
}

function evaluateMockRecommendation(ctx: {
  docOutput: DocumentCompletenessOutput | null;
  identityOutput: IdentityConsistencyOutput | null;
  riskOutput: RiskIndicatorOutput | null;
  degradedAgents: AgentName[];
}): RecommendationOutput {
  const keyFactors: string[] = [];

  if (ctx.degradedAgents.length > 0) {
    keyFactors.push(`Degraded agent(s): ${ctx.degradedAgents.join(', ')}`);
    return {
      recommendation: 'REFER_MANUAL_REVIEW',
      confidence: 0.4,
      basis: `One or more upstream agents failed (${ctx.degradedAgents.join(', ')}). Referring to human review per safety policy.`,
      keyFactors,
      degradedAgents: ctx.degradedAgents,
    };
  }

  const doc = ctx.docOutput!;
  const id = ctx.identityOutput!;
  const risk = ctx.riskOutput!;

  if (risk.riskLevel === 'CRITICAL') {
    keyFactors.push(`Critical risk: ${risk.triggeredFlags.join(', ')}`);
    return {
      recommendation: 'REJECT',
      confidence: 0.95,
      basis: `Critical compliance risk detected (${risk.triggeredFlags.join(', ')}). Onboarding cannot proceed.`,
      keyFactors,
      degradedAgents: [],
    };
  }

  if (!doc.isComplete) {
    keyFactors.push(doc.summary);
  }
  if (!id.isConsistent) {
    keyFactors.push(id.summary);
  }
  if (risk.riskLevel === 'HIGH' || risk.riskLevel === 'MEDIUM') {
    keyFactors.push(risk.rationale);
  }

  if (!doc.isComplete || !id.isConsistent || risk.riskLevel === 'HIGH' || risk.riskLevel === 'MEDIUM') {
    return {
      recommendation: 'REFER_MANUAL_REVIEW',
      confidence: 0.82,
      basis: `Manual review required due to findings: ${keyFactors.join(' | ')}`,
      keyFactors,
      degradedAgents: [],
    };
  }

  keyFactors.push('Documents complete', 'Identity consistent', 'Risk level LOW');
  return {
    recommendation: 'APPROVE',
    confidence: 0.94,
    basis: 'All supporting documents are valid, identity records are consistent, and risk indicators are LOW.',
    keyFactors,
    degradedAgents: [],
  };
}
