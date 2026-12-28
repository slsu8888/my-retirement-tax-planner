import { describe, expect, it } from 'vitest';
import { calculateFederalTax } from '../engine/federalTax';
import { calculateTaxableSocialSecurity } from '../engine/socialSecurity';
import { validateInputs } from '../engine/validation';
import type { IncomeInputs, PersonalProfile } from '../engine/types';

function makeProfile(overrides: Partial<PersonalProfile> = {}): PersonalProfile {
  return {
    taxYear: 2026,
    filingStatus: 'single',
    mfsLivedWithSpouse: true,
    taxpayerAge: 60,
    spouseAge: 60,
    stateOfResidence: 'CA',
    traditionalIraBalance: 500000,
    rothIraBalance: 100000,
    taxableBalance: 200000,
    itemizedDeductions: 0,
    useItemizedDeductions: false,
    spouseIsSoleBeneficiary: true,
    priorYearEndIraBalance: 500000,
    bothSpousesOnMedicare: true,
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

describe('Federal Income Tax — Progressive Brackets & Deductions', () => {
  it('matches official 2026 Single worked example ($95,000 wages, Rev. Proc. 2025-32)', () => {
    const res = calculateFederalTax(
      makeProfile({ taxYear: 2026, filingStatus: 'single', taxpayerAge: 60 }),
      makeIncome({ wages: 95000 }),
    );
    // Std deduction 2026 Single = $16,100 -> Taxable = $78,900
    // 10% on 12,400 = 1,240
    // 12% on (50,400 - 12,400 = 38,000) = 4,560 -> cumulative 5,800
    // 22% on (78,900 - 50,400 = 28,500) = 6,270 -> total 12,070
    expect(res.deductions.totalStandardDeduction).toBe(16100);
    expect(res.taxableIncome).toBe(78900);
    expect(res.ordinaryIncomeTax).toBeCloseTo(12070, 2);
    expect(res.marginalOrdinaryRate).toBe(0.22);
    expect(res.remainingCurrentBracketCapacity).toBeCloseTo(105700 - 78900, 2);
  });

  it('matches official 2026 Senior MFJ both 65+ including OBBBA $12,000 enhanced deduction', () => {
    const res = calculateFederalTax(
      makeProfile({ taxYear: 2026, filingStatus: 'mfj', taxpayerAge: 67, spouseAge: 66 }),
      makeIncome({ pensionIncome: 110000 }),
    );
    // 2026 MFJ std ded: 32,200 + 2 * 1,650 = 35,500
    // Enhanced senior deduction (MAGI $110k <= $150k): 2 * 6,000 = 12,000
    // Total deductions = 47,500 -> Taxable = 62,500
    // 10% on 24,800 = 2,480; 12% on 37,700 = 4,524 -> Total = 7,004
    expect(res.deductions.totalStandardDeduction).toBe(35500);
    expect(res.deductions.enhancedSeniorDeductionAllowed).toBe(12000);
    expect(res.taxableIncome).toBe(62500);
    expect(res.totalFederalTax).toBeCloseTo(7004, 2);
  });

  it('phases out the 2025–2028 $6,000 enhanced senior deduction at 6% above MAGI threshold', () => {
    // Single 68yo with $95,000 MAGI -> excess = $20,000 -> reduction = 6% * $20,000 = $1,200 -> $4,800 allowed
    const res = calculateFederalTax(
      makeProfile({ taxYear: 2026, filingStatus: 'single', taxpayerAge: 68 }),
      makeIncome({ pensionIncome: 95000 }),
    );
    expect(res.deductions.enhancedSeniorDeductionAllowed).toBeCloseTo(4800, 2);

    // At $175,000 MAGI Single, senior deduction phases out completely to $0
    const resZero = calculateFederalTax(
      makeProfile({ taxYear: 2026, filingStatus: 'single', taxpayerAge: 68 }),
      makeIncome({ pensionIncome: 175000 }),
    );
    expect(resZero.deductions.enhancedSeniorDeductionAllowed).toBe(0);

    // MFS is ineligible for the enhanced senior deduction per IRS Pub. 6142
    const resMfs = calculateFederalTax(
      makeProfile({ taxYear: 2026, filingStatus: 'mfs', taxpayerAge: 68 }),
      makeIncome({ pensionIncome: 60000 }),
    );
    expect(resMfs.deductions.enhancedSeniorDeductionAllowed).toBe(0);
  });

  it('allows enhanced senior deduction even when itemizing, while replacing age-65 standard add-on', () => {
    const res = calculateFederalTax(
      makeProfile({
        taxYear: 2026,
        filingStatus: 'single',
        taxpayerAge: 70,
        useItemizedDeductions: true,
        itemizedDeductions: 25000,
      }),
      makeIncome({ pensionIncome: 70000 }),
    );
    expect(res.deductions.deductionMethodUsed).toBe('itemized');
    expect(res.deductions.primaryDeductionTaken).toBe(25000);
    expect(res.deductions.enhancedSeniorDeductionAllowed).toBe(6000);
    expect(res.deductions.totalDeductionsTaken).toBe(31000);
    expect(res.taxableIncome).toBe(39000);
  });
});

describe('Qualified Dividends & Long-Term Capital Gains Stacking (No Double Counting)', () => {
  it('stacks LTCG on top of ordinary taxable income across 0% and 15% brackets (2026 Single)', () => {
    // 2026 Single: wages $45,000 - $16,100 std ded = $28,900 ordinary taxable income.
    // $25,000 LTCG stacked on $28,900:
    // 0% cap = $49,450 -> $20,550 at 0% ($0), remaining $4,450 at 15% ($667.50)
    const res = calculateFederalTax(
      makeProfile({ taxYear: 2026, filingStatus: 'single', taxpayerAge: 60 }),
      makeIncome({ wages: 45000, longTermCapitalGains: 25000 }),
    );
    expect(res.ordinaryTaxableIncome).toBe(28900);
    expect(res.preferentialIncome).toBe(25000);
    expect(res.preferentialCapitalGainsTax).toBeCloseTo(667.5, 2);
  });

  it('prevents double counting of qualified dividends inside ordinary dividends', () => {
    // Ordinary dividends = $20,000, of which $15,000 are qualified dividends -> total dividends in AGI = $20,000 (NOT $35,000!)
    const res = calculateFederalTax(
      makeProfile({ taxYear: 2026, filingStatus: 'mfj', taxpayerAge: 60, spouseAge: 60 }),
      makeIncome({ ordinaryDividends: 20000, qualifiedDividends: 15000, pensionIncome: 50000 }),
    );
    expect(res.agi).toBe(70000);
    expect(res.nonQualifiedDividends).toBe(5000);
    expect(res.preferentialIncome).toBe(15000);
    // Taxable income = 70,000 - 32,200 = 37,800 -> well under 2026 MFJ 0% cap ($98,900)
    expect(res.preferentialCapitalGainsTax).toBe(0);
  });

  it('clamps qualified dividends and reports validation error if qualified > ordinary', () => {
    const profile = makeProfile();
    const badIncome = makeIncome({ ordinaryDividends: 5000, qualifiedDividends: 9000 });
    const issues = validateInputs(profile, badIncome);
    expect(issues.some((i) => i.field === 'qualifiedDividends' && i.severity === 'error')).toBe(true);

    const res = calculateFederalTax(profile, badIncome);
    expect(res.agi).toBe(5000);
    expect(res.nonQualifiedDividends).toBe(0);
  });

  it('applies 20% LTCG rate and 3.8% NIIT on high investment income', () => {
    const res = calculateFederalTax(
      makeProfile({ taxYear: 2026, filingStatus: 'mfj', taxpayerAge: 62, spouseAge: 62 }),
      makeIncome({ pensionIncome: 200000, longTermCapitalGains: 500000 }),
    );
    // AGI = $700,000, Std Ded = $32,200 -> Taxable = $667,800
    // Ordinary = $167,800, Preferential = $500,000
    // 2026 MFJ 0% cap = $98,900 (already filled by ordinary $167,800)
    // 15% cap = $613,700 -> room = 613,700 - 167,800 = $445,900 at 15% = $66,885
    // 20% portion = 500,000 - 445,900 = $54,100 at 20% = $10,820 -> Pref tax = $77,705
    // NIIT: MAGI $700k - $250k = $450k < NII $500k -> 3.8% * $450,000 = $17,100
    expect(res.preferentialCapitalGainsTax).toBeCloseTo(77705, 2);
    expect(res.niitTax).toBeCloseTo(17100, 2);
  });
});

describe('Social Security Taxation (IRC § 86 / IRS Publication 915)', () => {
  it('taxes 0% below base threshold ($25k Single / $32k MFJ)', () => {
    const single = calculateTaxableSocialSecurity(24000, 10000, 0, 'single');
    // Provisional = 10,000 + 12,000 = 22,000 <= 25,000
    expect(single.taxableAmount).toBe(0);

    const mfj = calculateTaxableSocialSecurity(40000, 10000, 1000, 'mfj');
    // Provisional = 10,000 + 1,000 + 20,000 = 31,000 <= 32,000
    expect(mfj.taxableAmount).toBe(0);
  });

  it('includes tax-exempt interest in provisional income and taxes 50% tier accurately', () => {
    // Single: SS = $20,000, other = $15,000, tax-exempt interest = $5,000
    // Provisional = 15,000 + 5,000 + 10,000 = $30,000 -> $5,000 over $25,000 -> 50% = $2,500
    const res = calculateTaxableSocialSecurity(20000, 15000, 5000, 'single');
    expect(res.provisionalIncome).toBe(30000);
    expect(res.taxableAmount).toBe(2500);
  });

  it('computes 85% tier and caps taxable benefits at 85% of gross SS', () => {
    // MFJ: SS = $40,000, other = $50,000 -> Provisional = $70,000
    // Tier 1 = min(0.5*12000, 0.5*40000) = 6,000
    // Tier 2 = 0.85 * (70,000 - 44,000 = 26,000) = 22,100
    // Sum = 28,100 < 0.85 * 40,000 (34,000) -> $28,100
    const mid = calculateTaxableSocialSecurity(40000, 50000, 0, 'mfj');
    expect(mid.taxableAmount).toBe(28100);

    // High income caps at 85% * $40,000 = $34,000
    const high = calculateTaxableSocialSecurity(40000, 150000, 0, 'mfj');
    expect(high.taxableAmount).toBe(34000);
  });

  it('applies $0 threshold for Married Filing Separately who lived with spouse', () => {
    const mfsLivedTogether = calculateTaxableSocialSecurity(30000, 20000, 0, 'mfs', true);
    // Provisional = 35,000 -> min(0.85*30000=25500, 0.85*35000=29750) = 25,500
    expect(mfsLivedTogether.taxableAmount).toBe(25500);

    const mfsLivedApart = calculateTaxableSocialSecurity(30000, 10000, 0, 'mfs', false);
    // Provisional = 25,000 <= 25,000 -> $0
    expect(mfsLivedApart.taxableAmount).toBe(0);
  });
});

describe('Filing Status & Tax Year Differences (2024–2027)', () => {
  it('differentiates Single, MFJ, MFS, and HOH standard deductions and brackets', () => {
    const income = makeIncome({ pensionIncome: 120000 });
    const single = calculateFederalTax(makeProfile({ taxYear: 2026, filingStatus: 'single' }), income);
    const hoh = calculateFederalTax(makeProfile({ taxYear: 2026, filingStatus: 'hoh' }), income);
    const mfj = calculateFederalTax(makeProfile({ taxYear: 2026, filingStatus: 'mfj' }), income);
    const mfs = calculateFederalTax(makeProfile({ taxYear: 2026, filingStatus: 'mfs' }), income);

    expect(mfj.totalFederalTax).toBeLessThan(hoh.totalFederalTax);
    expect(hoh.totalFederalTax).toBeLessThan(single.totalFederalTax);
    expect(single.totalFederalTax).toBeCloseTo(mfs.totalFederalTax, 2); // Below MFS 35% compression
  });

  it('reflects official year-over-year changes across 2024, 2025, 2026, and 2027', () => {
    const income = makeIncome({ pensionIncome: 90000 });
    const y2024 = calculateFederalTax(
      makeProfile({ taxYear: 2024, filingStatus: 'single', taxpayerAge: 68 }),
      income,
    );
    const y2025 = calculateFederalTax(
      makeProfile({ taxYear: 2025, filingStatus: 'single', taxpayerAge: 68 }),
      income,
    );
    const y2026 = calculateFederalTax(
      makeProfile({ taxYear: 2026, filingStatus: 'single', taxpayerAge: 68 }),
      income,
    );
    const y2027 = calculateFederalTax(
      makeProfile({ taxYear: 2027, filingStatus: 'single', taxpayerAge: 68 }),
      income,
    );

    // 2024 had NO enhanced senior deduction; 2025–2027 have it under P.L. 119-21
    expect(y2024.deductions.enhancedSeniorDeductionAllowed).toBe(0);
    expect(y2025.deductions.enhancedSeniorDeductionAllowed).toBeCloseTo(5100, 2); // 6000 - 6%*(90k-75k)
    expect(y2026.deductions.baseStandardDeduction).toBe(16100);
    expect(y2027.deductions.baseStandardDeduction).toBe(16600);
    expect(y2027.totalFederalTax).toBeLessThan(y2026.totalFederalTax);
    expect(y2025.totalFederalTax).toBeLessThan(y2024.totalFederalTax);
  });
});
