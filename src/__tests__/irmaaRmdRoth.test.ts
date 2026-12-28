import { describe, expect, it } from 'vitest';
import { calculateIrmaa } from '../engine/irmaa';
import { calculateRmd, getRmdStartAge } from '../engine/rmd';
import { analyzeRothConversion } from '../engine/rothConversion';
import { runAllScenarios } from '../engine/projection';
import type { IncomeInputs, PersonalProfile, ProjectionAssumptions } from '../engine/types';

describe('Medicare IRMAA Calculator (Official 2025, 2026 & 2027 CMS Tables)', () => {
  it('maps 2024 tax year to official 2026 CMS table and tests exact cliff boundary ($109,000 vs $109,001)', () => {
    const atCliff = calculateIrmaa({
      taxYear: 2024,
      filingStatus: 'single',
      mfsLivedWithSpouse: false,
      irmaaMagi: 109000,
      bothSpousesOnMedicare: false,
    });
    expect(atCliff.applicablePremiumYear).toBe(2026);
    expect(atCliff.status).toBe('official');
    expect(atCliff.tierIndex).toBe(0);
    expect(atCliff.partBIrmaaMonthlyPerPerson).toBe(0);
    expect(atCliff.partDIrmaaMonthlyPerPerson).toBe(0);

    const oneDollarOver = calculateIrmaa({
      taxYear: 2024,
      filingStatus: 'single',
      mfsLivedWithSpouse: false,
      irmaaMagi: 109001,
      bothSpousesOnMedicare: false,
    });
    expect(oneDollarOver.tierIndex).toBe(1);
    expect(oneDollarOver.partBIrmaaMonthlyPerPerson).toBe(81.20);
    expect(oneDollarOver.partDIrmaaMonthlyPerPerson).toBe(14.50);
    expect(oneDollarOver.totalIrmaaAnnualHousehold).toBeCloseTo((81.2 + 14.5) * 12, 2);
  });

  it('maps 2025 tax year to official 2027 CMS table and doubles annual cost when both MFJ spouses are on Medicare', () => {
    const mfj = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfj',
      mfsLivedWithSpouse: false,
      irmaaMagi: 300000, // Tier 2 in 2027: > $282k and <= $354k
      bothSpousesOnMedicare: true,
    });
    expect(mfj.applicablePremiumYear).toBe(2027);
    expect(mfj.status).toBe('official');
    expect(mfj.tierIndex).toBe(2);
    expect(mfj.partBIrmaaMonthlyPerPerson).toBe(209.40);
    expect(mfj.partDIrmaaMonthlyPerPerson).toBe(39.70);
    expect(mfj.beneficiaryCount).toBe(2);
    expect(mfj.totalIrmaaAnnualHousehold).toBeCloseTo((209.4 + 39.7) * 12 * 2, 2);
  });

  it('enforces strict CMS >= boundary for top tier ($500,000 Single / $750,000 MFJ)', () => {
    const justBelowTop = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'single',
      mfsLivedWithSpouse: false,
      irmaaMagi: 499999,
      bothSpousesOnMedicare: false,
    });
    expect(justBelowTop.tierIndex).toBe(4);
    expect(justBelowTop.partBIrmaaMonthlyPerPerson).toBe(460.60);

    const exactTop = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'single',
      mfsLivedWithSpouse: false,
      irmaaMagi: 500000,
      bothSpousesOnMedicare: false,
    });
    expect(exactTop.tierIndex).toBe(5);
    expect(exactTop.partBIrmaaMonthlyPerPerson).toBe(502.40);
    expect(exactTop.partDIrmaaMonthlyPerPerson).toBe(96.40);
  });

  it('applies harsher MFS (lived with spouse) 3-tier CMS schedule', () => {
    const mfs = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfs',
      mfsLivedWithSpouse: true,
      irmaaMagi: 115000, // > $112k and < $388k jumps directly to Tier 1 ($460.60 Part B + $88.30 Part D)
      bothSpousesOnMedicare: false,
    });
    expect(mfs.tierIndex).toBe(1);
    expect(mfs.partBIrmaaMonthlyPerPerson).toBe(460.60);
    expect(mfs.partDIrmaaMonthlyPerPerson).toBe(88.30);
  });

  it('explicitly flags 2028/2029 premium years as unannounced rather than silently substituting official status', () => {
    const res2026Tax = calculateIrmaa({
      taxYear: 2026,
      filingStatus: 'single',
      mfsLivedWithSpouse: false,
      irmaaMagi: 120000,
      bothSpousesOnMedicare: false,
    });
    expect(res2026Tax.applicablePremiumYear).toBe(2028);
    expect(res2026Tax.status).toBe('unannounced');
    expect(res2026Tax.referenceYearUsed).toBe(2027);
  });
});

describe('RMD Calculator (IRS Pub. 590-B & SECURE 2.0)', () => {
  it('determines SECURE 2.0 starting ages accurately by birth year', () => {
    expect(getRmdStartAge(1950).startAge).toBe(72);
    expect(getRmdStartAge(1953).startAge).toBe(73);
    expect(getRmdStartAge(1959).startAge).toBe(73);
    expect(getRmdStartAge(1960).startAge).toBe(75);
  });

  it('computes exact Table III Uniform Lifetime RMD at age 73 and 80', () => {
    // Age 73 in 2026 -> born 1953 -> start age 73 -> divisor 26.5 -> $1,000,000 / 26.5 = $37,735.85
    const rmd73 = calculateRmd({
      taxYear: 2026,
      ownerAge: 73,
      priorYearEndBalance: 1000000,
      spouseIsSoleBeneficiary: true,
      spouseAge: 71,
      isMarried: true,
    });
    expect(rmd73.isRmdRequired).toBe(true);
    expect(rmd73.tableUsed).toBe('Table III (Uniform Lifetime)');
    expect(rmd73.distributionPeriod).toBe(26.5);
    expect(rmd73.rmdAmount).toBeCloseTo(37735.85, 2);

    // Age 80 -> divisor 20.2 -> $500,000 / 20.2 = $24,752.48
    const rmd80 = calculateRmd({
      taxYear: 2026,
      ownerAge: 80,
      priorYearEndBalance: 500000,
      spouseIsSoleBeneficiary: false,
      isMarried: false,
    });
    expect(rmd80.distributionPeriod).toBe(20.2);
    expect(rmd80.rmdAmount).toBeCloseTo(24752.48, 2);
  });

  it('applies Table II Joint Life exception when sole-beneficiary spouse is > 10 years younger', () => {
    // Owner 75, Spouse 55 (20 years younger) -> Table II divisor = 32.4 (vs Table III 24.6)
    const rmdJoint = calculateRmd({
      taxYear: 2026,
      ownerAge: 75,
      priorYearEndBalance: 1000000,
      spouseIsSoleBeneficiary: true,
      spouseAge: 55,
      isMarried: true,
    });
    expect(rmdJoint.tableUsed).toBe('Table II (Joint Life & Last Survivor)');
    expect(rmdJoint.isSpouseExceptionActive).toBe(true);
    expect(rmdJoint.distributionPeriod).toBe(32.4);
    expect(rmdJoint.rmdAmount).toBeCloseTo(1000000 / 32.4, 2);

    // Exactly 10 years younger does NOT qualify (must be MORE than 10 years younger)
    const rmdTenYears = calculateRmd({
      taxYear: 2026,
      ownerAge: 75,
      priorYearEndBalance: 1000000,
      spouseIsSoleBeneficiary: true,
      spouseAge: 65,
      isMarried: true,
    });
    expect(rmdTenYears.tableUsed).toBe('Table III (Uniform Lifetime)');
    expect(rmdTenYears.distributionPeriod).toBe(24.6);
  });

  it('returns $0 RMD before owner reaches SECURE 2.0 starting age', () => {
    // Age 73 in 2033 (born 1960 -> starts at 75)
    const rmdNotYet = calculateRmd({
      taxYear: 2033,
      ownerAge: 73,
      priorYearEndBalance: 800000,
      spouseIsSoleBeneficiary: false,
      isMarried: false,
    });
    expect(rmdNotYet.rmdStartAge).toBe(75);
    expect(rmdNotYet.isRmdRequired).toBe(false);
    expect(rmdNotYet.rmdAmount).toBe(0);
  });
});

describe('Roth Conversion Planner & Multi-Year Scenarios A/B/C', () => {
  const sampleProfile: PersonalProfile = {
    taxYear: 2025,
    filingStatus: 'mfj',
    mfsLivedWithSpouse: false,
    taxpayerAge: 70,
    spouseAge: 68,
    stateOfResidence: 'FL',
    traditionalIraBalance: 1200000,
    rothIraBalance: 150000,
    taxableBalance: 300000,
    itemizedDeductions: 0,
    useItemizedDeductions: false,
    spouseIsSoleBeneficiary: true,
    priorYearEndIraBalance: 1200000,
    bothSpousesOnMedicare: true,
  };

  const sampleIncome: IncomeInputs = {
    wages: 0,
    pensionIncome: 30000,
    socialSecurityBenefits: 50000,
    traditionalIraWithdrawals: 20000,
    rothConversions: 0,
    taxableInterest: 4000,
    taxExemptInterest: 2000,
    ordinaryDividends: 8000,
    qualifiedDividends: 6000,
    shortTermCapitalGains: 0,
    longTermCapitalGains: 0,
    otherIncome: 0,
  };

  it('computes additional federal tax, effective marginal conversion cost, and IRMAA jump accurately', () => {
    // Converting $150,000 in 2025 pushes MFJ MAGI past $224,000 (2027 official CMS Tier 1 cliff!)
    const analysis = analyzeRothConversion(sampleProfile, sampleIncome, 150000);
    expect(analysis.additionalFederalTax).toBeGreaterThan(0);
    expect(analysis.effectiveMarginalConversionRate).toBeGreaterThan(0.12);
    expect(analysis.triggersIrmaaJump).toBe(true);
    expect(analysis.additionalAnnualIrmaaHousehold).toBeGreaterThan(0);
    expect(analysis.withConversionIrmaa.applicablePremiumYear).toBe(2027);
    expect(analysis.withConversionIrmaa.status).toBe('official');
  });

  it('projects ages 70 to 95 across Scenarios A, B, and C with clear official vs projected flags', () => {
    const assumptions: ProjectionAssumptions = {
      startAge: 70,
      endAge: 95,
      investmentReturnRate: 0.06,
      inflationRate: 0.025,
      annualSpending: 95000,
      socialSecurityCola: 0.025,
      targetBracketRate: 0.24,
      irmaaMaxTierIndex: 0,
      taxBracketInflationRate: 0.025,
    };

    const scenarios = runAllScenarios(sampleProfile, sampleIncome, assumptions);
    expect(scenarios.A.rows).toHaveLength(26); // Ages 70..95 inclusive
    expect(scenarios.B.rows).toHaveLength(26);
    expect(scenarios.C.rows).toHaveLength(26);

    // Scenario A has zero Roth conversions
    expect(scenarios.A.totalRothConversions).toBe(0);
    // Scenario B converts more aggressively than Scenario C (which respects IRMAA Tier 0 cap)
    expect(scenarios.B.totalRothConversions).toBeGreaterThan(0);
    expect(scenarios.C.totalRothConversions).toBeGreaterThan(0);
    expect(scenarios.C.totalIrmaaCosts).toBeLessThanOrEqual(scenarios.B.totalIrmaaCosts);

    // Verify official vs projected status transition at calendar year 2028
    const row2027 = scenarios.A.rows.find((r) => r.calendarYear === 2027);
    const row2028 = scenarios.A.rows.find((r) => r.calendarYear === 2028);
    expect(row2027?.taxRuleStatus).toBe('official');
    expect(row2028?.taxRuleStatus).toBe('projected');
  });
});
