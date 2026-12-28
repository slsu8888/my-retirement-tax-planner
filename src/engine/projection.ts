import {
  getOfficialIrmaaForPremiumYear,
  LATEST_OFFICIAL_IRMAA_YEAR,
  OFFICIAL_IRMAA_YEARS,
} from '../data/irmaa';
import {
  LATEST_OFFICIAL_TAX_YEAR,
  OFFICIAL_TAX_YEARS,
} from '../data/taxYears';
import { calculateFederalTax } from './federalTax';
import { calculateIrmaa } from './irmaa';
import { calculateRmd } from './rmd';
import { findConversionToFillBracket, findIrmaaSafeConversion } from './rothConversion';
import type {
  FilingStatus,
  IncomeInputs,
  IrmaaYearParameters,
  PersonalProfile,
  ProjectionAssumptions,
  ProjectionYearRow,
  ScenarioId,
  ScenarioSummary,
  SupportedTaxYear,
  TaxYearParameters,
} from './types';

function roundDollars(n: number): number {
  return Math.round(n);
}

function roundToNearest50(n: number): number {
  return Math.round(n / 50) * 50;
}

function roundToNearest1000(n: number): number {
  return Math.round(n / 1000) * 1000;
}

/**
 * Returns official IRS parameters for 2024–2027, or inflation-projected parameters for 2028+.
 * Note: Per P.L. 119-21 (OBBBA), the $6,000 enhanced senior deduction sunsets after 2028.
 */
export function getProjectionTaxParameters(
  calendarYear: number,
  inflationRate: number,
): { params: TaxYearParameters; status: 'official' | 'projected' } {
  if (
    calendarYear === 2024 ||
    calendarYear === 2025 ||
    calendarYear === 2026 ||
    calendarYear === 2027
  ) {
    return {
      params: OFFICIAL_TAX_YEARS[calendarYear as SupportedTaxYear],
      status: 'official',
    };
  }

  const base = OFFICIAL_TAX_YEARS[LATEST_OFFICIAL_TAX_YEAR];
  const yearsBeyond = Math.max(0, calendarYear - LATEST_OFFICIAL_TAX_YEAR);
  const factor = Math.pow(1 + inflationRate, yearsBeyond);

  const scaleBrackets = (status: FilingStatus) =>
    base.ordinaryBrackets[status].map((b) => ({
      rate: b.rate,
      min: b.min === 0 ? 0 : roundToNearest50(b.min * factor),
      max: Number.isFinite(b.max) ? roundToNearest50(b.max * factor) : Infinity,
    }));

  const scaleCg = (status: FilingStatus) => ({
    zeroPercentMax: roundToNearest50(base.capitalGainsBrackets[status].zeroPercentMax * factor),
    fifteenPercentMax: roundToNearest50(base.capitalGainsBrackets[status].fifteenPercentMax * factor),
  });

  // Under current law (P.L. 119-21), the $6,000 enhanced senior deduction is effective 2025–2028 only.
  const seniorBonusActive = calendarYear >= 2025 && calendarYear <= 2028;

  const projected: TaxYearParameters = {
    year: LATEST_OFFICIAL_TAX_YEAR,
    status: 'official',
    sources: base.sources,
    standardDeduction: {
      single: roundToNearest50(base.standardDeduction.single * factor),
      mfj: roundToNearest50(base.standardDeduction.mfj * factor),
      mfs: roundToNearest50(base.standardDeduction.mfs * factor),
      hoh: roundToNearest50(base.standardDeduction.hoh * factor),
    },
    additionalStandardDeduction65OrBlind: {
      unmarried: roundToNearest50(base.additionalStandardDeduction65OrBlind.unmarried * factor),
      married: roundToNearest50(base.additionalStandardDeduction65OrBlind.married * factor),
    },
    enhancedSeniorDeduction: seniorBonusActive ? base.enhancedSeniorDeduction : null,
    ordinaryBrackets: {
      single: scaleBrackets('single'),
      mfj: scaleBrackets('mfj'),
      mfs: scaleBrackets('mfs'),
      hoh: scaleBrackets('hoh'),
    },
    capitalGainsBrackets: {
      single: scaleCg('single'),
      mfj: scaleCg('mfj'),
      mfs: scaleCg('mfs'),
      hoh: scaleCg('hoh'),
    },
    // NIIT thresholds are statutory and not indexed for inflation
    niitThreshold: base.niitThreshold,
    niitRate: base.niitRate,
  };

  return { params: projected, status: 'projected' };
}

/**
 * Returns official CMS IRMAA table for premium years 2025–2027,
 * or inflation-projected IRMAA table for 2028+ (statutory $500k/$750k top tier remains unindexed).
 */
export function getProjectionIrmaaParameters(
  premiumYear: number,
  inflationRate: number,
): { table: IrmaaYearParameters; status: 'official' | 'projected' } {
  const official = getOfficialIrmaaForPremiumYear(premiumYear);
  if (official) {
    return { table: official, status: 'official' };
  }

  const base = OFFICIAL_IRMAA_YEARS[LATEST_OFFICIAL_IRMAA_YEAR];
  const yearsBeyond = Math.max(0, premiumYear - LATEST_OFFICIAL_IRMAA_YEAR);
  const factor = Math.pow(1 + inflationRate, yearsBeyond);

  const projected: IrmaaYearParameters = {
    ...base,
    partBStandardMonthlyPremium: Math.round(base.partBStandardMonthlyPremium * factor * 10) / 10,
    tiers: base.tiers.map((t, idx) => {
      const isTop = idx === base.tiers.length - 1;
      const isSecondTop = idx === base.tiers.length - 2;
      // Top IRMAA cutoff ($500k Single / $750k MFJ) is unindexed under current statute until 2028;
      // we index tiers 0-3 and keep top tier >= $500k/$750k unless lower tiers approach it.
      const singleMin = t.singleMin === 0 ? 0 : isTop ? 500000 : roundToNearest1000(t.singleMin * factor);
      const singleMax = isTop ? Infinity : isSecondTop ? 500000 : roundToNearest1000(t.singleMax * factor);
      const mfjMin = t.mfjMin === 0 ? 0 : isTop ? 750000 : roundToNearest1000(t.mfjMin * factor);
      const mfjMax = isTop ? Infinity : isSecondTop ? 750000 : roundToNearest1000(t.mfjMax * factor);

      const partBAdj = Math.round(t.partBMonthlyAdjustment * factor * 10) / 10;
      const partDAdj = Math.round(t.partDMonthlyAdjustment * factor * 10) / 10;
      const partBStd = Math.round(base.partBStandardMonthlyPremium * factor * 10) / 10;

      return {
        ...t,
        singleMin,
        singleMax: Math.max(singleMin + 1000, singleMax),
        mfjMin,
        mfjMax: Math.max(mfjMin + 2000, mfjMax),
        partBMonthlyAdjustment: partBAdj,
        partBTotalMonthlyPremium: Math.round((partBStd + partBAdj) * 10) / 10,
        partDMonthlyAdjustment: partDAdj,
      };
    }),
    mfsLivedWithSpouseTiers: base.mfsLivedWithSpouseTiers.map((t, idx) => {
      const partBAdj = Math.round(t.partBMonthlyAdjustment * factor * 10) / 10;
      const partDAdj = Math.round(t.partDMonthlyAdjustment * factor * 10) / 10;
      const partBStd = Math.round(base.partBStandardMonthlyPremium * factor * 10) / 10;
      const min = t.min === 0 ? 0 : idx === 1 ? roundToNearest1000(t.min * factor) : 388000;
      const max = idx === 0 ? roundToNearest1000(t.max * factor) : idx === 1 ? 388000 : Infinity;
      return {
        ...t,
        min,
        max,
        partBMonthlyAdjustment: partBAdj,
        partBTotalMonthlyPremium: Math.round((partBStd + partBAdj) * 10) / 10,
        partDMonthlyAdjustment: partDAdj,
      };
    }),
  };

  return { table: projected, status: 'projected' };
}

/**
 * Runs a single multi-year retirement projection from startAge (default 70) through endAge (default 95).
 */
export function runMultiYearProjection(
  profile: PersonalProfile,
  baseIncome: IncomeInputs,
  assumptions: ProjectionAssumptions,
  scenarioId: ScenarioId,
): ScenarioSummary {
  const startAge = Math.max(50, Math.min(95, Math.floor(assumptions.startAge)));
  const endAge = Math.max(startAge, Math.min(100, Math.floor(assumptions.endAge)));
  const ageOffsetFromCurrent = startAge - Math.floor(profile.taxpayerAge);
  const startCalendarYear = profile.taxYear + ageOffsetFromCurrent;
  const spouseAgeGap = profile.taxpayerAge - profile.spouseAge;

  // Compound starting balances forward if startAge > current age
  let tradIra = Math.max(0, profile.traditionalIraBalance);
  let rothIra = Math.max(0, profile.rothIraBalance);
  let taxable = Math.max(0, profile.taxableBalance);

  if (ageOffsetFromCurrent > 0) {
    const preGrowth = Math.pow(1 + assumptions.investmentReturnRate, ageOffsetFromCurrent);
    tradIra *= preGrowth;
    rothIra *= preGrowth;
    taxable *= preGrowth;
  }

  // Track MAGI history so Medicare IRMAA accurately uses the 2-year lookback (Year Y - 2)
  const magiByYear = new Map<number, number>();
  const rows: ProjectionYearRow[] = [];
  let cumulativeFederalTax = 0;
  let cumulativeIrmaaCost = 0;
  let totalRothConversions = 0;

  const baseNonPortfolioIncome =
    baseIncome.pensionIncome + baseIncome.otherIncome;
  const baseTaxableYieldRate =
    profile.taxableBalance > 0
      ? Math.min(
          0.08,
          (baseIncome.taxableInterest + baseIncome.ordinaryDividends) / profile.taxableBalance,
        )
      : 0.025;
  const baseQualifiedShare =
    baseIncome.ordinaryDividends > 0
      ? Math.min(1, baseIncome.qualifiedDividends / baseIncome.ordinaryDividends)
      : 0.8;
  const baseTaxExemptYieldRate =
    profile.taxableBalance > 0
      ? Math.min(0.05, baseIncome.taxExemptInterest / profile.taxableBalance)
      : 0;

  for (let age = startAge; age <= endAge; age++) {
    const yearIdx = age - startAge;
    const calendarYear = startCalendarYear + yearIdx;
    const spouseAge = age - spouseAgeGap;
    const inflationFromStart = Math.pow(1 + assumptions.inflationRate, yearIdx);
    const ssColaFactor = Math.pow(
      1 + assumptions.socialSecurityCola,
      Math.max(0, calendarYear - profile.taxYear),
    );

    const beginningTraditionalIra = tradIra;
    const beginningRothIra = rothIra;
    const beginningTaxable = taxable;

    const { params: taxParams, status: taxRuleStatus } = getProjectionTaxParameters(
      calendarYear,
      assumptions.taxBracketInflationRate,
    );

    // Compute RMD for this year using beginning Traditional IRA (= Dec 31 prior year balance)
    const rmdCalc = calculateRmd({
      taxYear: calendarYear,
      ownerAge: age,
      priorYearEndBalance: beginningTraditionalIra,
      spouseIsSoleBeneficiary: profile.spouseIsSoleBeneficiary,
      spouseAge,
      isMarried: profile.filingStatus === 'mfj' || profile.filingStatus === 'mfs',
    });
    const rmdAmount = Math.min(beginningTraditionalIra, rmdCalc.rmdAmount);

    // Projected recurring non-portfolio incomes
    const socialSecurityGross = baseIncome.socialSecurityBenefits * ssColaFactor;
    const pensionAndOtherIncome = baseNonPortfolioIncome * inflationFromStart;
    const spendingTarget = assumptions.annualSpending * inflationFromStart;

    // Estimated passive yield from taxable portfolio
    const taxableDividends = beginningTaxable * baseTaxableYieldRate * 0.7;
    const taxableInterest = beginningTaxable * baseTaxableYieldRate * 0.3;
    const qualifiedDividends = taxableDividends * baseQualifiedShare;
    const taxExemptInterest = beginningTaxable * baseTaxExemptYieldRate;

    // 2-year lookback IRMAA paid during `calendarYear` is based on MAGI from `calendarYear - 2`
    const { table: irmaaTableForCurrentYear, status: irmaaRuleStatus } =
      getProjectionIrmaaParameters(calendarYear, assumptions.inflationRate);
    const lookbackMagi =
      magiByYear.get(calendarYear - 2) ??
      (socialSecurityGross * 0.85 + pensionAndOtherIncome + rmdAmount + taxableDividends + taxableInterest + taxExemptInterest);

    const taxpayerEnrolledStatus =
      age < 65
        ? 'none'
        : profile.taxpayerAge >= 65 && profile.taxpayerMedicareStatus === 'none'
          ? 'none'
          : profile.taxpayerMedicareStatus && profile.taxpayerMedicareStatus !== 'none'
            ? profile.taxpayerMedicareStatus
            : 'part_b_and_d';

    const spouseEnrolledStatus =
      profile.filingStatus !== 'mfj' || spouseAge < 65
        ? 'none'
        : profile.spouseAge >= 65 && profile.spouseMedicareStatus === 'none'
          ? 'none'
          : profile.spouseMedicareStatus && profile.spouseMedicareStatus !== 'none'
            ? profile.spouseMedicareStatus
            : profile.bothSpousesOnMedicare
              ? 'part_b_and_d'
              : 'none';

    const irmaaCalc = calculateIrmaa({
      taxYear: calendarYear - 2,
      filingStatus: profile.filingStatus,
      mfsLivedWithSpouse: profile.mfsLivedWithSpouse,
      irmaaMagi: lookbackMagi,
      bothSpousesOnMedicare: spouseEnrolledStatus !== 'none',
      taxpayerMedicareStatus: taxpayerEnrolledStatus,
      spouseMedicareStatus: spouseEnrolledStatus,
      customTable: irmaaTableForCurrentYear,
      customStatus: irmaaRuleStatus,
    });

    const irmaaAnnualCost = irmaaCalc.totalIrmaaAnnualHousehold;

    // Step 1: Cover spending gap after SS, pension, passive income, and mandatory RMD
    const guaranteedCashIn =
      socialSecurityGross +
      pensionAndOtherIncome +
      taxableDividends +
      taxableInterest +
      taxExemptInterest +
      rmdAmount;

    let iraWithdrawalForSpending = 0;
    let taxableWithdrawal = 0;
    let rothWithdrawal = 0;

    // Rough cash needed including IRMAA + preliminary tax estimate
    const baseCashNeeded = spendingTarget + irmaaAnnualCost;
    let shortfall = Math.max(0, baseCashNeeded - guaranteedCashIn);

    // Withdrawal order for spending shortfall: Taxable -> Traditional IRA -> Roth IRA
    if (shortfall > 0 && taxable > 0) {
      const fromTaxable = Math.min(taxable, shortfall);
      taxableWithdrawal += fromTaxable;
      shortfall -= fromTaxable;
    }
    const remainingIraAfterRmd = Math.max(0, beginningTraditionalIra - rmdAmount);
    if (shortfall > 0 && remainingIraAfterRmd > 0) {
      const fromIra = Math.min(remainingIraAfterRmd, shortfall);
      iraWithdrawalForSpending += fromIra;
      shortfall -= fromIra;
    }
    if (shortfall > 0 && rothIra > 0) {
      const fromRoth = Math.min(rothIra, shortfall);
      rothWithdrawal += fromRoth;
      shortfall -= fromRoth;
    }

    // Assume 50% of taxable withdrawals represent long-term capital gains (basis = 50%)
    const estimatedLtcg = taxableWithdrawal * 0.5;

    const yearProfile: PersonalProfile = {
      ...profile,
      taxYear: taxParams.year,
      taxpayerAge: age,
      spouseAge,
      traditionalIraBalance: beginningTraditionalIra,
      rothIraBalance: beginningRothIra,
      taxableBalance: beginningTaxable,
    };

    const incomePreConversion: IncomeInputs = {
      wages: 0,
      pensionIncome: pensionAndOtherIncome,
      socialSecurityBenefits: socialSecurityGross,
      traditionalIraWithdrawals: rmdAmount + iraWithdrawalForSpending,
      rothConversions: 0,
      taxableInterest,
      taxExemptInterest,
      ordinaryDividends: taxableDividends,
      qualifiedDividends,
      shortTermCapitalGains: 0,
      longTermCapitalGains: estimatedLtcg,
      otherIncome: 0,
    };

    // Step 2: Determine Roth conversion amount based on Scenario A / B / C
    const availableForConversion = Math.max(
      0,
      beginningTraditionalIra - rmdAmount - iraWithdrawalForSpending,
    );
    let rothConversion = 0;

    if (scenarioId === 'B' && availableForConversion > 0) {
      rothConversion = findConversionToFillBracket(
        yearProfile,
        incomePreConversion,
        assumptions.targetBracketRate,
        {
          maxAvailableIra: availableForConversion,
          customTaxParams: taxParams,
          taxStatus: taxRuleStatus,
        },
      );
    } else if (scenarioId === 'C' && availableForConversion > 0) {
      // Scenario C: Fill up to target tax bracket, capped at selected IRMAA threshold
      // Use the IRMAA table that will apply 2 years later (calendarYear + 2)
      const { table: futureIrmaaTable, status: futureIrmaaStatus } =
        getProjectionIrmaaParameters(calendarYear + 2, assumptions.inflationRate);

      const bracketFill = findConversionToFillBracket(
        yearProfile,
        incomePreConversion,
        assumptions.targetBracketRate,
        {
          maxAvailableIra: availableForConversion,
          customTaxParams: taxParams,
          taxStatus: taxRuleStatus,
        },
      );

      const irmaaSafe = findIrmaaSafeConversion(
        yearProfile,
        incomePreConversion,
        assumptions.irmaaMaxTierIndex,
        {
          maxAvailableIra: availableForConversion,
          customTaxParams: taxParams,
          taxStatus: taxRuleStatus,
          customIrmaaTable: futureIrmaaTable,
          irmaaStatus: futureIrmaaStatus,
        },
      );

      rothConversion = Math.min(bracketFill, irmaaSafe);
    }

    const finalYearIncome: IncomeInputs = {
      ...incomePreConversion,
      rothConversions: rothConversion,
    };

    const taxResult = calculateFederalTax(yearProfile, finalYearIncome, {
      customParams: taxParams,
      parameterStatus: taxRuleStatus,
    });

    const federalTax = taxResult.totalFederalTax;
    magiByYear.set(calendarYear, taxResult.magiDefinitions.irmaaMagi);

    // Step 3: Settle federal tax + cash surplus/deficit against accounts and compound returns
    const totalOutflows = spendingTarget + federalTax + irmaaAnnualCost;
    const netCashFlowBeforeExtra =
      guaranteedCashIn + taxableWithdrawal + rothWithdrawal - totalOutflows;

    let extraTaxableDraw = 0;
    let extraIraDraw = 0;
    let extraRothDraw = 0;
    let surplusToTaxable = 0;

    if (netCashFlowBeforeExtra >= 0) {
      surplusToTaxable = netCashFlowBeforeExtra;
    } else {
      let taxDeficit = -netCashFlowBeforeExtra;
      const availTaxable = Math.max(0, beginningTaxable - taxableWithdrawal);
      if (taxDeficit > 0 && availTaxable > 0) {
        extraTaxableDraw = Math.min(availTaxable, taxDeficit);
        taxDeficit -= extraTaxableDraw;
      }
      const availIra = Math.max(
        0,
        beginningTraditionalIra - rmdAmount - iraWithdrawalForSpending - rothConversion,
      );
      if (taxDeficit > 0 && availIra > 0) {
        extraIraDraw = Math.min(availIra, taxDeficit);
        taxDeficit -= extraIraDraw;
      }
      const availRoth = Math.max(0, beginningRothIra - rothWithdrawal);
      if (taxDeficit > 0 && availRoth > 0) {
        extraRothDraw = Math.min(availRoth, taxDeficit);
        taxDeficit -= extraRothDraw;
      }
    }

    const growth = 1 + assumptions.investmentReturnRate;
    const endingTraditionalIra = Math.max(
      0,
      (beginningTraditionalIra - rmdAmount - iraWithdrawalForSpending - rothConversion - extraIraDraw) *
        growth,
    );
    const endingRothIra = Math.max(
      0,
      (beginningRothIra + rothConversion - rothWithdrawal - extraRothDraw) * growth,
    );
    const endingTaxable = Math.max(
      0,
      (beginningTaxable - taxableWithdrawal - extraTaxableDraw + surplusToTaxable) * growth,
    );

    cumulativeFederalTax += federalTax;
    cumulativeIrmaaCost += irmaaAnnualCost;
    totalRothConversions += rothConversion;

    rows.push({
      calendarYear,
      age,
      spouseAge,
      taxRuleStatus,
      irmaaRuleStatus,
      beginningTraditionalIra: roundDollars(beginningTraditionalIra),
      beginningRothIra: roundDollars(beginningRothIra),
      beginningTaxable: roundDollars(beginningTaxable),
      rmdAmount: roundDollars(rmdAmount),
      rothConversion: roundDollars(rothConversion),
      iraWithdrawalForSpending: roundDollars(iraWithdrawalForSpending + extraIraDraw),
      taxableWithdrawal: roundDollars(taxableWithdrawal + extraTaxableDraw),
      rothWithdrawal: roundDollars(rothWithdrawal + extraRothDraw),
      socialSecurityGross: roundDollars(socialSecurityGross),
      pensionAndOtherIncome: roundDollars(pensionAndOtherIncome),
      spendingTarget: roundDollars(spendingTarget),
      agi: roundDollars(taxResult.agi),
      irmaaMagi: roundDollars(taxResult.magiDefinitions.irmaaMagi),
      federalTax: roundDollars(federalTax),
      irmaaAnnualCost: roundDollars(irmaaAnnualCost),
      cumulativeFederalTax: roundDollars(cumulativeFederalTax),
      cumulativeIrmaaCost: roundDollars(cumulativeIrmaaCost),
      endingTraditionalIra: roundDollars(endingTraditionalIra),
      endingRothIra: roundDollars(endingRothIra),
      endingTaxable: roundDollars(endingTaxable),
      endingTotalBalance: roundDollars(endingTraditionalIra + endingRothIra + endingTaxable),
    });

    tradIra = endingTraditionalIra;
    rothIra = endingRothIra;
    taxable = endingTaxable;
  }

  const last = rows[rows.length - 1];
  const scenarioMeta: Record<ScenarioId, { name: string; description: string }> = {
    A: {
      name: 'Scenario A: No Roth Conversion',
      description: 'Baseline strategy with zero proactive Roth conversions; Traditional IRA draws occur only for RMDs and spending needs.',
    },
    B: {
      name: `Scenario B: Fill ${(assumptions.targetBracketRate * 100).toFixed(0)}% Tax Bracket`,
      description: `Converts Traditional IRA assets up to the top of the ${(assumptions.targetBracketRate * 100).toFixed(0)}% federal ordinary bracket each year.`,
    },
    C: {
      name: 'Scenario C: IRMAA-Aware Strategy',
      description: `Converts up to the ${(assumptions.targetBracketRate * 100).toFixed(0)}% bracket while capping MAGI at or below IRMAA Tier ${assumptions.irmaaMaxTierIndex} to avoid Medicare surcharge cliffs.`,
    },
  };

  return {
    id: scenarioId,
    name: scenarioMeta[scenarioId].name,
    description: scenarioMeta[scenarioId].description,
    rows,
    totalFederalTaxes: roundDollars(cumulativeFederalTax),
    totalIrmaaCosts: roundDollars(cumulativeIrmaaCost),
    totalCombinedCosts: roundDollars(cumulativeFederalTax + cumulativeIrmaaCost),
    totalRothConversions: roundDollars(totalRothConversions),
    endingTraditionalIra: last?.endingTraditionalIra ?? 0,
    endingRothIra: last?.endingRothIra ?? 0,
    endingTaxable: last?.endingTaxable ?? 0,
    endingTotalBalance: last?.endingTotalBalance ?? 0,
  };
}

export function runAllScenarios(
  profile: PersonalProfile,
  income: IncomeInputs,
  assumptions: ProjectionAssumptions,
): Record<ScenarioId, ScenarioSummary> {
  return {
    A: runMultiYearProjection(profile, income, assumptions, 'A'),
    B: runMultiYearProjection(profile, income, assumptions, 'B'),
    C: runMultiYearProjection(profile, income, assumptions, 'C'),
  };
}
