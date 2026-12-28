import type { SupportedTaxYear, TaxYearParameters } from '../../engine/types';
import { TAX_YEAR_2024 } from './2024';
import { TAX_YEAR_2025 } from './2025';
import { TAX_YEAR_2026 } from './2026';
import { TAX_YEAR_2027 } from './2027';

export const OFFICIAL_TAX_YEARS: Record<SupportedTaxYear, TaxYearParameters> = {
  2024: TAX_YEAR_2024,
  2025: TAX_YEAR_2025,
  2026: TAX_YEAR_2026,
  2027: TAX_YEAR_2027,
};

export const SUPPORTED_TAX_YEARS: SupportedTaxYear[] = [2024, 2025, 2026, 2027];

export const LATEST_OFFICIAL_TAX_YEAR: SupportedTaxYear = 2027;

export function getOfficialTaxYearParameters(year: SupportedTaxYear): TaxYearParameters {
  const params = OFFICIAL_TAX_YEARS[year];
  if (!params) {
    throw new Error(`Unsupported tax year ${year}. Official tables are available for 2024–2027.`);
  }
  return params;
}
