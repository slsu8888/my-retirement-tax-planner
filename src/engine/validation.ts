import type { IncomeInputs, PersonalProfile, ValidationIssue } from './types';

export function sanitizeNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

export function sanitizeIncomeInputs(income: IncomeInputs): IncomeInputs {
  const ordinaryDividends = sanitizeNonNegative(income.ordinaryDividends);
  // Qualified dividends are a subset of ordinary dividends (Form 1040 lines 3a & 3b).
  // Clamp to ordinaryDividends to guarantee zero double counting.
  const qualifiedDividends = Math.min(
    sanitizeNonNegative(income.qualifiedDividends),
    ordinaryDividends,
  );

  return {
    wages: sanitizeNonNegative(income.wages),
    pensionIncome: sanitizeNonNegative(income.pensionIncome),
    socialSecurityBenefits: sanitizeNonNegative(income.socialSecurityBenefits),
    traditionalIraWithdrawals: sanitizeNonNegative(income.traditionalIraWithdrawals),
    rothConversions: sanitizeNonNegative(income.rothConversions),
    taxableInterest: sanitizeNonNegative(income.taxableInterest),
    taxExemptInterest: sanitizeNonNegative(income.taxExemptInterest),
    ordinaryDividends,
    qualifiedDividends,
    shortTermCapitalGains: sanitizeNonNegative(income.shortTermCapitalGains),
    longTermCapitalGains: sanitizeNonNegative(income.longTermCapitalGains),
    otherIncome: sanitizeNonNegative(income.otherIncome),
  };
}

export function validateInputs(
  profile: PersonalProfile,
  income: IncomeInputs,
  calculatedRmd = 0,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (income.qualifiedDividends > income.ordinaryDividends) {
    issues.push({
      field: 'qualifiedDividends',
      severity: 'error',
      message: `Qualified dividends ($${income.qualifiedDividends.toLocaleString()}) cannot exceed Ordinary dividends ($${income.ordinaryDividends.toLocaleString()}). Per IRS Form 1040 (lines 3a/3b), qualified dividends are a subset of ordinary dividends and have been capped at ordinary dividends to prevent double counting.`,
    });
  }

  const totalIraOutflows =
    sanitizeNonNegative(income.traditionalIraWithdrawals) +
    sanitizeNonNegative(income.rothConversions);

  if (profile.traditionalIraBalance > 0 && totalIraOutflows > profile.traditionalIraBalance) {
    issues.push({
      field: 'traditionalIraWithdrawals',
      severity: 'warning',
      message: `Combined Traditional IRA withdrawals plus Roth conversions ($${totalIraOutflows.toLocaleString()}) exceed your current Traditional IRA balance ($${profile.traditionalIraBalance.toLocaleString()}). Confirm you did not include Roth conversions inside Traditional IRA withdrawals.`,
    });
  }

  if (calculatedRmd > 0 && income.traditionalIraWithdrawals < calculatedRmd - 1) {
    issues.push({
      field: 'traditionalIraWithdrawals',
      severity: 'warning',
      message: `Traditional IRA withdrawals ($${income.traditionalIraWithdrawals.toLocaleString()}) are below your estimated RMD ($${Math.round(calculatedRmd).toLocaleString()}). Note: Roth conversions cannot satisfy RMDs—your RMD must be distributed first.`,
    });
  }

  if (profile.taxpayerAge < 18 || profile.taxpayerAge > 120) {
    issues.push({
      field: 'taxpayerAge',
      severity: 'error',
      message: 'Taxpayer age must be between 18 and 120.',
    });
  }

  if (profile.filingStatus === 'mfj' && (profile.spouseAge < 18 || profile.spouseAge > 120)) {
    issues.push({
      field: 'spouseAge',
      severity: 'error',
      message: 'Spouse age must be between 18 and 120 for Married Filing Jointly.',
    });
  }

  return issues;
}
