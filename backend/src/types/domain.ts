import { z } from 'zod';

export const AutonomyModeSchema = z.enum([
  'HUMAN_APPROVAL_REQUIRED',
  'HUMAN_REVIEW_ON_EXCEPTION',
]);
export type AutonomyMode = z.infer<typeof AutonomyModeSchema>;

export const CaseStatusSchema = z.enum([
  'NEW',
  'RUNNING',
  'AWAITING_APPROVAL',
  'APPROVED',
  'REJECTED',
  'INFO_REQUESTED',
  'FAILED',
]);
export type CaseStatus = z.infer<typeof CaseStatusSchema>;

export const AgentNameSchema = z.enum([
  'DOCUMENT_COMPLETENESS',
  'IDENTITY_CONSISTENCY',
  'RISK_INDICATOR',
  'RECOMMENDATION',
]);
export type AgentName = z.infer<typeof AgentNameSchema>;

export const SupportingDocumentSchema = z.object({
  type: z.string().min(1),
  status: z.enum(['SUBMITTED', 'MISSING', 'EXPIRED', 'UNVERIFIED']),
  reference: z.string().optional(),
  notes: z.string().optional(),
});

export const OnboardingCasePayloadSchema = z.object({
  customerProfile: z.object({
    fullName: z.string().min(1),
    dateOfBirth: z.string().min(1),
    nationality: z.string().min(1),
    email: z.string().email(),
    phone: z.string().min(1),
    accountType: z.enum(['RETAIL_CHECKING', 'BUSINESS_CHECKING', 'WEALTH_MANAGEMENT']),
  }),
  identityDetails: z.object({
    documentType: z.enum(['PASSPORT', 'NATIONAL_ID', 'DRIVERS_LICENSE']),
    documentNumber: z.string().min(1),
    issuingCountry: z.string().min(1),
    expiryDate: z.string().min(1),
    nameOnDocument: z.string().min(1),
    verifiedFlag: z.boolean(),
  }),
  addressDetails: z.object({
    street: z.string().min(1),
    city: z.string().min(1),
    postalCode: z.string().min(1),
    country: z.string().min(1),
    proofType: z.string().min(1),
    proofDate: z.string().min(1),
  }),
  employmentInfo: z.object({
    status: z.enum(['EMPLOYED', 'SELF_EMPLOYED', 'BUSINESS_OWNER', 'UNEMPLOYED', 'RETIRED']),
    employerOrCompanyName: z.string(),
    roleOrIndustry: z.string(),
    annualIncomeUsd: z.number().nonnegative(),
    sourceOfFunds: z.string().min(1),
  }),
  supportingDocuments: z.array(SupportingDocumentSchema),
  riskIndicators: z.object({
    pepStatus: z.boolean(),
    sanctionsHit: z.boolean(),
    highRiskJurisdiction: z.boolean(),
    adverseMedia: z.boolean(),
    expectedMonthlyVolumeUsd: z.number().nonnegative(),
    notes: z.string().optional(),
  }),
});

export type OnboardingCasePayload = z.infer<typeof OnboardingCasePayloadSchema>;

// --- Typed Agent Outputs ---

export const DocumentCompletenessOutputSchema = z.object({
  isComplete: z.boolean(),
  missingDocuments: z.array(z.string()),
  expiredDocuments: z.array(z.string()),
  warnings: z.array(z.string()),
  summary: z.string(),
});
export type DocumentCompletenessOutput = z.infer<typeof DocumentCompletenessOutputSchema>;

export const IdentityConsistencyOutputSchema = z.object({
  isConsistent: z.boolean(),
  mismatches: z.array(z.string()),
  confidence: z.number().min(0).max(1),
  summary: z.string(),
});
export type IdentityConsistencyOutput = z.infer<typeof IdentityConsistencyOutputSchema>;

export const RiskLevelSchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const RiskIndicatorOutputSchema = z.object({
  riskLevel: RiskLevelSchema,
  triggeredFlags: z.array(z.string()),
  rationale: z.string(),
});
export type RiskIndicatorOutput = z.infer<typeof RiskIndicatorOutputSchema>;

export const RecommendationDecisionSchema = z.enum([
  'APPROVE',
  'REJECT',
  'REFER_MANUAL_REVIEW',
]);
export type RecommendationDecision = z.infer<typeof RecommendationDecisionSchema>;

export const RecommendationOutputSchema = z.object({
  recommendation: RecommendationDecisionSchema,
  confidence: z.number().min(0).max(1),
  basis: z.string(),
  keyFactors: z.array(z.string()),
  degradedAgents: z.array(AgentNameSchema),
});
export type RecommendationOutput = z.infer<typeof RecommendationOutputSchema>;

export type AgentExecutionStatus = 'COMPLETED' | 'DEGRADED' | 'FAILED';

export interface AgentResult<T> {
  agentName: AgentName;
  status: AgentExecutionStatus;
  attempts: number;
  durationMs: number;
  output: T | null;
  error?: string;
}

export const ExecutableActionSchema = z.enum([
  'APPROVE_ONBOARDING',
  'REJECT_ONBOARDING',
  'REQUEST_MORE_INFO',
]);
export type ExecutableAction = z.infer<typeof ExecutableActionSchema>;
