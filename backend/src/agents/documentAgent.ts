import type { LLMClient } from '../llm/client.js';
import {
  DocumentCompletenessOutputSchema,
  type DocumentCompletenessOutput,
  type OnboardingCasePayload,
} from '../types/domain.js';
import type { SpecializedAgent } from './types.js';

export const documentAgent: SpecializedAgent<OnboardingCasePayload, DocumentCompletenessOutput> = {
  name: 'DOCUMENT_COMPLETENESS',
  role: 'Document Completeness Specialist',
  goal: 'Verify that all required onboarding and identity documents are submitted, unexpired, and verified.',
  outputSchema: DocumentCompletenessOutputSchema,

  async execute(input: OnboardingCasePayload, llmClient: LLMClient): Promise<DocumentCompletenessOutput> {
    const systemPrompt = `You are a banking onboarding Document Completeness Agent.
Your goal: evaluate submitted supporting documents and identity document expiry/verification status.
Respond ONLY with valid JSON matching:
{
  "isComplete": boolean,
  "missingDocuments": string[],
  "expiredDocuments": string[],
  "warnings": string[],
  "summary": string
}`;

    const userPrompt = `Evaluate document completeness for this synthetic onboarding case:
Identity Details: ${JSON.stringify(input.identityDetails)}
Address Proof: ${JSON.stringify(input.addressDetails)}
Supporting Documents: ${JSON.stringify(input.supportingDocuments)}`;

    return llmClient.completeJson({
      agentName: this.name,
      systemPrompt,
      userPrompt,
      schema: this.outputSchema,
      contextData: input,
    });
  },
};
