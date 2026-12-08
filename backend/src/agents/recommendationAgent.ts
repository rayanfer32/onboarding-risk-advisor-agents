import type { LLMClient } from '../llm/client.js';
import {
  RecommendationOutputSchema,
  type AgentName,
  type DocumentCompletenessOutput,
  type IdentityConsistencyOutput,
  type RecommendationOutput,
  type RiskIndicatorOutput,
} from '../types/domain.js';
import type { SpecializedAgent } from './types.js';

export interface RecommendationInput {
  docOutput: DocumentCompletenessOutput | null;
  identityOutput: IdentityConsistencyOutput | null;
  riskOutput: RiskIndicatorOutput | null;
  degradedAgents: AgentName[];
}

export const recommendationAgent: SpecializedAgent<RecommendationInput, RecommendationOutput> = {
  name: 'RECOMMENDATION',
  role: 'Final Onboarding Recommendation Synthesizer',
  goal: 'Synthesize upstream specialist agent outputs into an explainable onboarding recommendation.',
  outputSchema: RecommendationOutputSchema,

  async execute(input: RecommendationInput, llmClient: LLMClient): Promise<RecommendationOutput> {
    const systemPrompt = `You are a banking onboarding Recommendation Agent.
Your goal: synthesize the Document Completeness, Identity Consistency, and Risk Indicator agent outputs into a final advisory recommendation.
If any upstream agent is degraded, you MUST recommend "REFER_MANUAL_REVIEW".
Respond ONLY with valid JSON matching:
{
  "recommendation": "APPROVE" | "REJECT" | "REFER_MANUAL_REVIEW",
  "confidence": number (0 to 1),
  "basis": string,
  "keyFactors": string[],
  "degradedAgents": string[]
}`;

    const userPrompt = `Synthesize a recommendation from these typed agent outputs:
Degraded Agents: ${JSON.stringify(input.degradedAgents)}
Document Completeness: ${JSON.stringify(input.docOutput)}
Identity Consistency: ${JSON.stringify(input.identityOutput)}
Risk Indicator: ${JSON.stringify(input.riskOutput)}`;

    const result = await llmClient.completeJson({
      agentName: this.name,
      systemPrompt,
      userPrompt,
      schema: this.outputSchema,
      contextData: input,
    });

    // Enforce safety invariant: never allow APPROVE if any upstream agent degraded
    if (input.degradedAgents.length > 0 && result.recommendation === 'APPROVE') {
      return {
        ...result,
        recommendation: 'REFER_MANUAL_REVIEW',
        degradedAgents: input.degradedAgents,
        basis: `Overridden to REFER_MANUAL_REVIEW because upstream agent(s) degraded: ${input.degradedAgents.join(', ')}. ${result.basis}`,
      };
    }

    return {
      ...result,
      degradedAgents: input.degradedAgents,
    };
  },
};
