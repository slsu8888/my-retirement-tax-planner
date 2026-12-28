import type { IrmaaYearParameters, SupportedIrmaaYear } from '../../engine/types';
import { IRMAA_2025 } from './2025';
import { IRMAA_2026 } from './2026';
import { IRMAA_2027 } from './2027';

export const OFFICIAL_IRMAA_YEARS: Record<SupportedIrmaaYear, IrmaaYearParameters> = {
  2025: IRMAA_2025,
  2026: IRMAA_2026,
  2027: IRMAA_2027,
};

export const SUPPORTED_IRMAA_YEARS: SupportedIrmaaYear[] = [2025, 2026, 2027];

export const LATEST_OFFICIAL_IRMAA_YEAR: SupportedIrmaaYear = 2027;

export const SSA_IRMAA_SOURCE = {
  title: 'SSA Medicare Premiums: Rules for Higher-Income Beneficiaries & Form SSA-44',
  citation: '42 U.S.C. § 1395r(i); SSA Benefits Planner & Form SSA-44',
  url: 'https://www.ssa.gov/benefits/medicare/medicare-premiums.html',
  effectiveDate: '2007-01-01',
  publishedDate: '2026-11-17',
  notes: 'SSA uses the most recent federal tax return provided by the IRS—generally 2 years prior—to determine Medicare Part B & D IRMAA. Life-changing events may be appealed via Form SSA-44.',
};

export function getOfficialIrmaaForPremiumYear(premiumYear: number): IrmaaYearParameters | null {
  if (premiumYear === 2025 || premiumYear === 2026 || premiumYear === 2027) {
    return OFFICIAL_IRMAA_YEARS[premiumYear];
  }
  return null;
}
