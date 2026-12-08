import type { LLMClient } from '../llm/client.js';
import {
  IdentityConsistencyOutputSchema,
  type IdentityConsistencyOutput,
  type OnboardingCasePayload,
} from '../types/domain.js';
import type { SpecializedAgent } from './types.js';

export const identityAgent: SpecializedAgent<OnboardingCasePayload, IdentityConsistencyOutput> = {
  name: 'IDENTITY_CONSISTENCY',
  role: 'Identity & Profile Consistency Analyst',
  goal: 'Cross-check customer profile, identity document, address, and employment details for discrepancies.',
  outputSchema: IdentityConsistencyOutputSchema,

  async execute(input: OnboardingCasePayload, llmClient: LLMClient): Promise<IdentityConsistencyOutput> {
    const systemPrompt = `You are a banking onboarding Identity Consistency Agent.
Your goal: cross-check customer profile, identity document, address, and employment records for mismatches.
Respond ONLY with valid JSON matching:
{
  "isConsistent": boolean,
  "mismatches": string[],
  "confidence": number (0 to 1),
  "summary": string
}`;

    const userPrompt = `Cross-check consistency for this synthetic onboarding case:
Customer Profile: ${JSON.stringify(input.customerProfile)}
Identity Details: ${JSON.stringify(input.identityDetails)}
Address Details: ${JSON.stringify(input.addressDetails)}
Employment Info: ${JSON.stringify(input.employmentInfo)}`;

    return llmClient.completeJson({
      agentName: this.name,
      systemPrompt,
      userPrompt,
      schema: this.outputSchema,
      contextData: input,
    });
  },
};
