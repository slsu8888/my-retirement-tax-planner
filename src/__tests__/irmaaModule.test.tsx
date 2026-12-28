import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { calculateFederalTax } from '../engine/federalTax';
import { calculateIrmaa, calculateIrmaaForProfile } from '../engine/irmaa';
import { analyzeRothConversion } from '../engine/rothConversion';
import { IrmaaView } from '../components/calculators/IrmaaView';
import type { IncomeInputs, PersonalProfile } from '../engine/types';

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', MockResizeObserver);

function makeProfile(overrides: Partial<PersonalProfile> = {}): PersonalProfile {
  return {
    taxYear: 2025,
    filingStatus: 'mfj',
    mfsLivedWithSpouse: false,
    taxpayerAge: 70,
    spouseAge: 68,
    stateOfResidence: 'FL',
    traditionalIraBalance: 800000,
    rothIraBalance: 150000,
    taxableBalance: 250000,
    itemizedDeductions: 0,
    useItemizedDeductions: false,
    spouseIsSoleBeneficiary: true,
    priorYearEndIraBalance: 800000,
    bothSpousesOnMedicare: true,
    taxpayerMedicareStatus: 'part_b_and_d',
    spouseMedicareStatus: 'part_b_and_d',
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

describe('Medicare IRMAA Engine — Official CMS/SSA Tables & Filing Statuses', () => {
  it('maps 2-year lookback tax years to official 2025, 2026, and 2027 CMS premium years and flags 2028+ unannounced', () => {
    const py2025 = calculateIrmaa({
      taxYear: 2023,
      filingStatus: 'single',
      mfsLivedWithSpouse: false,
      irmaaMagi: 100000,
      taxpayerMedicareStatus: 'part_b_and_d',
    });
    expect(py2025.applicablePremiumYear).toBe(2025);
    expect(py2025.status).toBe('official');
    expect(py2025.partBStandardMonthlyPerPerson).toBe(185.0);

    const py2026 = calculateIrmaa({
      taxYear: 2024,
      filingStatus: 'single',
      mfsLivedWithSpouse: false,
      irmaaMagi: 109000,
      taxpayerMedicareStatus: 'part_b_and_d',
    });
    expect(py2026.applicablePremiumYear).toBe(2026);
    expect(py2026.status).toBe('official');
    expect(py2026.tierIndex).toBe(0);
    expect(py2026.partBStandardMonthlyPerPerson).toBe(202.9);

    const py2027 = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfj',
      mfsLivedWithSpouse: false,
      irmaaMagi: 224000,
      taxpayerMedicareStatus: 'part_b_and_d',
      spouseMedicareStatus: 'part_b_and_d',
    });
    expect(py2027.applicablePremiumYear).toBe(2027);
    expect(py2027.status).toBe('official');
    expect(py2027.tierIndex).toBe(0);
    expect(py2027.partBStandardMonthlyPerPerson).toBe(209.4);

    // 2026 tax year -> 2028 premium year (not yet released by CMS)
    const py2028 = calculateIrmaa({
      taxYear: 2026,
      filingStatus: 'mfj',
      mfsLivedWithSpouse: false,
      irmaaMagi: 230000,
      taxpayerMedicareStatus: 'part_b_and_d',
      spouseMedicareStatus: 'part_b_and_d',
    });
    expect(py2028.applicablePremiumYear).toBe(2028);
    expect(py2028.status).toBe('unannounced');
    expect(py2028.referenceYearUsed).toBe(2027);
  });

  it('applies exact CMS boundary rules for MFJ, Single, and MFS (lived together vs lived apart) in Official 2027', () => {
    // MFJ: $224,000 is Standard (Tier 0); $224,001 is Tier 1 ($83.70 Part B + $15.40 Part D)
    const mfjAtCliff = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfj',
      mfsLivedWithSpouse: false,
      irmaaMagi: 224000,
      taxpayerMedicareStatus: 'part_b_and_d',
      spouseMedicareStatus: 'part_b_and_d',
    });
    expect(mfjAtCliff.tierIndex).toBe(0);
    expect(mfjAtCliff.totalIrmaaAnnualHousehold).toBe(0);
    expect(mfjAtCliff.totalPartBAnnualHousehold).toBeCloseTo(209.4 * 2 * 12, 2);

    const mfjOverCliff = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfj',
      mfsLivedWithSpouse: false,
      irmaaMagi: 224001,
      taxpayerMedicareStatus: 'part_b_and_d',
      spouseMedicareStatus: 'part_b_and_d',
    });
    expect(mfjOverCliff.tierIndex).toBe(1);
    expect(mfjOverCliff.partBTotalMonthlyPerPerson).toBeCloseTo(293.1, 2);
    expect(mfjOverCliff.partDIrmaaMonthlyPerPerson).toBeCloseTo(15.4, 2);
    expect(mfjOverCliff.totalIrmaaAnnualHousehold).toBeCloseTo((83.7 + 15.4) * 2 * 12, 2);
    expect(mfjOverCliff.totalMedicareBaseAndIrmaaAnnualHousehold).toBeCloseTo(
      (293.1 + 15.4) * 2 * 12,
      2,
    );

    // Single strict `<` vs `>=` at $500,000 top tier
    const singleJustUnderTop = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'single',
      mfsLivedWithSpouse: false,
      irmaaMagi: 499999,
      taxpayerMedicareStatus: 'part_b_and_d',
    });
    expect(singleJustUnderTop.tierIndex).toBe(4);
    expect(singleJustUnderTop.partBIrmaaMonthlyPerPerson).toBe(460.6);

    const singleAtTop = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'single',
      mfsLivedWithSpouse: false,
      irmaaMagi: 500000,
      taxpayerMedicareStatus: 'part_b_and_d',
    });
    expect(singleAtTop.tierIndex).toBe(5);
    expect(singleAtTop.partBIrmaaMonthlyPerPerson).toBe(502.4);
    expect(singleAtTop.partDIrmaaMonthlyPerPerson).toBe(96.4);

    // MFS lived with spouse: compressed 3-tier schedule ($112,001 jumps directly to $460.60 Part B / $88.30 Part D)
    const mfsTogether = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfs',
      mfsLivedWithSpouse: true,
      irmaaMagi: 112001,
      taxpayerMedicareStatus: 'part_b_and_d',
    });
    expect(mfsTogether.tierIndex).toBe(1);
    expect(mfsTogether.tiersForDisplay).toHaveLength(3);
    expect(mfsTogether.partBIrmaaMonthlyPerPerson).toBe(460.6);
    expect(mfsTogether.partDIrmaaMonthlyPerPerson).toBe(88.3);
    expect(mfsTogether.spouseBreakdown).toBeNull();

    // MFS lived with spouse top boundary: $388,000 -> Top tier
    const mfsTogetherTop = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfs',
      mfsLivedWithSpouse: true,
      irmaaMagi: 388000,
      taxpayerMedicareStatus: 'part_b_and_d',
    });
    expect(mfsTogetherTop.tierIndex).toBe(2);
    expect(mfsTogetherTop.partBIrmaaMonthlyPerPerson).toBe(502.4);

    // MFS lived apart all year: uses regular 6-tier individual thresholds
    const mfsApart = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfs',
      mfsLivedWithSpouse: false,
      irmaaMagi: 112001,
      taxpayerMedicareStatus: 'part_b_and_d',
    });
    expect(mfsApart.tierIndex).toBe(1);
    expect(mfsApart.tiersForDisplay).toHaveLength(6);
    expect(mfsApart.partBIrmaaMonthlyPerPerson).toBe(83.7);
  });

  it('includes tax-exempt municipal bond interest in IRMAA MAGI (AGI + tax-exempt interest)', () => {
    const profile = makeProfile({
      taxYear: 2025,
      filingStatus: 'mfj',
      taxpayerMedicareStatus: 'part_b_and_d',
      spouseMedicareStatus: 'part_b_and_d',
    });
    const income = makeIncome({
      pensionIncome: 210000,
      taxExemptInterest: 20000, // Pushes IRMAA MAGI to $230,000 > $224,000 MFJ cliff
    });
    const tax = calculateFederalTax(profile, income);
    expect(tax.agi).toBe(210000);
    expect(tax.magiDefinitions.irmaaMagi).toBe(230000);

    const irmaa = calculateIrmaaForProfile(profile, tax.magiDefinitions.irmaaMagi);
    expect(irmaa.irmaaMagi).toBe(230000);
    expect(irmaa.tierIndex).toBe(1);
    expect(irmaa.totalIrmaaAnnualHousehold).toBeCloseTo((83.7 + 15.4) * 2 * 12, 2);
  });
});

describe('Medicare IRMAA Engine — Per-Person Enrollment Statuses (Never Charge Unenrolled)', () => {
  it('charges $0.00 total premiums and $0.00 IRMAA when neither taxpayer nor spouse is enrolled', () => {
    const res = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfj',
      mfsLivedWithSpouse: false,
      irmaaMagi: 320000, // Tier 2 MAGI
      taxpayerMedicareStatus: 'none',
      spouseMedicareStatus: 'none',
    });

    expect(res.tierIndex).toBe(2);
    expect(res.partBEnrolledCount).toBe(0);
    expect(res.partDEnrolledCount).toBe(0);
    expect(res.taxpayerBreakdown.totalPartBAndPartDIrmaaAnnual).toBe(0);
    expect(res.spouseBreakdown?.totalPartBAndPartDIrmaaAnnual).toBe(0);
    expect(res.totalPartBAnnualHousehold).toBe(0);
    expect(res.totalPartDIrmaaAnnualHousehold).toBe(0);
    expect(res.totalIrmaaAnnualHousehold).toBe(0);
    expect(res.totalMedicareBaseAndIrmaaAnnualHousehold).toBe(0);
  });

  it('charges only the enrolled taxpayer when spouse is not enrolled (e.g., younger spouse age 62)', () => {
    const res = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfj',
      mfsLivedWithSpouse: false,
      irmaaMagi: 250000, // Official 2027 Tier 1: Part B $209.40 + $83.70 = $293.10; Part D $15.40
      taxpayerMedicareStatus: 'part_b_and_d',
      spouseMedicareStatus: 'none',
    });

    expect(res.partBEnrolledCount).toBe(1);
    expect(res.partDEnrolledCount).toBe(1);
    expect(res.taxpayerBreakdown.partBTotalMonthly).toBeCloseTo(293.1, 2);
    expect(res.taxpayerBreakdown.partDIrmaaMonthly).toBeCloseTo(15.4, 2);
    expect(res.taxpayerBreakdown.totalPartBAndPartDIrmaaAnnual).toBeCloseTo((293.1 + 15.4) * 12, 2);

    // Unenrolled spouse MUST be strictly $0.00 everywhere
    expect(res.spouseBreakdown?.enrolledInPartB).toBe(false);
    expect(res.spouseBreakdown?.enrolledInPartD).toBe(false);
    expect(res.spouseBreakdown?.partBStandardMonthly).toBe(0);
    expect(res.spouseBreakdown?.partBIrmaaMonthly).toBe(0);
    expect(res.spouseBreakdown?.partBTotalMonthly).toBe(0);
    expect(res.spouseBreakdown?.partDIrmaaMonthly).toBe(0);
    expect(res.spouseBreakdown?.totalIrmaaAnnual).toBe(0);
    expect(res.spouseBreakdown?.totalPartBAndPartDIrmaaAnnual).toBe(0);

    // Household equals taxpayer only
    expect(res.totalPartBAnnualHousehold).toBeCloseTo(293.1 * 12, 2);
    expect(res.totalPartDIrmaaAnnualHousehold).toBeCloseTo(15.4 * 12, 2);
    expect(res.totalIrmaaAnnualHousehold).toBeCloseTo((83.7 + 15.4) * 12, 2);
    expect(res.totalMedicareBaseAndIrmaaAnnualHousehold).toBeCloseTo((293.1 + 15.4) * 12, 2);
  });

  it('charges only the enrolled spouse when taxpayer is not enrolled (e.g., still working with employer coverage)', () => {
    const res = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfj',
      mfsLivedWithSpouse: false,
      irmaaMagi: 250000, // Official 2027 Tier 1
      taxpayerMedicareStatus: 'none',
      spouseMedicareStatus: 'part_b_and_d',
    });

    expect(res.partBEnrolledCount).toBe(1);
    expect(res.partDEnrolledCount).toBe(1);
    expect(res.taxpayerBreakdown.totalPartBAndPartDIrmaaAnnual).toBe(0);
    expect(res.taxpayerBreakdown.partBStandardMonthly).toBe(0);
    expect(res.spouseBreakdown?.totalPartBAndPartDIrmaaAnnual).toBeCloseTo((293.1 + 15.4) * 12, 2);
    expect(res.totalIrmaaAnnualHousehold).toBeCloseTo((83.7 + 15.4) * 12, 2);
  });

  it('supports mixed enrollment: Taxpayer Part B & D + Spouse Part B Only (no Part D IRMAA for spouse)', () => {
    const res = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfj',
      mfsLivedWithSpouse: false,
      irmaaMagi: 250000, // Official 2027 Tier 1: Part B total $293.10, Part B IRMAA $83.70, Part D IRMAA $15.40
      taxpayerMedicareStatus: 'part_b_and_d',
      spouseMedicareStatus: 'part_b_only',
    });

    expect(res.partBEnrolledCount).toBe(2);
    expect(res.partDEnrolledCount).toBe(1);
    expect(res.taxpayerBreakdown.partDIrmaaMonthly).toBeCloseTo(15.4, 2);
    expect(res.spouseBreakdown?.partBTotalMonthly).toBeCloseTo(293.1, 2);
    expect(res.spouseBreakdown?.partDIrmaaMonthly).toBe(0);

    expect(res.totalPartBAnnualHousehold).toBeCloseTo(293.1 * 2 * 12, 2);
    expect(res.totalPartDIrmaaAnnualHousehold).toBeCloseTo(15.4 * 12, 2);
    expect(res.totalIrmaaAnnualHousehold).toBeCloseTo((83.7 * 2 + 15.4) * 12, 2);
  });

  it('charges $0 Part D IRMAA for Single Part B Only and $0 total for Single Not Enrolled', () => {
    const partBOnly = calculateIrmaa({
      taxYear: 2024, // Official 2026 CMS: Tier 1 > $109,000 ($202.90 + $81.20 = $284.10; Part D $14.50)
      filingStatus: 'single',
      mfsLivedWithSpouse: false,
      irmaaMagi: 120000,
      taxpayerMedicareStatus: 'part_b_only',
    });
    expect(partBOnly.spouseBreakdown).toBeNull();
    expect(partBOnly.totalPartBAnnualHousehold).toBeCloseTo(284.1 * 12, 2);
    expect(partBOnly.totalPartDIrmaaAnnualHousehold).toBe(0);
    expect(partBOnly.totalIrmaaAnnualHousehold).toBeCloseTo(81.2 * 12, 2);

    const notEnrolled = calculateIrmaa({
      taxYear: 2024,
      filingStatus: 'single',
      mfsLivedWithSpouse: false,
      irmaaMagi: 120000,
      taxpayerMedicareStatus: 'none',
    });
    expect(notEnrolled.totalMedicareBaseAndIrmaaAnnualHousehold).toBe(0);
    expect(notEnrolled.totalIrmaaAnnualHousehold).toBe(0);
  });
});

describe('Medicare IRMAA UI — Threshold Warnings, Lookback Year & Interactive Enrollment', () => {
  it('renders Roth conversion IRMAA cliff warning when proposed conversion crosses CMS threshold and updates premiums to $0 when unenrolled', () => {
    function Harness() {
      const [profile, setProfile] = useState<PersonalProfile>(
        makeProfile({
          taxYear: 2025, // Official 2027 CMS: MFJ Tier 1 cliff at $224,000
          filingStatus: 'mfj',
          taxpayerAge: 70,
          spouseAge: 62,
          taxpayerMedicareStatus: 'part_b_and_d',
          spouseMedicareStatus: 'none', // Spouse not enrolled
        }),
      );
      const [proposedConversion, setProposedConversion] = useState(50000);
      const income = makeIncome({ pensionIncome: 200000 });
      const tax = calculateFederalTax(profile, income);
      const irmaa = calculateIrmaaForProfile(profile, tax.magiDefinitions.irmaaMagi);
      const rothAnalysis = analyzeRothConversion(profile, income, proposedConversion);

      return (
        <IrmaaView
          profile={profile}
          irmaa={irmaa}
          proposedConversion={proposedConversion}
          rothAnalysis={rothAnalysis}
          onProfileChange={setProfile}
          onProposedConversionChange={setProposedConversion}
        />
      );
    }

    render(<Harness />);

    // Displays Applicable Income Tax Year (2025) and Medicare Premium Year (2027)
    expect(screen.getByText(/Lookback Tax Year: 2025 → Premium Year: 2027/i)).toBeTruthy();

    // Proposed $50,000 conversion pushes MAGI $200,000 -> $250,000, crossing $224,000 cliff
    const warning = screen.getByRole('alert');
    expect(warning.textContent).toContain('Roth Conversion IRMAA Threshold Warning');
    expect(warning.textContent).toContain('$224,000');
    expect(warning.textContent).toContain('$250,000');
    // Only 1 enrolled beneficiary (taxpayer) -> +$1,189.20/yr ((83.70 + 15.40) * 12)
    expect(warning.textContent).toContain('+$1,189.20/year');

    // Per-person breakdown table charges taxpayer ($2,512.80/yr base) and $0.00 for unenrolled spouse
    const personTable = document.getElementById('irmaa-person-breakdown-table')!;
    const rows = within(personTable).getAllByRole('row');
    const spouseRow = rows.find((r) => r.textContent?.includes('Spouse'))!;
    expect(spouseRow.textContent).toContain('Not Enrolled');
    expect(spouseRow.textContent).toContain('$0.00');

    // Switch Taxpayer to Not Enrolled -> Household annual total drops to $0.00
    const taxpayerSelect = document.getElementById(
      'irmaa-taxpayer-enrollment',
    ) as HTMLSelectElement;
    fireEvent.change(taxpayerSelect, { target: { value: 'none' } });

    expect(screen.getByText(/No Enrolled Beneficiaries \(\$0 Billed\)/i)).toBeTruthy();
    const updatedWarning = screen.getByRole('alert');
    expect(updatedWarning.textContent).toContain('$0.00/year');

    // Lower proposed conversion to $20,000 ($220,000 <= $224,000) -> warning clears and safe banner shows
    const convInput = document.getElementById('irmaa-proposed-roth') as HTMLInputElement;
    fireEvent.change(convInput, { target: { value: '20000' } });

    expect(screen.queryByRole('alert')).toBeNull();
    const safeBanner = document.getElementById('irmaa-roth-cliff-safe');
    expect(safeBanner?.textContent).toContain('Stays Within Standard (No IRMAA)');
  });

  it('safely handles NaN and negative MAGI values without assigning top IRMAA tier', () => {
    const nanRes = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'single',
      mfsLivedWithSpouse: false,
      irmaaMagi: Number.NaN,
      taxpayerMedicareStatus: 'part_b_and_d',
    });
    expect(nanRes.irmaaMagi).toBe(0);
    expect(nanRes.tierIndex).toBe(0);
    expect(nanRes.totalIrmaaAnnualHousehold).toBe(0);

    const negRes = calculateIrmaa({
      taxYear: 2025,
      filingStatus: 'mfj',
      mfsLivedWithSpouse: false,
      irmaaMagi: -50000,
      taxpayerMedicareStatus: 'part_b_and_d',
      spouseMedicareStatus: 'part_b_and_d',
    });
    expect(negRes.irmaaMagi).toBe(0);
    expect(negRes.tierIndex).toBe(0);
  });

  it('handles multi-tier Roth jumps, exact top-tier >= $750,000 landing, and income.rothConversions with $0 proposed conversion', () => {
    // 1. Multi-tier jump: $200k -> $300k (Standard Tier 0 -> Tier 2 in Official 2027 MFJ)
    const profile = makeProfile({ taxYear: 2025, filingStatus: 'mfj' });
    const income = makeIncome({ pensionIncome: 200000 });
    const baseTax = calculateFederalTax(profile, income);
    const baseIrmaa = calculateIrmaaForProfile(profile, baseTax.magiDefinitions.irmaaMagi);
    const multiJumpAnalysis = analyzeRothConversion(profile, income, 100000);

    const { rerender } = render(
      <IrmaaView
        profile={profile}
        irmaa={baseIrmaa}
        proposedConversion={100000}
        rothAnalysis={multiJumpAnalysis}
      />,
    );
    const multiWarning = screen.getByRole('alert');
    expect(multiWarning.textContent).toContain('jumping 2 IRMAA tiers');
    expect(multiWarning.textContent).toContain('IRMAA Tier 2');

    // 2. Exact top-tier >= $750,000 landing: $700k (Tier 4) + $50k conversion = $750,000 (Tier 5)
    const highIncome = makeIncome({ pensionIncome: 700000 });
    const highTax = calculateFederalTax(profile, highIncome);
    const highIrmaa = calculateIrmaaForProfile(profile, highTax.magiDefinitions.irmaaMagi);
    const topLandingAnalysis = analyzeRothConversion(profile, highIncome, 50000);

    rerender(
      <IrmaaView
        profile={profile}
        irmaa={highIrmaa}
        proposedConversion={50000}
        rothAnalysis={topLandingAnalysis}
      />,
    );
    const topWarning = screen.getByRole('alert');
    expect(topWarning.textContent).toContain('reaching the $750,000 CMS top-tier threshold');
    expect(topWarning.textContent).not.toContain('by $0');
    expect(screen.getByText(/moves you into the top IRMAA tier/i)).toBeTruthy();

    // 3. When income.rothConversions > 0 and proposedConversion === 0, chart legend matches entered irmaa.irmaaMagi
    const enteredConvIncome = makeIncome({ pensionIncome: 200000, rothConversions: 50000 });
    const enteredTax = calculateFederalTax(profile, enteredConvIncome);
    const enteredIrmaa = calculateIrmaaForProfile(profile, enteredTax.magiDefinitions.irmaaMagi);
    const zeroProposedAnalysis = analyzeRothConversion(profile, enteredConvIncome, 0);

    rerender(
      <IrmaaView
        profile={profile}
        irmaa={enteredIrmaa}
        proposedConversion={0}
        rothAnalysis={zeroProposedAnalysis}
      />,
    );
    expect(screen.getByText(/Current MAGI \(\$250,000\)/i)).toBeTruthy();
  });
});
