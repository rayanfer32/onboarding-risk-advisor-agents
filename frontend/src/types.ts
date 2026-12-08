export type AutonomyMode = 'HUMAN_APPROVAL_REQUIRED' | 'HUMAN_REVIEW_ON_EXCEPTION';
export type AgentName =
  | 'DOCUMENT_COMPLETENESS'
  | 'IDENTITY_CONSISTENCY'
  | 'RISK_INDICATOR'
  | 'RECOMMENDATION';

export interface CaseSummary {
  id: string;
  title: string;
  status: string;
  autonomy_mode: AutonomyMode;
  created_at: string;
  updated_at: string;
}

export interface OnboardingCasePayload {
  customerProfile: {
    fullName: string;
    dateOfBirth: string;
    nationality: string;
    email: string;
    phone: string;
    accountType: 'RETAIL_CHECKING' | 'BUSINESS_CHECKING' | 'WEALTH_MANAGEMENT';
  };
  identityDetails: {
    documentType: 'PASSPORT' | 'NATIONAL_ID' | 'DRIVERS_LICENSE';
    documentNumber: string;
    issuingCountry: string;
    expiryDate: string;
    nameOnDocument: string;
    verifiedFlag: boolean;
  };
  addressDetails: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
    proofType: string;
    proofDate: string;
  };
  employmentInfo: {
    status: 'EMPLOYED' | 'SELF_EMPLOYED' | 'BUSINESS_OWNER' | 'UNEMPLOYED' | 'RETIRED';
    employerOrCompanyName: string;
    roleOrIndustry: string;
    annualIncomeUsd: number;
    sourceOfFunds: string;
  };
  supportingDocuments: Array<{
    type: string;
    status: 'SUBMITTED' | 'MISSING' | 'EXPIRED' | 'UNVERIFIED';
    reference?: string;
    notes?: string;
  }>;
  riskIndicators: {
    pepStatus: boolean;
    sanctionsHit: boolean;
    highRiskJurisdiction: boolean;
    adverseMedia: boolean;
    expectedMonthlyVolumeUsd: number;
    notes?: string;
  };
}

export interface AgentExecutionRow {
  id: string;
  run_id: string;
  agent_name: AgentName;
  step_order: number;
  status: 'COMPLETED' | 'DEGRADED' | 'FAILED';
  attempts: number;
  input_json: string;
  output_json: string | null;
  error_message: string | null;
  duration_ms: number;
  created_at: string;
}

export interface RecommendationRow {
  id: string;
  run_id: string;
  case_id: string;
  recommendation: 'APPROVE' | 'REJECT' | 'REFER_MANUAL_REVIEW';
  confidence: number;
  basis: string;
  key_factors_json: string;
  degraded_agents_json: string;
  created_at: string;
}

export interface AuditActionRow {
  id: string;
  case_id: string;
  run_id: string | null;
  actor_type: 'HUMAN' | 'AUTONOMOUS_POLICY';
  action: 'APPROVE_ONBOARDING' | 'REJECT_ONBOARDING' | 'REQUEST_MORE_INFO';
  notes: string;
  created_at: string;
}

export interface CaseDetail {
  id: string;
  title: string;
  status: string;
  autonomyMode: AutonomyMode;
  payload: OnboardingCasePayload;
  createdAt: string;
  updatedAt: string;
  runs: Array<{
    id: string;
    autonomy_mode: AutonomyMode;
    status: string;
    started_at: string;
    completed_at: string | null;
  }>;
  latestExecutions: AgentExecutionRow[];
  latestRecommendation: RecommendationRow | null;
  auditActions: AuditActionRow[];
}
