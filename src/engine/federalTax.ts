import { getOfficialTaxYearParameters } from '../data/taxYears';
import { calculateTaxableSocialSecurity } from './socialSecurity';
import type {
  BracketSlice,
  CapitalGainsSlice,
  FederalTaxResult,
  IncomeInputs,
  ParameterStatus,
  PersonalProfile,
  TaxYearParameters,
} from './types';
import { sanitizeIncomeInputs, sanitizeNonNegative } from './validation';

function roundCents(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Computes progressive ordinary income tax and per-bracket breakdown.
 */
export function computeProgressiveOrdinaryTax(
  ordinaryTaxableIncome: number,
  brackets: TaxYearParameters['ordinaryBrackets']['single'],
): {
  totalTax: number;
  slices: BracketSlice[];
  marginalRate: number;
  currentBracketCap: number;
  remainingCapacity: number;
  nextBracketRate: number | null;
} {
  const income = Math.max(0, ordinaryTaxableIncome);
  let totalTax = 0;
  const slices: BracketSlice[] = [];
  let marginalRate = brackets[0].rate;
  let currentBracketCap = brackets[0].max;
  let remainingCapacity = brackets[0].max;
  let nextBracketRate: number | null = brackets[1]?.rate ?? null;
  let foundCurrent = false;

  for (let i = 0; i < brackets.length; i++) {
    const b = brackets[i];
    const width = Number.isFinite(b.max) ? b.max - b.min : Infinity;
    const amountInBracket =
      income > b.min ? Math.min(income - b.min, width) : 0;
    const taxInBracket = roundCents(amountInBracket * b.rate);
    const capacityRemaining = Number.isFinite(b.max)
      ? Math.max(0, b.max - Math.max(income, b.min))
      : Infinity;

    slices.push({
      rate: b.rate,
      bracketMin: b.min,
      bracketMax: b.max,
      ordinaryAmountInBracket: roundCents(amountInBracket),
      ordinaryTaxInBracket: taxInBracket,
      capacityRemaining,
    });

    totalTax += taxInBracket;

    if (!foundCurrent && income <= b.max) {
      marginalRate = b.rate;
      currentBracketCap = b.max;
      remainingCapacity = Number.isFinite(b.max) ? Math.max(0, b.max - income) : Infinity;
      nextBracketRate = brackets[i + 1]?.rate ?? null;
      foundCurrent = true;
    }
  }

  return {
    totalTax: roundCents(totalTax),
    slices,
    marginalRate,
    currentBracketCap,
    remainingCapacity,
    nextBracketRate,
  };
}

/**
 * Computes preferential tax on Qualified Dividends + Long-Term Capital Gains
 * using IRS Form 1040 Qualified Dividends and Capital Gain Tax Worksheet stacking:
 * preferential income sits directly on top of ordinary taxable income.
 */
export function computePreferentialCapitalGainsTax(
  ordinaryTaxableIncome: number,
  preferentialIncome: number,
  thresholds: { zeroPercentMax: number; fifteenPercentMax: number },
): {
  totalTax: number;
  slices: CapitalGainsSlice[];
  marginalRate: number;
} {
  const ordinary = Math.max(0, ordinaryTaxableIncome);
  const pref = Math.max(0, preferentialIncome);

  if (pref === 0) {
    const marginalRate =
      ordinary < thresholds.zeroPercentMax
        ? 0
        : ordinary < thresholds.fifteenPercentMax
          ? 0.15
          : 0.20;
    return {
      totalTax: 0,
      slices: [
        { rate: 0, amount: 0, tax: 0, thresholdMax: thresholds.zeroPercentMax },
        { rate: 0.15, amount: 0, tax: 0, thresholdMax: thresholds.fifteenPercentMax },
        { rate: 0.20, amount: 0, tax: 0, thresholdMax: Infinity },
      ],
      marginalRate,
    };
  }

  // 0% band: room between ordinary taxable income and zeroPercentMax
  const zeroRoom = Math.max(0, thresholds.zeroPercentMax - ordinary);
  const amountAt0 = Math.min(pref, zeroRoom);
  const after0 = pref - amountAt0;

  // 15% band: room between max(ordinary, zeroPercentMax) and fifteenPercentMax
  const startOf15 = Math.max(ordinary, thresholds.zeroPercentMax);
  const fifteenRoom = Math.max(0, thresholds.fifteenPercentMax - startOf15);
  const amountAt15 = Math.min(after0, fifteenRoom);
  const amountAt20 = Math.max(0, after0 - amountAt15);

  const taxAt0 = 0;
  const taxAt15 = roundCents(amountAt15 * 0.15);
  const taxAt20 = roundCents(amountAt20 * 0.20);
  const totalTax = roundCents(taxAt0 + taxAt15 + taxAt20);

  let marginalRate = 0;
  if (amountAt20 > 0) marginalRate = 0.20;
  else if (amountAt15 > 0) marginalRate = 0.15;
  else marginalRate = 0;

  return {
    totalTax,
    slices: [
      { rate: 0, amount: roundCents(amountAt0), tax: taxAt0, thresholdMax: thresholds.zeroPercentMax },
      { rate: 0.15, amount: roundCents(amountAt15), tax: taxAt15, thresholdMax: thresholds.fifteenPercentMax },
      { rate: 0.20, amount: roundCents(amountAt20), tax: taxAt20, thresholdMax: Infinity },
    ],
    marginalRate,
  };
}

/**
 * Main federal income tax calculator following official IRS Form 1040 rules.
 * Accepts optional `customParams` and `parameterStatus` for projected future years in the multi-year planner.
 */
export function calculateFederalTax(
  profile: PersonalProfile,
  rawIncome: IncomeInputs,
  options?: {
    customParams?: TaxYearParameters;
    parameterStatus?: ParameterStatus;
  },
): FederalTaxResult {
  const params = options?.customParams ?? getOfficialTaxYearParameters(profile.taxYear);
  const parameterStatus: ParameterStatus = options?.parameterStatus ?? 'official';
  const income = sanitizeIncomeInputs(rawIncome);

  // Non-qualified ordinary dividends = Ordinary dividends minus Qualified dividends (prevents double counting).
  const nonQualifiedDividends = Math.max(0, income.ordinaryDividends - income.qualifiedDividends);

  // All taxable income sources EXCEPT Social Security (which depends on provisional income).
  const otherTaxableIncome =
    income.wages +
    income.pensionIncome +
    income.traditionalIraWithdrawals +
    income.rothConversions +
    income.taxableInterest +
    income.ordinaryDividends + // Includes qualified dividends; never add qualifiedDividends again!
    income.shortTermCapitalGains +
    income.longTermCapitalGains +
    income.otherIncome;

  // Step 1: Social Security taxation (IRC § 86 / IRS Pub. 915)
  const socialSecurity = calculateTaxableSocialSecurity(
    income.socialSecurityBenefits,
    otherTaxableIncome,
    income.taxExemptInterest,
    profile.filingStatus,
    profile.mfsLivedWithSpouse,
  );

  // Gross economic income (includes tax-exempt interest and 100% of gross Social Security)
  const grossEconomicIncome = roundCents(
    otherTaxableIncome + income.taxExemptInterest + income.socialSecurityBenefits,
  );

  // Form 1040 Total Income / AGI (assumes no Schedule 1 above-the-line adjustments beyond retirement inputs)
  const form1040TotalIncome = roundCents(otherTaxableIncome + socialSecurity.taxableAmount);
  const agi = form1040TotalIncome;

  // Step 2: Applicable MAGI Definitions
  const irmaaMagi = roundCents(agi + income.taxExemptInterest);
  const niitMagi = agi;
  const seniorDeductionMagi = agi;

  // Step 3: Standard Deduction + Age 65+ Standard Add-On vs. Itemized Deductions
  const baseStandardDeduction = params.standardDeduction[profile.filingStatus];
  const isMarriedStatus = profile.filingStatus === 'mfj' || profile.filingStatus === 'mfs';
  const taxpayer65 = profile.taxpayerAge >= 65 ? 1 : 0;
  const spouse65 = profile.filingStatus === 'mfj' && profile.spouseAge >= 65 ? 1 : 0;
  const age65Count = taxpayer65 + spouse65;

  const ageBasedStandardDeduction =
    age65Count *
    (isMarriedStatus
      ? params.additionalStandardDeduction65OrBlind.married
      : params.additionalStandardDeduction65OrBlind.unmarried);

  const totalStandardDeduction = baseStandardDeduction + ageBasedStandardDeduction;
  const itemizedDeductions = sanitizeNonNegative(profile.itemizedDeductions);

  const deductionMethodUsed: 'standard' | 'itemized' =
    profile.useItemizedDeductions && itemizedDeductions > 0 ? 'itemized' : 'standard';
  const primaryDeductionTaken =
    deductionMethodUsed === 'itemized' ? itemizedDeductions : totalStandardDeduction;

  // Step 4: Enhanced Senior Deduction (2025–2028 under P.L. 119-21 / IRS Pub. 6142)
  // Available to eligible seniors age 65+ whether claiming standard OR itemized deductions.
  let enhancedSeniorDeductionEligibleCount = 0;
  let enhancedSeniorDeductionMax = 0;
  let enhancedSeniorDeductionAllowed = 0;

  if (params.enhancedSeniorDeduction) {
    const rules = params.enhancedSeniorDeduction;
    const threshold = rules.magiThresholds[profile.filingStatus];
    if (threshold !== null && age65Count > 0) {
      enhancedSeniorDeductionEligibleCount = age65Count;
      enhancedSeniorDeductionMax = age65Count * rules.amountPerEligibleSenior;
      const excessMagi = Math.max(0, seniorDeductionMagi - threshold);
      const perSeniorAllowed = Math.max(
        0,
        rules.amountPerEligibleSenior - excessMagi * rules.phaseoutRate,
      );
      enhancedSeniorDeductionAllowed = roundCents(perSeniorAllowed * age65Count);
    }
  }

  const totalDeductionsTaken = roundCents(primaryDeductionTaken + enhancedSeniorDeductionAllowed);

  // Step 5: Taxable Income & Ordinary / Preferential Split
  const taxableIncome = roundCents(Math.max(0, agi - totalDeductionsTaken));
  const rawPreferential = income.qualifiedDividends + income.longTermCapitalGains;
  const preferentialIncome = roundCents(Math.min(taxableIncome, rawPreferential));
  const ordinaryTaxableIncome = roundCents(Math.max(0, taxableIncome - preferentialIncome));

  // Step 6: Ordinary Income Tax
  const ordinaryBrackets = params.ordinaryBrackets[profile.filingStatus];
  const ordinaryCalc = computeProgressiveOrdinaryTax(ordinaryTaxableIncome, ordinaryBrackets);

  // Step 7: Preferential Capital Gains & Qualified Dividends Tax (stacked on ordinary taxable income)
  const cgThresholds = params.capitalGainsBrackets[profile.filingStatus];
  const cgCalc = computePreferentialCapitalGainsTax(
    ordinaryTaxableIncome,
    preferentialIncome,
    cgThresholds,
  );

  // Step 8: Net Investment Income Tax (3.8% NIIT, IRC § 1411)
  // Per IRS Form 8960 & Pub. 590-B, IRA withdrawals/conversions, pensions, wages & SS are NOT NII,
  // though they increase MAGI toward the NIIT threshold.
  const netInvestmentIncome = roundCents(
    income.taxableInterest +
      income.ordinaryDividends +
      income.shortTermCapitalGains +
      income.longTermCapitalGains,
  );
  const niitThreshold = params.niitThreshold[profile.filingStatus];
  const niitExcessMagi = Math.max(0, niitMagi - niitThreshold);
  const niitTax = roundCents(Math.min(netInvestmentIncome, niitExcessMagi) * params.niitRate);

  const totalFederalTax = roundCents(ordinaryCalc.totalTax + cgCalc.totalTax + niitTax);

  return {
    taxYear: params.year,
    filingStatus: profile.filingStatus,
    parameterStatus,
    grossEconomicIncome,
    form1040TotalIncome,
    socialSecurity,
    agi,
    magiDefinitions: {
      provisionalIncome: roundCents(socialSecurity.provisionalIncome),
      irmaaMagi,
      niitMagi,
      seniorDeductionMagi,
    },
    deductions: {
      baseStandardDeduction,
      ageBasedStandardDeduction,
      totalStandardDeduction,
      itemizedDeductions,
      deductionMethodUsed,
      primaryDeductionTaken,
      enhancedSeniorDeductionEligibleCount,
      enhancedSeniorDeductionMax,
      enhancedSeniorDeductionAllowed,
      totalDeductionsTaken,
    },
    taxableIncome,
    ordinaryTaxableIncome,
    preferentialIncome,
    nonQualifiedDividends,
    ordinaryIncomeTax: ordinaryCalc.totalTax,
    preferentialCapitalGainsTax: cgCalc.totalTax,
    netInvestmentIncome,
    niitTax,
    totalFederalTax,
    ordinaryBracketBreakdown: ordinaryCalc.slices,
    capitalGainsBreakdown: cgCalc.slices,
    marginalOrdinaryRate: ordinaryCalc.marginalRate,
    marginalCapitalGainsRate: cgCalc.marginalRate,
    effectiveTaxRateOnGross: grossEconomicIncome > 0 ? totalFederalTax / grossEconomicIncome : 0,
    effectiveTaxRateOnAgi: agi > 0 ? totalFederalTax / agi : 0,
    currentBracketCap: ordinaryCalc.currentBracketCap,
    remainingCurrentBracketCapacity: ordinaryCalc.remainingCapacity,
    nextOrdinaryBracketRate: ordinaryCalc.nextBracketRate,
  };
}
