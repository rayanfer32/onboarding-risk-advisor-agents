import type { LLMClient } from '../llm/client.js';
import {
  RiskIndicatorOutputSchema,
  type OnboardingCasePayload,
  type RiskIndicatorOutput,
} from '../types/domain.js';
import type { SpecializedAgent } from './types.js';

export const riskAgent: SpecializedAgent<OnboardingCasePayload, RiskIndicatorOutput> = {
  name: 'RISK_INDICATOR',
  role: 'AML & Compliance Risk Assessor',
  goal: 'Evaluate PEP, sanctions, high-risk jurisdiction, adverse media, and expected volume vs. income.',
  outputSchema: RiskIndicatorOutputSchema,

  async execute(input: OnboardingCasePayload, llmClient: LLMClient): Promise<RiskIndicatorOutput> {
    const systemPrompt = `You are a banking onboarding Risk Indicator Agent.
Your goal: assess AML/KYC risk indicators and expected transaction volume vs. declared income.
Respond ONLY with valid JSON matching:
{
  "riskLevel": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "triggeredFlags": string[],
  "rationale": string
}`;

    const userPrompt = `Assess risk indicators for this synthetic onboarding case:
Account Type: ${input.customerProfile.accountType}
Nationality: ${input.customerProfile.nationality}
Employment & Income: ${JSON.stringify(input.employmentInfo)}
Risk Indicators: ${JSON.stringify(input.riskIndicators)}`;

    return llmClient.completeJson({
      agentName: this.name,
      systemPrompt,
      userPrompt,
      schema: this.outputSchema,
      contextData: input,
    });
  },
};
