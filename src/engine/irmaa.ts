import {
  getOfficialIrmaaForPremiumYear,
  LATEST_OFFICIAL_IRMAA_YEAR,
  OFFICIAL_IRMAA_YEARS,
} from '../data/irmaa';
import type {
  FilingStatus,
  IrmaaResult,
  IrmaaYearParameters,
  ParameterStatus,
} from './types';

function roundCents(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Calculates Medicare Part B & Part D IRMAA using CMS & SSA official tables and the 2-year income lookback rule.
 *
 * Tax Year Y MAGI determines Medicare IRMAA for Premium Year Y + 2.
 * - Tax Year 2023 -> 2025 Official CMS Table
 * - Tax Year 2024 -> 2026 Official CMS Table
 * - Tax Year 2025 -> 2027 Official CMS Table
 * - Tax Year 2026+ -> 2028+ CMS Table NOT YET PUBLISHED (explicitly flagged 'unannounced' unless projected table passed)
 */
export function calculateIrmaa(params: {
  taxYear: number;
  filingStatus: FilingStatus;
  mfsLivedWithSpouse: boolean;
  irmaaMagi: number;
  bothSpousesOnMedicare: boolean;
  customTable?: IrmaaYearParameters;
  customStatus?: ParameterStatus;
  customStatusNote?: string;
}): IrmaaResult {
  const {
    taxYear,
    filingStatus,
    mfsLivedWithSpouse,
    bothSpousesOnMedicare,
  } = params;
  const irmaaMagi = Math.max(0, params.irmaaMagi);
  const applicablePremiumYear = taxYear + 2;

  let table: IrmaaYearParameters;
  let status: ParameterStatus;
  let statusNote: string;

  if (params.customTable) {
    table = params.customTable;
    status = params.customStatus ?? 'projected';
    statusNote =
      params.customStatusNote ??
      `Projected ${applicablePremiumYear} IRMAA brackets (indexed from latest official ${LATEST_OFFICIAL_IRMAA_YEAR} CMS schedule).`;
  } else {
    const official = getOfficialIrmaaForPremiumYear(applicablePremiumYear);
    if (official) {
      table = official;
      status = 'official';
      statusNote = `Official CMS ${applicablePremiumYear} Medicare Part B & D IRMAA schedule (2-year lookback from Tax Year ${taxYear} MAGI).`;
    } else {
      table = OFFICIAL_IRMAA_YEARS[LATEST_OFFICIAL_IRMAA_YEAR];
      status = 'unannounced';
      statusNote = `Official CMS ${applicablePremiumYear} IRMAA tables (for Tax Year ${taxYear} MAGI) have not yet been published. Reference values below use the latest official ${LATEST_OFFICIAL_IRMAA_YEAR} CMS schedule and are NOT official ${applicablePremiumYear} thresholds.`;
    }
  }

  const beneficiaryCount = filingStatus === 'mfj' && bothSpousesOnMedicare ? 2 : 1;
  const useMfsTable = filingStatus === 'mfs' && mfsLivedWithSpouse;

  if (useMfsTable) {
    const mfsTiers = table.mfsLivedWithSpouseTiers;
    // CMS MFS rules:
    // Tier 0: <= min1 (e.g. <= 112,000)
    // Tier 1: > min1 and < max1 (strictly less than 388,000/391,000/394,000)
    // Tier 2: >= max1
    let matchedIdx = 0;
    if (irmaaMagi <= mfsTiers[0].max) {
      matchedIdx = 0;
    } else if (irmaaMagi < mfsTiers[1].max) {
      matchedIdx = 1;
    } else {
      matchedIdx = 2;
    }

    const current = mfsTiers[matchedIdx];
    const next = mfsTiers[matchedIdx + 1] ?? null;
    const totalMonthlyIrmaa = roundCents(
      current.partBMonthlyAdjustment + current.partDMonthlyAdjustment,
    );
    const totalAnnualPerPerson = roundCents(totalMonthlyIrmaa * 12);
    const totalAnnualHousehold = roundCents(totalAnnualPerPerson * beneficiaryCount);
    const totalBaseAndIrmaaHousehold = roundCents(
      (current.partBTotalMonthlyPremium + current.partDMonthlyAdjustment) * 12 * beneficiaryCount,
    );

    // Distance to trigger next tier:
    // From Tier 0 (<= max), exceeding max triggers Tier 1 (distance = max - magi)
    // From Tier 1 (< max), reaching max triggers Tier 2 (distance = max - magi)
    const nextThresholdMagi = next ? current.max : null;
    const distanceToNextCliff =
      nextThresholdMagi !== null ? Math.max(0, roundCents(nextThresholdMagi - irmaaMagi)) : null;
    const nextTierAnnualIncrease = next
      ? roundCents(
          ((next.partBMonthlyAdjustment + next.partDMonthlyAdjustment) - totalMonthlyIrmaa) *
            12 *
            beneficiaryCount,
        )
      : null;

    return {
      taxYear,
      applicablePremiumYear,
      irmaaMagi,
      status,
      referenceYearUsed: table.premiumYear,
      statusNote,
      source: table.source,
      tierIndex: current.tierIndex,
      tierLabel: current.label,
      beneficiaryCount,
      partBStandardMonthlyPerPerson: table.partBStandardMonthlyPremium,
      partBIrmaaMonthlyPerPerson: current.partBMonthlyAdjustment,
      partBTotalMonthlyPerPerson: current.partBTotalMonthlyPremium,
      partDIrmaaMonthlyPerPerson: current.partDMonthlyAdjustment,
      totalIrmaaMonthlyPerPerson: totalMonthlyIrmaa,
      totalIrmaaAnnualPerPerson: totalAnnualPerPerson,
      totalIrmaaAnnualHousehold: totalAnnualHousehold,
      totalMedicareBaseAndIrmaaAnnualHousehold: totalBaseAndIrmaaHousehold,
      nextThresholdMagi,
      distanceToNextCliff,
      nextTierAnnualHouseholdIncrease: nextTierAnnualIncrease,
      tiersForDisplay: mfsTiers.map((t, idx) => ({
        tierIndex: t.tierIndex,
        label: t.label,
        min: t.min,
        max: t.max,
        partBIrmaaMonthly: t.partBMonthlyAdjustment,
        partDIrmaaMonthly: t.partDMonthlyAdjustment,
        annualIrmaaHousehold: roundCents(
          (t.partBMonthlyAdjustment + t.partDMonthlyAdjustment) * 12 * beneficiaryCount,
        ),
        isCurrent: idx === matchedIdx,
      })),
    };
  }

  // Standard Single / HOH / MFS (lived apart) OR Married Filing Jointly tiers
  const isJoint = filingStatus === 'mfj';
  const tiers = table.tiers;
  let matchedIdx = tiers.length - 1;

  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    const maxVal = isJoint ? t.mfjMax : t.singleMax;
    const isSecondToLast = i === tiers.length - 2;
    if (isSecondToLast) {
      // CMS top-tier cutoff is inclusive on the top tier (>= $500k / >= $750k),
      // so Tier 4 is strictly less than maxVal.
      if (irmaaMagi < maxVal) {
        matchedIdx = i;
        break;
      }
    } else if (irmaaMagi <= maxVal) {
      matchedIdx = i;
      break;
    }
  }

  const current = tiers[matchedIdx];
  const next = tiers[matchedIdx + 1] ?? null;
  const currentMax = isJoint ? current.mfjMax : current.singleMax;

  const totalMonthlyIrmaa = roundCents(
    current.partBMonthlyAdjustment + current.partDMonthlyAdjustment,
  );
  const totalAnnualPerPerson = roundCents(totalMonthlyIrmaa * 12);
  const totalAnnualHousehold = roundCents(totalAnnualPerPerson * beneficiaryCount);
  const totalBaseAndIrmaaHousehold = roundCents(
    (current.partBTotalMonthlyPremium + current.partDMonthlyAdjustment) * 12 * beneficiaryCount,
  );

  const nextThresholdMagi = next ? currentMax : null;
  const distanceToNextCliff =
    nextThresholdMagi !== null ? Math.max(0, roundCents(nextThresholdMagi - irmaaMagi)) : null;
  const nextTierAnnualIncrease = next
    ? roundCents(
        ((next.partBMonthlyAdjustment + next.partDMonthlyAdjustment) - totalMonthlyIrmaa) *
          12 *
          beneficiaryCount,
      )
    : null;

  return {
    taxYear,
    applicablePremiumYear,
    irmaaMagi,
    status,
    referenceYearUsed: table.premiumYear,
    statusNote,
    source: table.source,
    tierIndex: current.tierIndex,
    tierLabel: current.label,
    beneficiaryCount,
    partBStandardMonthlyPerPerson: table.partBStandardMonthlyPremium,
    partBIrmaaMonthlyPerPerson: current.partBMonthlyAdjustment,
    partBTotalMonthlyPerPerson: current.partBTotalMonthlyPremium,
    partDIrmaaMonthlyPerPerson: current.partDMonthlyAdjustment,
    totalIrmaaMonthlyPerPerson: totalMonthlyIrmaa,
    totalIrmaaAnnualPerPerson: totalAnnualPerPerson,
    totalIrmaaAnnualHousehold: totalAnnualHousehold,
    totalMedicareBaseAndIrmaaAnnualHousehold: totalBaseAndIrmaaHousehold,
    nextThresholdMagi,
    distanceToNextCliff,
    nextTierAnnualHouseholdIncrease: nextTierAnnualIncrease,
    tiersForDisplay: tiers.map((t, idx) => ({
      tierIndex: t.tierIndex,
      label: t.label,
      min: isJoint ? t.mfjMin : t.singleMin,
      max: isJoint ? t.mfjMax : t.singleMax,
      partBIrmaaMonthly: t.partBMonthlyAdjustment,
      partDIrmaaMonthly: t.partDMonthlyAdjustment,
      annualIrmaaHousehold: roundCents(
        (t.partBMonthlyAdjustment + t.partDMonthlyAdjustment) * 12 * beneficiaryCount,
      ),
      isCurrent: idx === matchedIdx,
    })),
  };
}
