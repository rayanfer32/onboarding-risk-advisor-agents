import { useState } from 'react';
import type { AutonomyMode, OnboardingCasePayload } from '../types';

interface Props {
  onClose: () => void;
  onCreate: (data: {
    title: string;
    autonomyMode: AutonomyMode;
    payload: OnboardingCasePayload;
  }) => Promise<void>;
}

export function NewCaseModal({ onClose, onCreate }: Props) {
  const [title, setTitle] = useState('Alex Morgan — Synthetic Retail Case');
  const [autonomyMode, setAutonomyMode] = useState<AutonomyMode>('HUMAN_REVIEW_ON_EXCEPTION');
  const [fullName, setFullName] = useState('Alex Morgan');
  const [nationality, setNationality] = useState('Canada');
  const [issuingCountry, setIssuingCountry] = useState('Canada');
  const [nameOnDocument, setNameOnDocument] = useState('Alex Morgan');
  const [docStatus, setDocStatus] = useState<'SUBMITTED' | 'MISSING' | 'EXPIRED'>('SUBMITTED');
  const [pepStatus, setPepStatus] = useState(false);
  const [sanctionsHit, setSanctionsHit] = useState(false);
  const [annualIncomeUsd, setAnnualIncomeUsd] = useState(85000);
  const [expectedMonthlyVolumeUsd, setExpectedMonthlyVolumeUsd] = useState(3500);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onCreate({
        title,
        autonomyMode,
        payload: {
          customerProfile: {
            fullName,
            dateOfBirth: '1990-06-15',
            nationality,
            email: `${fullName.toLowerCase().replace(/\s+/g, '.')}@example.test`,
            phone: '+1-555-0192',
            accountType: 'RETAIL_CHECKING',
          },
          identityDetails: {
            documentType: 'PASSPORT',
            documentNumber: 'SYN-CA-102938',
            issuingCountry,
            expiryDate: docStatus === 'EXPIRED' ? '2023-05-01' : '2031-05-01',
            nameOnDocument,
            verifiedFlag: docStatus === 'SUBMITTED',
          },
          addressDetails: {
            street: '100 Maple Synthetic St',
            city: 'Toronto',
            postalCode: 'M5V 2T6',
            country: nationality,
            proofType: 'Utility Bill',
            proofDate: '2026-11-10',
          },
          employmentInfo: {
            status: 'EMPLOYED',
            employerOrCompanyName: 'Maple Tech Inc',
            roleOrIndustry: 'Software Engineer',
            annualIncomeUsd,
            sourceOfFunds: 'Salaried employment',
          },
          supportingDocuments: [
            { type: 'Passport', status: docStatus },
            { type: 'Proof of Address', status: 'SUBMITTED' },
          ],
          riskIndicators: {
            pepStatus,
            sanctionsHit,
            highRiskJurisdiction: false,
            adverseMedia: false,
            expectedMonthlyVolumeUsd,
          },
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create case');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Create Synthetic Onboarding Case</h2>
          <button onClick={onClose} className="text-sm text-slate-500 hover:text-slate-800">
            Close
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-lg bg-red-50 p-2.5 text-sm text-red-700">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-sm">
          <div>
            <label className="block font-medium text-slate-700">Case Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Customer Name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Name on ID</label>
              <input
                value={nameOnDocument}
                onChange={(e) => setNameOnDocument(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Nationality</label>
              <input
                value={nationality}
                onChange={(e) => setNationality(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700">ID Issuing Country</label>
              <input
                value={issuingCountry}
                onChange={(e) => setIssuingCountry(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Passport Status</label>
              <select
                value={docStatus}
                onChange={(e) => setDocStatus(e.target.value as 'SUBMITTED' | 'MISSING' | 'EXPIRED')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              >
                <option value="SUBMITTED">SUBMITTED</option>
                <option value="MISSING">MISSING</option>
                <option value="EXPIRED">EXPIRED</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700">Autonomy Mode</label>
              <select
                value={autonomyMode}
                onChange={(e) => setAutonomyMode(e.target.value as AutonomyMode)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              >
                <option value="HUMAN_APPROVAL_REQUIRED">Human Approval Required</option>
                <option value="HUMAN_REVIEW_ON_EXCEPTION">Human Review on Exception</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700">Annual Income (USD)</label>
              <input
                type="number"
                value={annualIncomeUsd}
                onChange={(e) => setAnnualIncomeUsd(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700">Monthly Volume (USD)</label>
              <input
                type="number"
                value={expectedMonthlyVolumeUsd}
                onChange={(e) => setExpectedMonthlyVolumeUsd(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
              />
            </div>
          </div>

          <div className="flex gap-4 pt-1">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={pepStatus}
                onChange={(e) => setPepStatus(e.target.checked)}
              />
              PEP Status
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={sanctionsHit}
                onChange={(e) => setSanctionsHit(e.target.checked)}
              />
              Sanctions Hit
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-1.5 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-4 py-1.5 text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Case'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
