import { describe, expect, it } from 'vitest';
import { calculateFederalTax } from '../engine/federalTax';
import { calculateRmd, getRmdStartAge } from '../engine/rmd';
import {
  getProjectionIrmaaParameters,
  runAllScenarios,
  runMultiYearProjection,
} from '../engine/projection';
import { validateInputs } from '../engine/validation';
import { DEFAULT_WORKSPACE_STATE } from '../data/presets';
import type { IncomeInputs, PersonalProfile, ProjectionAssumptions } from '../engine/types';

function makeProfile(overrides: Partial<PersonalProfile> = {}): PersonalProfile {
  return {
    ...DEFAULT_WORKSPACE_STATE.profile,
    ...overrides,
  };
}

function makeIncome(overrides: Partial<IncomeInputs> = {}): IncomeInputs {
  return {
    wages: 0,
    pensionIncome: 0,
    socialSecurityBenefits: 0,
    traditionalIraWithdrawals: 0,
    rothConversions: 0,
    taxableInterest: 0,
    taxExemptInterest: 0,
    ordinaryDividends: 0,
    qualifiedDividends: 0,
    shortTermCapitalGains: 0,
    longTermCapitalGains: 0,
    otherIncome: 0,
    ...overrides,
  };
}

describe('Complete Application Review — Double-Counting Prevention & Income Accounting', () => {
  it('never double-counts qualified dividends inside ordinary dividends across AGI, taxable income, or NIIT', () => {
    const profile = makeProfile({ taxYear: 2026, filingStatus: 'single', taxpayerAge: 62 });
    const income = makeIncome({
      wages: 100000,
      ordinaryDividends: 20000,
      qualifiedDividends: 25000, // Deliberately exceeds ordinaryDividends -> must clamp to 20,000
      taxableInterest: 5000,
      taxExemptInterest: 10000,
      shortTermCapitalGains: 8000,
      longTermCapitalGains: 12000,
    });

    const issues = validateInputs(profile, income, 0);
    expect(issues.some((i) => i.field === 'qualifiedDividends' && i.severity === 'error')).toBe(
      true,
    );

    const tax = calculateFederalTax(profile, income);
    // AGI = 100k wages + 20k ord div (NOT 45k) + 5k tax int + 8k STCG + 12k LTCG = 145,000 (tax-exempt excluded)
    expect(tax.agi).toBe(145000);
    expect(tax.grossEconomicIncome).toBe(155000); // Includes 10k tax-exempt interest
    expect(tax.magiDefinitions.irmaaMagi).toBe(155000); // AGI + tax-exempt interest
    expect(tax.nonQualifiedDividends).toBe(0); // Clamped qualified == ordinary
    // Preferential = 20k clamped qualified div + 12k LTCG = 32,000
    expect(tax.preferentialIncome).toBe(32000);
    // Taxable income = 145,000 - 16,100 = 128,900; Ordinary taxable = 128,900 - 32,000 = 96,900
    expect(tax.taxableIncome).toBe(128900);
    expect(tax.ordinaryTaxableIncome).toBe(96900);
    // NII = 5k tax int + 20k ord div + 8k STCG + 12k LTCG = 45,000 (no double count of qualified div)
    expect(tax.netInvestmentIncome).toBe(45000);
  });

  it('guards against double-counting Roth conversions inside Traditional IRA withdrawals and enforces RMD-first rule', () => {
    const profile = makeProfile({
      taxYear: 2026,
      taxpayerAge: 74,
      traditionalIraBalance: 100000,
      priorYearEndIraBalance: 100000,
    });
    const rmd = calculateRmd({
      taxYear: 2026,
      ownerAge: 74,
      priorYearEndBalance: 100000,
      spouseIsSoleBeneficiary: false,
      isMarried: true,
    });
    const income = makeIncome({
      traditionalIraWithdrawals: 2000, // Below ~$3,922 RMD
      rothConversions: 120000, // Combined 122,000 > 100,000 IRA balance
    });

    const issues = validateInputs(profile, income, rmd.rmdAmount);
    expect(issues.some((i) => i.message.includes('exceed your current Traditional IRA balance'))).toBe(
      true,
    );
    expect(issues.some((i) => i.message.includes('Roth conversions cannot satisfy RMDs'))).toBe(
      true,
    );
  });

  it('verifies official 2027 IRS Rev. Proc. 2026-35 standard deductions and brackets', () => {
    const profile = makeProfile({
      taxYear: 2027,
      filingStatus: 'mfj',
      taxpayerAge: 68,
      spouseAge: 66,
    });
    // 2027 MFJ standard = $33,200 + 2 * $1,700 = $36,600 + 2 * $6,000 enhanced senior = $48,600 (MAGI <= $150k)
    const tax = calculateFederalTax(profile, makeIncome({ pensionIncome: 100000 }));
    expect(tax.deductions.baseStandardDeduction).toBe(33200);
    expect(tax.deductions.ageBasedStandardDeduction).toBe(3400);
    expect(tax.deductions.enhancedSeniorDeductionAllowed).toBe(12000);
    expect(tax.deductions.totalDeductionsTaken).toBe(48600);
    expect(tax.taxableIncome).toBe(51400);
    // 10% on first $25,600 = $2,560; 12% on remaining $25,800 = $3,096 -> total $5,656
    expect(tax.totalFederalTax).toBeCloseTo(5656, 2);
  });
});

describe('Complete Application Review — RMD Start Ages & IRS Pub. 590-B Tables', () => {
  it('applies exact SECURE 1.0 / 2.0 birth-year starting age rules and Table III / Table II divisors', () => {
    expect(getRmdStartAge(1948).startAge).toBe(70.5);
    expect(getRmdStartAge(1950).startAge).toBe(72);
    expect(getRmdStartAge(1955).startAge).toBe(73);
    expect(getRmdStartAge(1959).startAge).toBe(73);
    expect(getRmdStartAge(1960).startAge).toBe(75);

    // Table III age 73 (26.5) and age 80 (20.2)
    const rmd73 = calculateRmd({
      taxYear: 2026,
      ownerAge: 73,
      priorYearEndBalance: 265000,
      spouseIsSoleBeneficiary: true,
      spouseAge: 63, // Exactly 10 yrs younger -> NOT > 10 yrs -> must use Table III
      isMarried: true,
    });
    expect(rmd73.tableUsed).toBe('Table III (Uniform Lifetime)');
    expect(rmd73.isSpouseExceptionActive).toBe(false);
    expect(rmd73.distributionPeriod).toBe(26.5);
    expect(rmd73.rmdAmount).toBeCloseTo(10000, 2);

    // Table II spouse > 10 yrs younger (73 / 60 -> 28.6)
    const rmdJoint = calculateRmd({
      taxYear: 2026,
      ownerAge: 73,
      priorYearEndBalance: 286000,
      spouseIsSoleBeneficiary: true,
      spouseAge: 60, // 13 yrs younger -> Table II
      isMarried: true,
    });
    expect(rmdJoint.tableUsed).toBe('Table II (Joint Life & Last Survivor)');
    expect(rmdJoint.isSpouseExceptionActive).toBe(true);
    expect(rmdJoint.distributionPeriod).toBe(28.6);
    expect(rmdJoint.rmdAmount).toBeCloseTo(10000, 2);

    // Unsupported Table II pair (owner 75, spouse 30 -> outside 40..88 embedded grid) disclosed cleanly
    const rmdUnsupported = calculateRmd({
      taxYear: 2026,
      ownerAge: 75,
      priorYearEndBalance: 500000,
      spouseIsSoleBeneficiary: true,
      spouseAge: 30,
      isMarried: true,
    });
    expect(rmdUnsupported.tableUsed).toBe('Table II Unsupported Age Pair');
    expect(rmdUnsupported.distributionPeriod).toBeNull();
    expect(rmdUnsupported.unsupportedReason).toBeTruthy();
  });
});

describe('Complete Application Review — Multi-Year Cash Flow & Monotonic Projected IRMAA', () => {
  it('does not double-withdraw Traditional IRA spending draws when taxable balance is $0', () => {
    const profile = makeProfile({
      taxYear: 2026,
      filingStatus: 'single',
      taxpayerAge: 70,
      traditionalIraBalance: 500000,
      rothIraBalance: 0,
      taxableBalance: 0,
      taxpayerMedicareStatus: 'part_b_and_d',
    });
    const income = makeIncome({ pensionIncome: 0, socialSecurityBenefits: 0 });
    const assumptions: ProjectionAssumptions = {
      startAge: 70,
      endAge: 70,
      investmentReturnRate: 0, // 0% growth for exact dollar reconciliation
      inflationRate: 0,
      annualSpending: 50000,
      socialSecurityCola: 0,
      targetBracketRate: 0.22,
      irmaaMaxTierIndex: 0,
      taxBracketInflationRate: 0,
    };

    const result = runMultiYearProjection(profile, income, assumptions, 'A');
    const row = result.rows[0];
    // Spending = $50,000 (drawn from Trad IRA) + Federal tax on $50k (~$3,054) -> total IRA draw should be ~$53,054 (NOT ~$103,054!)
    expect(row.iraWithdrawalForSpending).toBeGreaterThan(50000);
    expect(row.iraWithdrawalForSpending).toBeLessThan(60000);
    expect(row.endingTraditionalIra).toBe(500000 - row.iraWithdrawalForSpending);
  });

  it('keeps projected 2028+ IRMAA tier boundaries strictly monotonic even under 5% inflation in 2055', () => {
    const { table, status } = getProjectionIrmaaParameters(2055, 0.05);
    expect(status).toBe('projected');

    for (let i = 0; i < table.tiers.length; i++) {
      const t = table.tiers[i];
      expect(t.singleMax).toBeGreaterThan(t.singleMin);
      expect(t.mfjMax).toBeGreaterThan(t.mfjMin);
      if (i > 0) {
        expect(t.singleMin).toBe(table.tiers[i - 1].singleMax);
        expect(t.mfjMin).toBe(table.tiers[i - 1].mfjMax);
      }
    }

    for (let i = 0; i < table.mfsLivedWithSpouseTiers.length; i++) {
      const t = table.mfsLivedWithSpouseTiers[i];
      expect(t.max).toBeGreaterThan(t.min);
      if (i > 0) {
        expect(t.min).toBe(table.mfsLivedWithSpouseTiers[i - 1].max);
      }
    }

    // Also verify Scenarios A / B / C all run cleanly from ages 70 to 95
    const all = runAllScenarios(
      DEFAULT_WORKSPACE_STATE.profile,
      DEFAULT_WORKSPACE_STATE.income,
      DEFAULT_WORKSPACE_STATE.assumptions,
    );
    expect(all.A.rows).toHaveLength(26);
    expect(all.B.rows).toHaveLength(26);
    expect(all.C.rows).toHaveLength(26);
    expect(all.A.totalRothConversions).toBe(0);
    expect(all.B.totalRothConversions).toBeGreaterThan(0);
    expect(all.C.totalIrmaaCosts).toBeLessThanOrEqual(all.B.totalIrmaaCosts);
  });
});
