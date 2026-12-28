import { calculateFederalTax } from './federalTax';
import { calculateIrmaa } from './irmaa';
import type {
  IncomeInputs,
  IrmaaYearParameters,
  OrdinaryBracketRoom,
  ParameterStatus,
  PersonalProfile,
  RothConversionAnalysis,
  TaxYearParameters,
} from './types';
import { sanitizeNonNegative } from './validation';

function roundCents(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Finds the maximum Roth conversion amount that keeps ordinary taxable income
 * at or below a specified target tax bracket ceiling, accounting for unused deductions,
 * Social Security taxation phase-ins, and the 2025–2028 senior deduction phase-out.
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

  const deductionBuffer = baseTax.deductions.totalDeductionsTaken;
  const maxCap = Math.min(
    options?.maxAvailableIra ?? Infinity,
    Math.max(0, targetCap - baseTax.ordinaryTaxableIncome + deductionBuffer + 100000),
  );
  if (maxCap <= 0) return 0;

  let lo = 0;
  let hi = maxCap;

  for (let iter = 0; iter < 36; iter++) {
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
    taxpayerMedicareStatus: profile.taxpayerMedicareStatus,
    spouseMedicareStatus: profile.spouseMedicareStatus,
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

  for (let iter = 0; iter < 36; iter++) {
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
      taxpayerMedicareStatus: profile.taxpayerMedicareStatus,
      spouseMedicareStatus: profile.spouseMedicareStatus,
      customTable: options?.customIrmaaTable,
      customStatus: options?.irmaaStatus,
    });
    if (testIrmaa.tierIndex <= maxAllowedTierIndex) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  return Math.max(0, Math.floor(lo));
}

/**
 * Compares No Roth Conversion vs. Proposed Roth Conversion for the selected tax year.
 * Computes exact incremental federal tax from full before/after Form 1040 calculations
 * (never assuming incremental tax equals the statutory ordinary marginal bracket rate).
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
    taxpayerMedicareStatus: profile.taxpayerMedicareStatus,
    spouseMedicareStatus: profile.spouseMedicareStatus,
  });

  const withConversionIrmaa = calculateIrmaa({
    taxYear: profile.taxYear,
    filingStatus: profile.filingStatus,
    mfsLivedWithSpouse: profile.mfsLivedWithSpouse,
    irmaaMagi: withConversionTax.magiDefinitions.irmaaMagi,
    bothSpousesOnMedicare: profile.bothSpousesOnMedicare,
    taxpayerMedicareStatus: profile.taxpayerMedicareStatus,
    spouseMedicareStatus: profile.spouseMedicareStatus,
  });

  const ordinaryTaxIncrease = roundCents(
    withConversionTax.ordinaryIncomeTax - baselineTax.ordinaryIncomeTax,
  );
  const preferentialTaxIncrease = roundCents(
    withConversionTax.preferentialCapitalGainsTax - baselineTax.preferentialCapitalGainsTax,
  );
  const niitTaxIncrease = roundCents(
    withConversionTax.niitTax - baselineTax.niitTax,
  );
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

  const socialSecurityTaxIncrease = roundCents(
    withConversionTax.socialSecurity.taxableAmount - baselineTax.socialSecurity.taxableAmount,
  );
  const seniorDeductionReduction = roundCents(
    baselineTax.deductions.enhancedSeniorDeductionAllowed -
      withConversionTax.deductions.enhancedSeniorDeductionAllowed,
  );

  // Explain why effective marginal conversion rate differs from the headline ordinary bracket rate
  const rateDifferenceReasons: string[] = [];
  if (proposedConversion > 0) {
    if (socialSecurityTaxIncrease > 0.01) {
      rateDifferenceReasons.push(
        `Social Security taxation ("tax torpedo"): conversion pulls an additional $${Math.round(
          socialSecurityTaxIncrease,
        ).toLocaleString()} of Social Security benefits into taxable income.`,
      );
    }
    if (preferentialTaxIncrease > 0.01) {
      rateDifferenceReasons.push(
        `Qualified dividends & LTCG stacking: conversion pushes preferential income into a higher 15% or 20% capital gains bracket, adding $${Math.round(
          preferentialTaxIncrease,
        ).toLocaleString()} in preferential tax.`,
      );
    }
    if (seniorDeductionReduction > 0.01) {
      rateDifferenceReasons.push(
        `Enhanced senior deduction phase-out: higher MAGI reduces the 2025–2028 senior deduction by $${Math.round(
          seniorDeductionReduction,
        ).toLocaleString()}.`,
      );
    }
    if (niitTaxIncrease > 0.01) {
      rateDifferenceReasons.push(
        `3.8% Net Investment Income Tax (NIIT): higher MAGI exposes investment income to $${Math.round(
          niitTaxIncrease,
        ).toLocaleString()} of additional NIIT.`,
      );
    }
    if (withConversionTax.marginalOrdinaryRate > baselineTax.marginalOrdinaryRate) {
      rateDifferenceReasons.push(
        `Multi-bracket blending: conversion spans across the ${(
          baselineTax.marginalOrdinaryRate * 100
        ).toFixed(0)}% through ${(withConversionTax.marginalOrdinaryRate * 100).toFixed(
          0,
        )}% ordinary brackets.`,
      );
    }
    if (
      baselineTax.agi < baselineTax.deductions.totalDeductionsTaken &&
      effectiveMarginalConversionRate < withConversionTax.marginalOrdinaryRate
    ) {
      rateDifferenceReasons.push(
        'Unused deduction cushion: part of the conversion is absorbed at 0% by remaining standard/senior deductions.',
      );
    }
  }

  const differsFromOrdinaryBracketRate =
    proposedConversion > 0 &&
    Math.abs(effectiveMarginalConversionRate - withConversionTax.marginalOrdinaryRate) > 0.0005;

  // Build remaining room breakdown across EVERY ordinary income tax bracket
  const bracketRoomBreakdown: OrdinaryBracketRoom[] = baselineTax.ordinaryBracketBreakdown.map(
    (baseSlice, idx) => {
      const afterSlice = withConversionTax.ordinaryBracketBreakdown[idx];
      const conversionToFillFromZero = Number.isFinite(baseSlice.bracketMax)
        ? findConversionToFillBracket(profile, noConversionIncome, baseSlice.rate)
        : 0;
      const isCurrentAfterConversion =
        Math.abs(withConversionTax.marginalOrdinaryRate - baseSlice.rate) < 0.0001;

      return {
        rate: baseSlice.rate,
        bracketMin: baseSlice.bracketMin,
        bracketMax: baseSlice.bracketMax,
        filledBeforeConversion: baseSlice.ordinaryAmountInBracket,
        remainingBeforeConversion: baseSlice.capacityRemaining,
        filledAfterConversion: afterSlice.ordinaryAmountInBracket,
        remainingAfterConversion: afterSlice.capacityRemaining,
        conversionToFillFromZero,
        isCurrentAfterConversion,
      };
    },
  );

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
    ordinaryTaxIncrease,
    preferentialTaxIncrease,
    niitTaxIncrease,
    effectiveMarginalConversionRate,
    differsFromOrdinaryBracketRate,
    rateDifferenceReasons,
    remainingCurrentBracketCapacityAfter: withConversionTax.remainingCurrentBracketCapacity,
    bracketRoomBreakdown,
    baselineIrmaa,
    withConversionIrmaa,
    additionalAnnualIrmaaHousehold,
    combinedTaxAndIrmaaCost,
    combinedEffectiveRate,
    recommendedBracketFillAmount,
    recommendedIrmaaSafeAmount,
    triggersIrmaaJump: withConversionIrmaa.tierIndex > baselineIrmaa.tierIndex,
    socialSecurityTaxIncrease,
    seniorDeductionReduction,
  };
}
