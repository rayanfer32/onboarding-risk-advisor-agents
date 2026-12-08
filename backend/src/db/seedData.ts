import type { AutonomyMode, OnboardingCasePayload } from '../types/domain.js';

export interface SeedCase {
  id: string;
  title: string;
  autonomyMode: AutonomyMode;
  payload: OnboardingCasePayload;
}

export const SYNTHETIC_CASES: SeedCase[] = [
  {
    id: 'case-clean-retail-001',
    title: 'Maya Lin — Clean Low-Risk Retail Checking',
    autonomyMode: 'HUMAN_REVIEW_ON_EXCEPTION',
    payload: {
      customerProfile: {
        fullName: 'Maya Lin',
        dateOfBirth: '1991-04-12',
        nationality: 'Singapore',
        email: 'maya.lin.synthetic@example.test',
        phone: '+65-8000-1122',
        accountType: 'RETAIL_CHECKING',
      },
      identityDetails: {
        documentType: 'PASSPORT',
        documentNumber: 'SYN-SG-994821',
        issuingCountry: 'Singapore',
        expiryDate: '2031-08-20',
        nameOnDocument: 'Maya Lin',
        verifiedFlag: true,
      },
      addressDetails: {
        street: '142 Orchard Synthetic Ave',
        city: 'Singapore',
        postalCode: '238801',
        country: 'Singapore',
        proofType: 'Utility Bill',
        proofDate: '2026-11-15',
      },
      employmentInfo: {
        status: 'EMPLOYED',
        employerOrCompanyName: 'Northstar Logistics Pte Ltd',
        roleOrIndustry: 'Operations Analyst',
        annualIncomeUsd: 78000,
        sourceOfFunds: 'Monthly salaried employment income',
      },
      supportingDocuments: [
        { type: 'Passport', status: 'SUBMITTED', reference: 'DOC-001' },
        { type: 'Proof of Address', status: 'SUBMITTED', reference: 'DOC-002' },
        { type: 'Employment Letter', status: 'SUBMITTED', reference: 'DOC-003' },
      ],
      riskIndicators: {
        pepStatus: false,
        sanctionsHit: false,
        highRiskJurisdiction: false,
        adverseMedia: false,
        expectedMonthlyVolumeUsd: 4500,
      },
    },
  },
  {
    id: 'case-incomplete-docs-002',
    title: 'Daniel Carter — Incomplete & Expired Documents',
    autonomyMode: 'HUMAN_APPROVAL_REQUIRED',
    payload: {
      customerProfile: {
        fullName: 'Daniel Carter',
        dateOfBirth: '1986-09-03',
        nationality: 'United Kingdom',
        email: 'daniel.carter.synthetic@example.test',
        phone: '+44-7700-900123',
        accountType: 'RETAIL_CHECKING',
      },
      identityDetails: {
        documentType: 'DRIVERS_LICENSE',
        documentNumber: 'SYN-UK-441209',
        issuingCountry: 'United Kingdom',
        expiryDate: '2024-01-10',
        nameOnDocument: 'Daniel Carter',
        verifiedFlag: false,
      },
      addressDetails: {
        street: '22 Baker Synthetic Road',
        city: 'London',
        postalCode: 'NW1 6XE',
        country: 'United Kingdom',
        proofType: 'Bank Statement',
        proofDate: '2026-10-01',
      },
      employmentInfo: {
        status: 'SELF_EMPLOYED',
        employerOrCompanyName: 'Carter Consulting',
        roleOrIndustry: 'IT Advisory',
        annualIncomeUsd: 95000,
        sourceOfFunds: 'Consulting invoices',
      },
      supportingDocuments: [
        { type: 'Drivers License', status: 'EXPIRED', reference: 'DOC-101', notes: 'Expired in Jan 2024' },
        { type: 'Proof of Address', status: 'MISSING', notes: 'Customer did not upload recent statement' },
      ],
      riskIndicators: {
        pepStatus: false,
        sanctionsHit: false,
        highRiskJurisdiction: false,
        adverseMedia: false,
        expectedMonthlyVolumeUsd: 6000,
      },
    },
  },
  {
    id: 'case-identity-mismatch-003',
    title: 'Sofia Rossi — Identity & Country Mismatch',
    autonomyMode: 'HUMAN_REVIEW_ON_EXCEPTION',
    payload: {
      customerProfile: {
        fullName: 'Sofia Rossi',
        dateOfBirth: '1993-11-28',
        nationality: 'Italy',
        email: 'sofia.rossi.synthetic@example.test',
        phone: '+39-02-5550199',
        accountType: 'BUSINESS_CHECKING',
      },
      identityDetails: {
        documentType: 'PASSPORT',
        documentNumber: 'SYN-IT-772310',
        issuingCountry: 'Spain',
        expiryDate: '2030-05-14',
        nameOnDocument: 'Sofia R. Bianchi',
        verifiedFlag: true,
      },
      addressDetails: {
        street: '88 Via Milano Synthetic',
        city: 'Milan',
        postalCode: '20121',
        country: 'Italy',
        proofType: 'Utility Bill',
        proofDate: '2026-11-20',
      },
      employmentInfo: {
        status: 'BUSINESS_OWNER',
        employerOrCompanyName: 'Rossi Imports SRL',
        roleOrIndustry: 'Wholesale Trade',
        annualIncomeUsd: 240000,
        sourceOfFunds: 'Business revenue',
      },
      supportingDocuments: [
        { type: 'Passport', status: 'SUBMITTED', reference: 'DOC-201' },
        { type: 'Proof of Address', status: 'SUBMITTED', reference: 'DOC-202' },
        { type: 'Company Registration', status: 'SUBMITTED', reference: 'DOC-203' },
      ],
      riskIndicators: {
        pepStatus: false,
        sanctionsHit: false,
        highRiskJurisdiction: false,
        adverseMedia: false,
        expectedMonthlyVolumeUsd: 32000,
        notes: 'Name on passport differs from profile name; issuing country differs from nationality.',
      },
    },
  },
  {
    id: 'case-high-risk-pep-004',
    title: 'Viktor Petrov — High-Risk PEP & Sanctions Alert',
    autonomyMode: 'HUMAN_REVIEW_ON_EXCEPTION',
    payload: {
      customerProfile: {
        fullName: 'Viktor Petrov',
        dateOfBirth: '1975-02-19',
        nationality: 'Cyprus',
        email: 'viktor.petrov.synthetic@example.test',
        phone: '+357-22-555010',
        accountType: 'WEALTH_MANAGEMENT',
      },
      identityDetails: {
        documentType: 'PASSPORT',
        documentNumber: 'SYN-CY-330918',
        issuingCountry: 'Cyprus',
        expiryDate: '2029-12-01',
        nameOnDocument: 'Viktor Petrov',
        verifiedFlag: true,
      },
      addressDetails: {
        street: '10 Marina Synthetic Blvd',
        city: 'Limassol',
        postalCode: '3010',
        country: 'Cyprus',
        proofType: 'Tax Residency Certificate',
        proofDate: '2026-11-01',
      },
      employmentInfo: {
        status: 'BUSINESS_OWNER',
        employerOrCompanyName: 'Vortex Holdings Ltd',
        roleOrIndustry: 'Private Equity',
        annualIncomeUsd: 1250000,
        sourceOfFunds: 'Dividend distributions and offshore holdings',
      },
      supportingDocuments: [
        { type: 'Passport', status: 'SUBMITTED', reference: 'DOC-301' },
        { type: 'Proof of Address', status: 'SUBMITTED', reference: 'DOC-302' },
        { type: 'Source of Wealth Declaration', status: 'UNVERIFIED', reference: 'DOC-303' },
      ],
      riskIndicators: {
        pepStatus: true,
        sanctionsHit: true,
        highRiskJurisdiction: true,
        adverseMedia: true,
        expectedMonthlyVolumeUsd: 450000,
        notes: 'Synthetic PEP and watchlist hit for escalation testing.',
      },
    },
  },
];
