import type { TaxYearParameters } from '../../engine/types';

export const TAX_YEAR_2024: TaxYearParameters = {
  year: 2024,
  status: 'official',
  sources: [
    {
      title: 'IRS Revenue Procedure 2023-34 (2024 Inflation Adjustments)',
      citation: 'Rev. Proc. 2023-34, 2023-48 I.R.B. 1287',
      url: 'https://www.irs.gov/irb/2023-48_IRB',
      effectiveDate: '2024-01-01',
      publishedDate: '2023-11-09',
      notes: 'Official tax year 2024 ordinary income brackets, standard deductions, age 65+ add-ons, and capital gains thresholds.',
    },
  ],
  standardDeduction: {
    single: 14600,
    mfj: 29200,
    mfs: 14600,
    hoh: 21900,
  },
  additionalStandardDeduction65OrBlind: {
    unmarried: 1950,
    married: 1550,
  },
  enhancedSeniorDeduction: null,
  ordinaryBrackets: {
    single: [
      { rate: 0.10, min: 0, max: 11600 },
      { rate: 0.12, min: 11600, max: 47150 },
      { rate: 0.22, min: 47150, max: 100525 },
      { rate: 0.24, min: 100525, max: 191950 },
      { rate: 0.32, min: 191950, max: 243725 },
      { rate: 0.35, min: 243725, max: 609350 },
      { rate: 0.37, min: 609350, max: Infinity },
    ],
    mfj: [
      { rate: 0.10, min: 0, max: 23200 },
      { rate: 0.12, min: 23200, max: 94300 },
      { rate: 0.22, min: 94300, max: 201050 },
      { rate: 0.24, min: 201050, max: 383900 },
      { rate: 0.32, min: 383900, max: 487450 },
      { rate: 0.35, min: 487450, max: 731200 },
      { rate: 0.37, min: 731200, max: Infinity },
    ],
    mfs: [
      { rate: 0.10, min: 0, max: 11600 },
      { rate: 0.12, min: 11600, max: 47150 },
      { rate: 0.22, min: 47150, max: 100525 },
      { rate: 0.24, min: 100525, max: 191950 },
      { rate: 0.32, min: 191950, max: 243725 },
      { rate: 0.35, min: 243725, max: 365600 },
      { rate: 0.37, min: 365600, max: Infinity },
    ],
    hoh: [
      { rate: 0.10, min: 0, max: 16550 },
      { rate: 0.12, min: 16550, max: 63100 },
      { rate: 0.22, min: 63100, max: 100500 },
      { rate: 0.24, min: 100500, max: 191950 },
      { rate: 0.32, min: 191950, max: 243700 },
      { rate: 0.35, min: 243700, max: 609350 },
      { rate: 0.37, min: 609350, max: Infinity },
    ],
  },
  capitalGainsBrackets: {
    single: { zeroPercentMax: 47025, fifteenPercentMax: 518900 },
    mfj: { zeroPercentMax: 94050, fifteenPercentMax: 583750 },
    mfs: { zeroPercentMax: 47025, fifteenPercentMax: 291850 },
    hoh: { zeroPercentMax: 63000, fifteenPercentMax: 551350 },
  },
  niitThreshold: {
    single: 200000,
    mfj: 250000,
    mfs: 125000,
    hoh: 200000,
  },
  niitRate: 0.038,
};
