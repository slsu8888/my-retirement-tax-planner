import {
  lookupJointLifeDivisor,
  lookupUniformLifetimeDivisor,
  RMD_OFFICIAL_SOURCE,
} from '../data/rmd/tables';
import type { RmdResult } from './types';
import { sanitizeNonNegative } from './validation';

function roundCents(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Determines the applicable RMD starting age under SECURE 1.0 and SECURE 2.0 (26 U.S.C. § 401(a)(9)(C)(v)).
 */
export function getRmdStartAge(birthYear: number): {
  startAge: number;
  note: string;
} {
  if (birthYear <= 1949) {
    return {
      startAge: 70.5,
      note: 'Born 1949 or earlier: RMDs began at age 70½ under pre-SECURE rules.',
    };
  }
  if (birthYear === 1950) {
    return {
      startAge: 72,
      note: 'Born 1950: RMDs began at age 72 under the original SECURE Act (2019).',
    };
  }
  if (birthYear >= 1951 && birthYear <= 1958) {
    return {
      startAge: 73,
      note: 'Born 1951–1958: RMDs begin at age 73 under the SECURE 2.0 Act.',
    };
  }
  if (birthYear === 1959) {
    return {
      startAge: 73,
      note: 'Born 1959: IRS proposed regulations and SECURE 2.0 technical corrections clarify RMD starting age as 73.',
    };
  }
  return {
    startAge: 75,
    note: 'Born 1960 or later: RMDs begin at age 75 under the SECURE 2.0 Act (first RMD year 2035+).',
  };
}

/**
 * Calculates Traditional IRA Required Minimum Distribution (RMD) per IRS Publication 590-B.
 */
export function calculateRmd(params: {
  taxYear: number;
  ownerAge: number;
  priorYearEndBalance: number;
  spouseIsSoleBeneficiary: boolean;
  spouseAge?: number;
  isMarried?: boolean;
}): RmdResult {
  const { taxYear, ownerAge, spouseIsSoleBeneficiary, spouseAge, isMarried = false } = params;
  const balance = sanitizeNonNegative(params.priorYearEndBalance);
  const birthYear = taxYear - Math.floor(ownerAge);
  const { startAge, note } = getRmdStartAge(birthYear);

  const isRmdRequired = ownerAge >= startAge;
  const ageDifferenceYears =
    isMarried && typeof spouseAge === 'number' ? Math.floor(ownerAge) - Math.floor(spouseAge) : null;
  const qualifiesForJointTable =
    isMarried &&
    spouseIsSoleBeneficiary &&
    ageDifferenceYears !== null &&
    ageDifferenceYears > 10;

  if (!isRmdRequired) {
    return {
      taxYear,
      ownerAge,
      birthYear,
      rmdStartAge: startAge,
      isRmdRequired: false,
      priorYearEndBalance: balance,
      tableUsed: 'Not Yet Required',
      isSpouseExceptionActive: qualifiesForJointTable,
      ageDifferenceYears,
      distributionPeriod: null,
      rmdPercentage: 0,
      rmdAmount: 0,
      startAgeNote: note,
      source: RMD_OFFICIAL_SOURCE,
    };
  }

  if (qualifiesForJointTable && typeof spouseAge === 'number') {
    const jointDivisor = lookupJointLifeDivisor(ownerAge, spouseAge);
    if (jointDivisor !== null) {
      const rmdAmount = balance > 0 ? roundCents(balance / jointDivisor) : 0;
      return {
        taxYear,
        ownerAge,
        birthYear,
        rmdStartAge: startAge,
        isRmdRequired: true,
        priorYearEndBalance: balance,
        tableUsed: 'Table II (Joint Life & Last Survivor)',
        isSpouseExceptionActive: true,
        ageDifferenceYears,
        distributionPeriod: jointDivisor,
        rmdPercentage: 1 / jointDivisor,
        rmdAmount,
        startAgeNote: note,
        source: RMD_OFFICIAL_SOURCE,
      };
    }

    // Do not invent or interpolate an IRS Table II divisor outside the embedded official grid
    return {
      taxYear,
      ownerAge,
      birthYear,
      rmdStartAge: startAge,
      isRmdRequired: true,
      priorYearEndBalance: balance,
      tableUsed: 'Table II Unsupported Age Pair',
      isSpouseExceptionActive: true,
      ageDifferenceYears,
      distributionPeriod: null,
      rmdPercentage: 0,
      rmdAmount: 0,
      startAgeNote: note,
      source: RMD_OFFICIAL_SOURCE,
      unsupportedReason: `Spouse age (${spouseAge}) and owner age (${ownerAge}) fall outside the embedded IRS Table II matrix (owner ages 70–99, spouse ages 40–88). Consult IRS Publication 590-B Appendix B Table II directly for this exact age pair.`,
    };
  }

  const uniformDivisor = lookupUniformLifetimeDivisor(ownerAge);
  const rmdAmount =
    uniformDivisor && balance > 0 ? roundCents(balance / uniformDivisor) : 0;

  return {
    taxYear,
    ownerAge,
    birthYear,
    rmdStartAge: startAge,
    isRmdRequired: true,
    priorYearEndBalance: balance,
    tableUsed: 'Table III (Uniform Lifetime)',
    isSpouseExceptionActive: false,
    ageDifferenceYears,
    distributionPeriod: uniformDivisor,
    rmdPercentage: uniformDivisor ? 1 / uniformDivisor : 0,
    rmdAmount,
    startAgeNote: note,
    source: RMD_OFFICIAL_SOURCE,
  };
}
