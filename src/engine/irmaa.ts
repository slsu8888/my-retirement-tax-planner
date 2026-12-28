import {
  getOfficialIrmaaForPremiumYear,
  LATEST_OFFICIAL_IRMAA_YEAR,
  OFFICIAL_IRMAA_YEARS,
} from '../data/irmaa';
import type {
  FilingStatus,
  IrmaaResult,
  IrmaaYearParameters,
  MedicareEnrollmentStatus,
  ParameterStatus,
  PersonMedicareCost,
  PersonalProfile,
} from './types';

function roundCents(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Resolves taxpayer & spouse Medicare enrollment statuses cleanly,
 * preserving backward compatibility with profiles that only set `bothSpousesOnMedicare`.
 */
export function resolveMedicareEnrollmentStatuses(profile: {
  filingStatus: FilingStatus;
  bothSpousesOnMedicare?: boolean;
  taxpayerMedicareStatus?: MedicareEnrollmentStatus;
  spouseMedicareStatus?: MedicareEnrollmentStatus;
}): {
  taxpayerStatus: MedicareEnrollmentStatus;
  spouseStatus: MedicareEnrollmentStatus;
} {
  const taxpayerStatus: MedicareEnrollmentStatus =
    profile.taxpayerMedicareStatus ?? 'part_b_and_d';

  if (profile.filingStatus !== 'mfj') {
    return { taxpayerStatus, spouseStatus: 'none' };
  }

  const spouseStatus: MedicareEnrollmentStatus =
    profile.spouseMedicareStatus ?? (profile.bothSpousesOnMedicare ? 'part_b_and_d' : 'none');

  return { taxpayerStatus, spouseStatus };
}

function buildPersonCost(
  role: 'taxpayer' | 'spouse',
  enrollmentStatus: MedicareEnrollmentStatus,
  partBStandardMonthly: number,
  partBIrmaaMonthly: number,
  partDIrmaaMonthly: number,
): PersonMedicareCost {
  const enrolledInPartB = enrollmentStatus === 'part_b_only' || enrollmentStatus === 'part_b_and_d';
  const enrolledInPartD = enrollmentStatus === 'part_b_and_d';

  const stdB = enrolledInPartB ? partBStandardMonthly : 0;
  const irmaaB = enrolledInPartB ? partBIrmaaMonthly : 0;
  const totalB = roundCents(stdB + irmaaB);
  const irmaaD = enrolledInPartD ? partDIrmaaMonthly : 0;
  const totalIrmaaMonthly = roundCents(irmaaB + irmaaD);
  const totalIrmaaAnnual = roundCents(totalIrmaaMonthly * 12);
  const totalPartBAndPartDIrmaaAnnual = roundCents((totalB + irmaaD) * 12);

  return {
    role,
    enrollmentStatus,
    enrolledInPartB,
    enrolledInPartD,
    partBStandardMonthly: stdB,
    partBIrmaaMonthly: irmaaB,
    partBTotalMonthly: totalB,
    partDIrmaaMonthly: irmaaD,
    totalIrmaaMonthly,
    totalIrmaaAnnual,
    totalPartBAndPartDIrmaaAnnual,
  };
}

/**
 * Calculates Medicare Part B & Part D IRMAA using official CMS & SSA tables
 * and the 2-year income lookback rule, honoring distinct taxpayer and spouse
 * Medicare enrollment statuses (never charging premiums for an unenrolled person).
 */
export function calculateIrmaa(params: {
  taxYear: number;
  filingStatus: FilingStatus;
  mfsLivedWithSpouse: boolean;
  irmaaMagi: number;
  bothSpousesOnMedicare?: boolean;
  taxpayerMedicareStatus?: MedicareEnrollmentStatus;
  spouseMedicareStatus?: MedicareEnrollmentStatus;
  customTable?: IrmaaYearParameters;
  customStatus?: ParameterStatus;
  customStatusNote?: string;
}): IrmaaResult {
  const { taxYear, filingStatus, mfsLivedWithSpouse } = params;
  const irmaaMagi = Number.isFinite(params.irmaaMagi) ? Math.max(0, params.irmaaMagi) : 0;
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

  const { taxpayerStatus, spouseStatus } = resolveMedicareEnrollmentStatuses(params);
  const isJoint = filingStatus === 'mfj';
  const useMfsTable = filingStatus === 'mfs' && mfsLivedWithSpouse;

  const partBEnrolledCount =
    (taxpayerStatus !== 'none' ? 1 : 0) + (isJoint && spouseStatus !== 'none' ? 1 : 0);
  const partDEnrolledCount =
    (taxpayerStatus === 'part_b_and_d' ? 1 : 0) +
    (isJoint && spouseStatus === 'part_b_and_d' ? 1 : 0);
  const beneficiaryCount = partBEnrolledCount;

  // Build normalized tier list for the active filing status
  const normalizedTiers = useMfsTable
    ? table.mfsLivedWithSpouseTiers.map((t) => ({
        tierIndex: t.tierIndex,
        label: t.label,
        min: t.min,
        max: t.max,
        partBMonthlyAdjustment: t.partBMonthlyAdjustment,
        partBTotalMonthlyPremium: t.partBTotalMonthlyPremium,
        partDMonthlyAdjustment: t.partDMonthlyAdjustment,
      }))
    : table.tiers.map((t) => ({
        tierIndex: t.tierIndex,
        label: t.label,
        min: isJoint ? t.mfjMin : t.singleMin,
        max: isJoint ? t.mfjMax : t.singleMax,
        partBMonthlyAdjustment: t.partBMonthlyAdjustment,
        partBTotalMonthlyPremium: t.partBTotalMonthlyPremium,
        partDMonthlyAdjustment: t.partDMonthlyAdjustment,
      }));

  // Exact CMS boundary matching:
  // Tiers 0..(N-3): <= max
  // Tier (N-2) (second-highest): strictly < max (since top tier is >= $500k / $750k / $388k-$394k)
  // Tier (N-1) (top): >= min
  let matchedIdx = normalizedTiers.length - 1;
  for (let i = 0; i < normalizedTiers.length; i++) {
    const t = normalizedTiers[i];
    const isSecondToLast = i === normalizedTiers.length - 2;
    if (isSecondToLast) {
      if (irmaaMagi < t.max) {
        matchedIdx = i;
        break;
      }
    } else if (irmaaMagi <= t.max) {
      matchedIdx = i;
      break;
    }
  }

  const current = normalizedTiers[matchedIdx];
  const next = normalizedTiers[matchedIdx + 1] ?? null;

  const taxpayerBreakdown = buildPersonCost(
    'taxpayer',
    taxpayerStatus,
    table.partBStandardMonthlyPremium,
    current.partBMonthlyAdjustment,
    current.partDMonthlyAdjustment,
  );
  const spouseBreakdown = isJoint
    ? buildPersonCost(
        'spouse',
        spouseStatus,
        table.partBStandardMonthlyPremium,
        current.partBMonthlyAdjustment,
        current.partDMonthlyAdjustment,
      )
    : null;

  const totalPartBAnnualHousehold = roundCents(
    (taxpayerBreakdown.partBTotalMonthly + (spouseBreakdown?.partBTotalMonthly ?? 0)) * 12,
  );
  const totalPartDIrmaaAnnualHousehold = roundCents(
    (taxpayerBreakdown.partDIrmaaMonthly + (spouseBreakdown?.partDIrmaaMonthly ?? 0)) * 12,
  );
  const totalIrmaaAnnualHousehold = roundCents(
    taxpayerBreakdown.totalIrmaaAnnual + (spouseBreakdown?.totalIrmaaAnnual ?? 0),
  );
  const totalMedicareBaseAndIrmaaAnnualHousehold = roundCents(
    totalPartBAnnualHousehold + totalPartDIrmaaAnnualHousehold,
  );

  const totalMonthlyIrmaaPerPerson = roundCents(
    current.partBMonthlyAdjustment + current.partDMonthlyAdjustment,
  );
  const totalAnnualIrmaaPerPerson = roundCents(totalMonthlyIrmaaPerPerson * 12);

  const nextThresholdMagi = next ? current.max : null;
  const distanceToNextCliff =
    nextThresholdMagi !== null ? Math.max(0, roundCents(nextThresholdMagi - irmaaMagi)) : null;

  const computeTierHouseholdIrmaa = (partBAdj: number, partDAdj: number) =>
    roundCents((partBAdj * partBEnrolledCount + partDAdj * partDEnrolledCount) * 12);
  const computeTierHouseholdTotal = (partBTotal: number, partDAdj: number) =>
    roundCents((partBTotal * partBEnrolledCount + partDAdj * partDEnrolledCount) * 12);

  const nextTierAnnualHouseholdIncrease = next
    ? roundCents(
        computeTierHouseholdIrmaa(next.partBMonthlyAdjustment, next.partDMonthlyAdjustment) -
          totalIrmaaAnnualHousehold,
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
    partBEnrolledCount,
    partDEnrolledCount,
    taxpayerBreakdown,
    spouseBreakdown,
    partBStandardMonthlyPerPerson: table.partBStandardMonthlyPremium,
    partBIrmaaMonthlyPerPerson: current.partBMonthlyAdjustment,
    partBTotalMonthlyPerPerson: current.partBTotalMonthlyPremium,
    partDIrmaaMonthlyPerPerson: current.partDMonthlyAdjustment,
    totalIrmaaMonthlyPerPerson: totalMonthlyIrmaaPerPerson,
    totalIrmaaAnnualPerPerson: totalAnnualIrmaaPerPerson,
    totalPartBAnnualHousehold,
    totalPartDIrmaaAnnualHousehold,
    totalIrmaaAnnualHousehold,
    totalMedicareBaseAndIrmaaAnnualHousehold,
    nextThresholdMagi,
    distanceToNextCliff,
    nextTierAnnualHouseholdIncrease,
    tiersForDisplay: normalizedTiers.map((t, idx) => ({
      tierIndex: t.tierIndex,
      label: t.label,
      min: t.min,
      max: t.max,
      partBTotalMonthlyPerPerson: t.partBTotalMonthlyPremium,
      partBIrmaaMonthly: t.partBMonthlyAdjustment,
      partDIrmaaMonthly: t.partDMonthlyAdjustment,
      annualIrmaaHousehold: computeTierHouseholdIrmaa(
        t.partBMonthlyAdjustment,
        t.partDMonthlyAdjustment,
      ),
      annualTotalPremiumHousehold: computeTierHouseholdTotal(
        t.partBTotalMonthlyPremium,
        t.partDMonthlyAdjustment,
      ),
      isCurrent: idx === matchedIdx,
    })),
  };
}

export function calculateIrmaaForProfile(
  profile: PersonalProfile,
  irmaaMagi: number,
  options?: {
    customTable?: IrmaaYearParameters;
    customStatus?: ParameterStatus;
    customStatusNote?: string;
  },
): IrmaaResult {
  return calculateIrmaa({
    taxYear: profile.taxYear,
    filingStatus: profile.filingStatus,
    mfsLivedWithSpouse: profile.mfsLivedWithSpouse,
    irmaaMagi,
    bothSpousesOnMedicare: profile.bothSpousesOnMedicare,
    taxpayerMedicareStatus: profile.taxpayerMedicareStatus,
    spouseMedicareStatus: profile.spouseMedicareStatus,
    customTable: options?.customTable,
    customStatus: options?.customStatus,
    customStatusNote: options?.customStatusNote,
  });
}
