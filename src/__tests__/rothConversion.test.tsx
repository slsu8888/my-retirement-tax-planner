import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { analyzeRothConversion } from '../engine/rothConversion';
import { RothConversionView } from '../components/calculators/RothConversionView';
import type { IncomeInputs, PersonalProfile } from '../engine/types';

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', MockResizeObserver);

function makeProfile(overrides: Partial<PersonalProfile> = {}): PersonalProfile {
  return {
    taxYear: 2026,
    filingStatus: 'single',
    mfsLivedWithSpouse: false,
    taxpayerAge: 62,
    spouseAge: 62,
    stateOfResidence: 'TX',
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

describe('Roth Conversion Planning Engine — Exact Incremental Tax & Interactions', () => {
  it('handles $0 proposed conversion with zero incremental tax and zero effective rate', () => {
    const res = analyzeRothConversion(
      makeProfile({ taxYear: 2026, filingStatus: 'single', taxpayerAge: 62 }),
      makeIncome({ pensionIncome: 50000 }),
      0,
    );
    expect(res.additionalFederalTax).toBe(0);
    expect(res.effectiveMarginalConversionRate).toBe(0);
    expect(res.baselineTax.totalFederalTax).toBe(res.withConversionTax.totalFederalTax);
    expect(res.differsFromOrdinaryBracketRate).toBe(false);
  });

  it('captures the Social Security tax torpedo: effective marginal conversion rate = 22.2% inside the 12% bracket', () => {
    // Single age 62 in 2026 (no senior bonus phase-out, clean SS 85% zone):
    // SS = $36,000 (half = $18,000). Pension = $26,000 -> Provisional = $44,000 (well above $34,000 85% threshold)
    // Max taxable SS = 85% * $36,000 = $30,600.
    // Baseline taxable SS: tier1 = $4,500 + 0.85 * ($44,000 - $34,000) = $13,000.
    // Add $10,000 Roth conversion -> Provisional = $54,000 -> Taxable SS = $4,500 + 0.85 * $20,000 = $21,500 (+$8,500!).
    // Baseline AGI = $26,000 + $13,000 = $39,000 -> Taxable = $39,000 - $16,100 = $22,900 (in 12% bracket: $12,400..$50,400).
    // After conv AGI = $26,000 + $10,000 + $21,500 = $57,500 -> Taxable = $41,400 (still strictly inside 12% bracket!).
    // Incremental taxable income = $18,500 -> Incremental tax = 12% * $18,500 = $2,220.
    // Effective marginal conversion tax rate = $2,220 / $10,000 = 22.2%, NOT 12%!
    const res = analyzeRothConversion(
      makeProfile({ taxYear: 2026, filingStatus: 'single', taxpayerAge: 62 }),
      makeIncome({ pensionIncome: 26000, socialSecurityBenefits: 36000 }),
      10000,
    );

    expect(res.baselineTax.marginalOrdinaryRate).toBe(0.12);
    expect(res.withConversionTax.marginalOrdinaryRate).toBe(0.12);
    expect(res.socialSecurityTaxIncrease).toBeCloseTo(8500, 2);
    expect(res.additionalFederalTax).toBeCloseTo(2220, 2);
    expect(res.effectiveMarginalConversionRate).toBeCloseTo(0.222, 4);
    expect(res.differsFromOrdinaryBracketRate).toBe(true);
    expect(res.rateDifferenceReasons.some((r) => r.includes('Social Security'))).toBe(true);
  });

  it('captures qualified dividends & LTCG stacking bump-up: 12% ordinary + 15% LTCG bump = 27% effective marginal rate', () => {
    // 2026 Single age 62 (Std Ded $16,100; 12% bracket $12,400..$50,400; 0% LTCG cap $49,450):
    // Wages = $45,000 -> Ordinary taxable = $28,900.
    // Qualified Dividends = $10,000 (inside Ordinary Dividends = $10,000) + LTCG = $20,000 -> Preferential = $30,000.
    // Before conversion: $20,550 of preferential at 0% ($49,450 - $28,900), $9,450 at 15% ($1,417.50).
    // Proposed $10,000 Roth conversion:
    //   - Ordinary taxable rises $28,900 -> $38,900 (entirely in 12% bracket -> +$1,200 ordinary tax).
    //   - 0% LTCG room shrinks $20,550 -> $10,550, pushing $10,000 of QDiv/LTCG from 0% to 15% (+$1,500 pref tax).
    //   - Total incremental federal tax = $2,700 -> Effective marginal conversion rate = 27.0% (NOT 12%!).
    const res = analyzeRothConversion(
      makeProfile({ taxYear: 2026, filingStatus: 'single', taxpayerAge: 62 }),
      makeIncome({
        wages: 45000,
        ordinaryDividends: 10000,
        qualifiedDividends: 10000,
        longTermCapitalGains: 20000,
      }),
      10000,
    );

    expect(res.baselineTax.marginalOrdinaryRate).toBe(0.12);
    expect(res.withConversionTax.marginalOrdinaryRate).toBe(0.12);
    expect(res.ordinaryTaxIncrease).toBeCloseTo(1200, 2);
    expect(res.preferentialTaxIncrease).toBeCloseTo(1500, 2);
    expect(res.additionalFederalTax).toBeCloseTo(2700, 2);
    expect(res.effectiveMarginalConversionRate).toBeCloseTo(0.27, 4);
    expect(res.differsFromOrdinaryBracketRate).toBe(true);
    expect(res.rateDifferenceReasons.some((r) => r.includes('Qualified dividends'))).toBe(true);
  });

  it('captures 3.8% NIIT triggered by conversion pushing MAGI over $250,000 MFJ threshold', () => {
    // 2026 MFJ age 62: Pension $190,000 + Qualified Dividends $50,000 -> Baseline MAGI = $240,000 (< $250k, NIIT = $0).
    // Converting $30,000 raises MAGI to $270,000 -> $20,000 excess MAGI exposed to 3.8% NIIT = +$760 NIIT!
    const res = analyzeRothConversion(
      makeProfile({ taxYear: 2026, filingStatus: 'mfj', taxpayerAge: 62, spouseAge: 62 }),
      makeIncome({
        pensionIncome: 190000,
        ordinaryDividends: 50000,
        qualifiedDividends: 50000,
      }),
      30000,
    );

    expect(res.baselineTax.niitTax).toBe(0);
    expect(res.niitTaxIncrease).toBeCloseTo(760, 2);
    expect(res.effectiveMarginalConversionRate).toBeGreaterThan(res.withConversionTax.marginalOrdinaryRate);
    expect(res.rateDifferenceReasons.some((r) => r.includes('NIIT'))).toBe(true);
  });

  it('captures 2025–2028 enhanced senior deduction 6% phase-out raising effective conversion rate above 22%', () => {
    // 2026 Single age 68: Std ded = $16,100 + $2,050 = $18,150.
    // Pension $80,000 -> MAGI $80k (above $75k threshold -> senior ded = $6,000 - 6%*$5,000 = $5,700).
    // Baseline taxable = $80,000 - $23,850 = $56,150 (in 22% bracket: $50,400..$105,700).
    // Convert $10,000 -> MAGI $90k -> senior ded drops by $600 to $5,100.
    // Taxable income increases by $10,600 (still in 22% bracket) -> tax increases by 22% * $10,600 = $2,332.
    // Effective marginal conversion rate = 23.32% (NOT 22%!).
    const res = analyzeRothConversion(
      makeProfile({ taxYear: 2026, filingStatus: 'single', taxpayerAge: 68 }),
      makeIncome({ pensionIncome: 80000 }),
      10000,
    );

    expect(res.seniorDeductionReduction).toBeCloseTo(600, 2);
    expect(res.additionalFederalTax).toBeCloseTo(2332, 2);
    expect(res.effectiveMarginalConversionRate).toBeCloseTo(0.2332, 4);
    expect(res.differsFromOrdinaryBracketRate).toBe(true);
  });

  it('reports remaining room in EVERY ordinary tax bracket and exact conversion capacity to fill each bracket', () => {
    const profile = makeProfile({ taxYear: 2026, filingStatus: 'mfj', taxpayerAge: 70, spouseAge: 68 });
    const income = makeIncome({
      pensionIncome: 30000,
      socialSecurityBenefits: 45000,
      traditionalIraWithdrawals: 20000,
    });

    const res = analyzeRothConversion(profile, income, 40000);
    expect(res.bracketRoomBreakdown).toHaveLength(7);

    // Verify 10%, 12%, 22%, 24%, 32%, 35%, 37% rates are all present
    expect(res.bracketRoomBreakdown.map((b) => b.rate)).toEqual([
      0.1, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37,
    ]);

    // Check that filling the 22% bracket using the reported `conversionToFillFromZero` lands at or just below the 22% cap ($211,400 in 2026 MFJ)
    const row22 = res.bracketRoomBreakdown.find((b) => b.rate === 0.22)!;
    expect(row22.conversionToFillFromZero).toBeGreaterThan(0);

    const filled22 = analyzeRothConversion(profile, income, row22.conversionToFillFromZero);
    expect(filled22.withConversionTax.ordinaryTaxableIncome).toBeLessThanOrEqual(211400);
    expect(filled22.withConversionTax.ordinaryTaxableIncome).toBeGreaterThanOrEqual(211395);
    expect(filled22.withConversionTax.marginalOrdinaryRate).toBe(0.22);
  });
});

describe('RothConversionView UI Controls & Display', () => {
  it('renders before/after tax, incremental tax cost, effective rate, per-bracket room table, and slider', () => {
    const handleChange = vi.fn();
    render(
      <RothConversionView
        profile={makeProfile({ taxYear: 2026, filingStatus: 'mfj', taxpayerAge: 70, spouseAge: 68 })}
        income={makeIncome({
          pensionIncome: 30000,
          socialSecurityBenefits: 48000,
          ordinaryDividends: 10000,
          qualifiedDividends: 8000,
          longTermCapitalGains: 10000,
        })}
        proposedConversion={50000}
        onProposedConversionChange={handleChange}
      />,
    );

    expect(screen.getByText(/Federal Tax Before Conversion/i)).toBeTruthy();
    expect(screen.getByText(/Federal Tax After Conversion/i)).toBeTruthy();
    expect(screen.getByText(/Incremental Federal Tax Cost/i)).toBeTruthy();
    expect(screen.getByText(/Effective Marginal Conv\. Rate/i)).toBeTruthy();
    expect(screen.getByText(/Remaining Room in Each Ordinary Tax Bracket/i)).toBeTruthy();
    expect(screen.getByText(/Conversion Amount vs\. Additional Federal Tax/i)).toBeTruthy();

    // Test interactive slider change
    const slider = screen.getByLabelText(/Proposed Roth conversion amount slider/i);
    fireEvent.change(slider, { target: { value: '75000' } });
    expect(handleChange).toHaveBeenCalledWith(75000);
  });
});
