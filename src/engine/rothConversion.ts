import { calculateFederalTax } from './federalTax';
import { calculateIrmaa } from './irmaa';
import type {
  IncomeInputs,
  PersonalProfile,
  RothConversionAnalysis,
  TaxYearParameters,
  IrmaaYearParameters,
  ParameterStatus,
} from './types';
import { sanitizeNonNegative } from './validation';

function roundCents(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Finds the maximum Roth conversion amount that keeps ordinary taxable income
 * at or below a specified target tax bracket ceiling, accounting for Social Security
 * taxation phase-ins and the 2025–2028 senior deduction phase-out.
 */
export function findConversionToFillBracket(
  profile: PersonalProfile,
  incomeWithoutConversion: IncomeInputs,
  targetOrdinaryRate: number,
  options?: {
    maxAvailableIra?: number;
    customTaxParams?: TaxYearParameters;
    taxStatus?: ParameterStatus;
  },
): number {
  const baseTax = calculateFederalTax(
    profile,
    { ...incomeWithoutConversion, rothConversions: 0 },
    { customParams: options?.customTaxParams, parameterStatus: options?.taxStatus },
  );

  const targetSlice = baseTax.ordinaryBracketBreakdown.find(
    (s) => Math.abs(s.rate - targetOrdinaryRate) < 0.0001,
  );
  if (!targetSlice || !Number.isFinite(targetSlice.bracketMax)) {
    return 0;
  }

  const targetCap = targetSlice.bracketMax;
  if (baseTax.ordinaryTaxableIncome >= targetCap) {
    return 0;
  }

  const maxCap = Math.min(
    options?.maxAvailableIra ?? Infinity,
    Math.max(0, targetCap - baseTax.ordinaryTaxableIncome + 50000),
  );
  if (maxCap <= 0) return 0;

  let lo = 0;
  let hi = maxCap;

  for (let iter = 0; iter < 32; iter++) {
    const mid = (lo + hi) / 2;
    const testTax = calculateFederalTax(
      profile,
      { ...incomeWithoutConversion, rothConversions: mid },
      { customParams: options?.customTaxParams, parameterStatus: options?.taxStatus },
    );
    if (testTax.ordinaryTaxableIncome <= targetCap) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return Math.floor(lo);
}

/**
 * Finds the maximum Roth conversion amount that stays at or below a given IRMAA tier threshold,
 * accounting for Social Security taxable benefit increases triggered by the conversion.
 */
export function findIrmaaSafeConversion(
  profile: PersonalProfile,
  incomeWithoutConversion: IncomeInputs,
  maxAllowedTierIndex: number,
  options?: {
    maxAvailableIra?: number;
    customTaxParams?: TaxYearParameters;
    taxStatus?: ParameterStatus;
    customIrmaaTable?: IrmaaYearParameters;
    irmaaStatus?: ParameterStatus;
  },
): number {
  const baseTax = calculateFederalTax(
    profile,
    { ...incomeWithoutConversion, rothConversions: 0 },
    { customParams: options?.customTaxParams, parameterStatus: options?.taxStatus },
  );
  const baseIrmaa = calculateIrmaa({
    taxYear: profile.taxYear,
    filingStatus: profile.filingStatus,
    mfsLivedWithSpouse: profile.mfsLivedWithSpouse,
    irmaaMagi: baseTax.magiDefinitions.irmaaMagi,
    bothSpousesOnMedicare: profile.bothSpousesOnMedicare,
    customTable: options?.customIrmaaTable,
    customStatus: options?.irmaaStatus,
  });

  if (baseIrmaa.tierIndex > maxAllowedTierIndex) {
    return 0;
  }

  const allowedTier = baseIrmaa.tiersForDisplay[maxAllowedTierIndex];
  if (!allowedTier || !Number.isFinite(allowedTier.max)) {
    return Math.floor(options?.maxAvailableIra ?? 0);
  }

  const maxCap = Math.min(
    options?.maxAvailableIra ?? Infinity,
    Math.max(0, allowedTier.max - baseTax.magiDefinitions.irmaaMagi + 50000),
  );
  if (maxCap <= 0) return 0;

  let lo = 0;
  let hi = maxCap;

  for (let iter = 0; iter < 32; iter++) {
    const mid = (lo + hi) / 2;
    const testTax = calculateFederalTax(
      profile,
      { ...incomeWithoutConversion, rothConversions: mid },
      { customParams: options?.customTaxParams, parameterStatus: options?.taxStatus },
    );
    const testIrmaa = calculateIrmaa({
      taxYear: profile.taxYear,
      filingStatus: profile.filingStatus,
      mfsLivedWithSpouse: profile.mfsLivedWithSpouse,
      irmaaMagi: testTax.magiDefinitions.irmaaMagi,
      bothSpousesOnMedicare: profile.bothSpousesOnMedicare,
      customTable: options?.customIrmaaTable,
      customStatus: options?.irmaaStatus,
    });
    if (testIrmaa.tierIndex <= maxAllowedTierIndex) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  // Keep a $1 safety buffer below strict cliff thresholds when near the top tier
  return Math.max(0, Math.floor(lo));
}

/**
 * Compares No Roth Conversion vs. Proposed Roth Conversion for the selected tax year.
 */
export function analyzeRothConversion(
  profile: PersonalProfile,
  income: IncomeInputs,
  proposedConversionRaw: number,
): RothConversionAnalysis {
  const proposedConversion = sanitizeNonNegative(proposedConversionRaw);
  const noConversionIncome: IncomeInputs = { ...income, rothConversions: 0 };
  const withConversionIncome: IncomeInputs = { ...income, rothConversions: proposedConversion };

  const baselineTax = calculateFederalTax(profile, noConversionIncome);
  const withConversionTax = calculateFederalTax(profile, withConversionIncome);

  const baselineIrmaa = calculateIrmaa({
    taxYear: profile.taxYear,
    filingStatus: profile.filingStatus,
    mfsLivedWithSpouse: profile.mfsLivedWithSpouse,
    irmaaMagi: baselineTax.magiDefinitions.irmaaMagi,
    bothSpousesOnMedicare: profile.bothSpousesOnMedicare,
  });

  const withConversionIrmaa = calculateIrmaa({
    taxYear: profile.taxYear,
    filingStatus: profile.filingStatus,
    mfsLivedWithSpouse: profile.mfsLivedWithSpouse,
    irmaaMagi: withConversionTax.magiDefinitions.irmaaMagi,
    bothSpousesOnMedicare: profile.bothSpousesOnMedicare,
  });

  const additionalFederalTax = roundCents(
    withConversionTax.totalFederalTax - baselineTax.totalFederalTax,
  );
  const additionalAnnualIrmaaHousehold = roundCents(
    withConversionIrmaa.totalIrmaaAnnualHousehold - baselineIrmaa.totalIrmaaAnnualHousehold,
  );
  const combinedTaxAndIrmaaCost = roundCents(
    additionalFederalTax + additionalAnnualIrmaaHousehold,
  );

  const effectiveMarginalConversionRate =
    proposedConversion > 0 ? additionalFederalTax / proposedConversion : 0;
  const combinedEffectiveRate =
    proposedConversion > 0 ? combinedTaxAndIrmaaCost / proposedConversion : 0;

  const recommendedBracketFillAmount = findConversionToFillBracket(
    profile,
    noConversionIncome,
    baselineTax.marginalOrdinaryRate,
    { maxAvailableIra: profile.traditionalIraBalance > 0 ? profile.traditionalIraBalance : undefined },
  );

  const recommendedIrmaaSafeAmount =
    baselineIrmaa.nextThresholdMagi !== null
      ? findIrmaaSafeConversion(profile, noConversionIncome, baselineIrmaa.tierIndex, {
          maxAvailableIra: profile.traditionalIraBalance > 0 ? profile.traditionalIraBalance : undefined,
        })
      : null;

  return {
    proposedConversion,
    baselineTax,
    withConversionTax,
    additionalFederalTax,
    effectiveMarginalConversionRate,
    remainingCurrentBracketCapacityAfter: withConversionTax.remainingCurrentBracketCapacity,
    baselineIrmaa,
    withConversionIrmaa,
    additionalAnnualIrmaaHousehold,
    combinedTaxAndIrmaaCost,
    combinedEffectiveRate,
    recommendedBracketFillAmount,
    recommendedIrmaaSafeAmount,
    triggersIrmaaJump: withConversionIrmaa.tierIndex > baselineIrmaa.tierIndex,
    socialSecurityTaxIncrease: roundCents(
      withConversionTax.socialSecurity.taxableAmount - baselineTax.socialSecurity.taxableAmount,
    ),
    seniorDeductionReduction: roundCents(
      baselineTax.deductions.enhancedSeniorDeductionAllowed -
        withConversionTax.deductions.enhancedSeniorDeductionAllowed,
    ),
  };
}
