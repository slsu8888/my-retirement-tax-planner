import type { TaxYearParameters } from '../../engine/types';

export const TAX_YEAR_2025: TaxYearParameters = {
  year: 2025,
  status: 'official',
  sources: [
    {
      title: 'IRS Revenue Procedure 2024-40 (2025 Inflation Adjustments)',
      citation: 'Rev. Proc. 2024-40 (IR-2024-273)',
      url: 'https://www.irs.gov/pub/irs-drop/rp-24-40.pdf',
      effectiveDate: '2025-01-01',
      publishedDate: '2024-10-22',
      notes: 'Official 2025 ordinary tax brackets, additional age 65+ standard deduction, and capital gains thresholds.',
    },
    {
      title: 'Working Families Tax Cuts (P.L. 119-21 / OBBBA) & IRS Publication 6142',
      citation: 'P.L. 119-21 (enacted July 4, 2025); IRS Pub. 501 (2025) & Pub. 6142',
      url: 'https://www.irs.gov/newsroom/check-your-eligibility-for-the-new-enhanced-deduction-for-seniors',
      effectiveDate: '2025-01-01',
      publishedDate: '2025-07-14',
      notes: 'Retroactively raised 2025 basic standard deductions ($15,750 Single/MFS, $31,500 MFJ, $23,625 HOH) and added the temporary 2025–2028 $6,000 enhanced senior deduction (Schedule 1-A).',
    },
  ],
  standardDeduction: {
    single: 15750,
    mfj: 31500,
    mfs: 15750,
    hoh: 23625,
  },
  additionalStandardDeduction65OrBlind: {
    unmarried: 2000,
    married: 1600,
  },
  enhancedSeniorDeduction: {
    effectiveYears: '2025–2028',
    amountPerEligibleSenior: 6000,
    phaseoutRate: 0.06,
    magiThresholds: {
      single: 75000,
      mfj: 150000,
      mfs: null, // Must file jointly if married
      hoh: 75000,
    },
    source: {
      title: 'IRS Enhanced Deduction for Seniors (Schedule 1-A, Part V)',
      citation: 'IRS Publication 6142 / P.L. 119-21',
      url: 'https://www.irs.gov/pub/irs-pdf/p6142.pdf',
      effectiveDate: '2025-01-01',
      publishedDate: '2025-07-14',
    },
  },
  ordinaryBrackets: {
    single: [
      { rate: 0.10, min: 0, max: 11925 },
      { rate: 0.12, min: 11925, max: 48475 },
      { rate: 0.22, min: 48475, max: 103350 },
      { rate: 0.24, min: 103350, max: 197300 },
      { rate: 0.32, min: 197300, max: 250525 },
      { rate: 0.35, min: 250525, max: 626350 },
      { rate: 0.37, min: 626350, max: Infinity },
    ],
    mfj: [
      { rate: 0.10, min: 0, max: 23850 },
      { rate: 0.12, min: 23850, max: 96950 },
      { rate: 0.22, min: 96950, max: 206700 },
      { rate: 0.24, min: 206700, max: 394600 },
      { rate: 0.32, min: 394600, max: 501050 },
      { rate: 0.35, min: 501050, max: 751600 },
      { rate: 0.37, min: 751600, max: Infinity },
    ],
    mfs: [
      { rate: 0.10, min: 0, max: 11925 },
      { rate: 0.12, min: 11925, max: 48475 },
      { rate: 0.22, min: 48475, max: 103350 },
      { rate: 0.24, min: 103350, max: 197300 },
      { rate: 0.32, min: 197300, max: 250525 },
      { rate: 0.35, min: 250525, max: 375800 },
      { rate: 0.37, min: 375800, max: Infinity },
    ],
    hoh: [
      { rate: 0.10, min: 0, max: 17000 },
      { rate: 0.12, min: 17000, max: 64850 },
      { rate: 0.22, min: 64850, max: 103350 },
      { rate: 0.24, min: 103350, max: 197300 },
      { rate: 0.32, min: 197300, max: 250500 },
      { rate: 0.35, min: 250500, max: 626350 },
      { rate: 0.37, min: 626350, max: Infinity },
    ],
  },
  capitalGainsBrackets: {
    single: { zeroPercentMax: 48350, fifteenPercentMax: 533400 },
    mfj: { zeroPercentMax: 96700, fifteenPercentMax: 600050 },
    mfs: { zeroPercentMax: 48350, fifteenPercentMax: 300000 },
    hoh: { zeroPercentMax: 64750, fifteenPercentMax: 566700 },
  },
  niitThreshold: {
    single: 200000,
    mfj: 250000,
    mfs: 125000,
    hoh: 200000,
  },
  niitRate: 0.038,
};
