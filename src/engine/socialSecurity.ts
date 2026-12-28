import type { FilingStatus, SocialSecurityTaxResult } from './types';

export const SOCIAL_SECURITY_OFFICIAL_SOURCE = {
  title: 'IRS Publication 915 — Social Security and Equivalent Railroad Retirement Benefits',
  citation: 'IRC § 86; IRS Pub. 915 (Worksheet 1)',
  url: 'https://www.irs.gov/publications/p915',
  effectiveDate: '1994-01-01',
  publishedDate: '2026-02-01',
  notes: 'Statutory provisional income thresholds ($25,000/$34,000 Single & HOH; $32,000/$44,000 MFJ; $0 MFS lived with spouse) are not indexed for inflation.',
};

/**
 * Calculates taxable Social Security benefits under IRC § 86 / IRS Publication 915 Worksheet 1.
 *
 * @param grossBenefits Total Social Security benefits (Box 5 of SSA-1099)
 * @param otherTaxableIncome All other AGI income components (excluding Social Security and tax-exempt interest)
 * @param taxExemptInterest Tax-exempt municipal bond interest (Form 1040 Line 2a)
 * @param filingStatus Federal filing status
 * @param mfsLivedWithSpouse Relevant only when filingStatus === 'mfs'
 */
export function calculateTaxableSocialSecurity(
  grossBenefits: number,
  otherTaxableIncome: number,
  taxExemptInterest: number,
  filingStatus: FilingStatus,
  mfsLivedWithSpouse = true,
): SocialSecurityTaxResult {
  const ss = Math.max(0, grossBenefits);
  const provisionalIncome = Math.max(0, otherTaxableIncome) + Math.max(0, taxExemptInterest) + 0.5 * ss;

  if (ss === 0) {
    return {
      grossBenefits: 0,
      provisionalIncome,
      baseThreshold: filingStatus === 'mfj' ? 32000 : filingStatus === 'mfs' && mfsLivedWithSpouse ? 0 : 25000,
      upperThreshold: filingStatus === 'mfj' ? 44000 : filingStatus === 'mfs' && mfsLivedWithSpouse ? 0 : 34000,
      taxableAmount: 0,
      taxablePercent: 0,
      tierDescription: 'No Social Security benefits entered',
    };
  }

  // Married Filing Separately and lived with spouse at any time during the tax year:
  // Base and upper thresholds are $0; up to 85% of benefits are immediately taxable.
  if (filingStatus === 'mfs' && mfsLivedWithSpouse) {
    const taxableAmount = roundCents(Math.min(0.85 * ss, 0.85 * provisionalIncome));
    return {
      grossBenefits: ss,
      provisionalIncome,
      baseThreshold: 0,
      upperThreshold: 0,
      taxableAmount,
      taxablePercent: ss > 0 ? taxableAmount / ss : 0,
      tierDescription: 'MFS (lived with spouse): up to 85% taxable ($0 threshold)',
    };
  }

  const baseThreshold = filingStatus === 'mfj' ? 32000 : 25000;
  const upperThreshold = filingStatus === 'mfj' ? 44000 : 34000;

  let taxableAmount = 0;
  let tierDescription = '0% taxable (below base threshold)';

  if (provisionalIncome <= baseThreshold) {
    taxableAmount = 0;
    tierDescription = '0% taxable (below base threshold)';
  } else if (provisionalIncome <= upperThreshold) {
    taxableAmount = Math.min(0.5 * ss, 0.5 * (provisionalIncome - baseThreshold));
    tierDescription = 'Up to 50% tier';
  } else {
    const maxFiftyPercentTier = Math.min(0.5 * ss, 0.5 * (upperThreshold - baseThreshold));
    const eightyFivePercentExcess = 0.85 * (provisionalIncome - upperThreshold);
    taxableAmount = Math.min(0.85 * ss, maxFiftyPercentTier + eightyFivePercentExcess);
    tierDescription = taxableAmount >= 0.85 * ss - 0.01 ? '85% maximum taxable cap reached' : '50%–85% phase-in tier';
  }

  const rounded = roundCents(taxableAmount);
  return {
    grossBenefits: ss,
    provisionalIncome,
    baseThreshold,
    upperThreshold,
    taxableAmount: rounded,
    taxablePercent: ss > 0 ? rounded / ss : 0,
    tierDescription,
  };
}

function roundCents(n: number): number {
  return Math.round(n * 100) / 100;
}
