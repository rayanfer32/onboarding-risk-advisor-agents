import type { z } from 'zod';
import type { LLMClient } from '../llm/client.js';
import type { AgentName } from '../types/domain.js';

export interface SpecializedAgent<TInput, TOutput> {
  readonly name: AgentName;
  readonly role: string;
  readonly goal: string;
  readonly outputSchema: z.ZodType<TOutput>;
  execute(input: TInput, llmClient: LLMClient): Promise<TOutput>;
}
