import type { IrmaaYearParameters } from '../../engine/types';

export const IRMAA_2026: IrmaaYearParameters = {
  premiumYear: 2026,
  lookbackTaxYear: 2024,
  status: 'official',
  source: {
    title: 'CMS 2026 Medicare Parts A & B Premiums and Deductibles & Part D IRMAA',
    citation: 'CMS Fact Sheet (CMS-8089-N / CMS-8090-N / CMS-8091-N)',
    url: 'https://www.cms.gov/newsroom/fact-sheets/2026-medicare-parts-b-premiums-deductibles',
    effectiveDate: '2026-01-01',
    publishedDate: '2025-11-14',
    notes: 'Based on 2024 tax return MAGI (2-year lookback). Standard Part B monthly premium is $202.90.',
  },
  partBStandardMonthlyPremium: 202.90,
  partBAnnualDeductible: 283,
  tiers: [
    {
      tierIndex: 0,
      label: 'Standard (No IRMAA)',
      singleMin: 0,
      singleMax: 109000,
      mfjMin: 0,
      mfjMax: 218000,
      partBMonthlyAdjustment: 0.00,
      partBTotalMonthlyPremium: 202.90,
      partDMonthlyAdjustment: 0.00,
    },
    {
      tierIndex: 1,
      label: 'IRMAA Tier 1',
      singleMin: 109000,
      singleMax: 137000,
      mfjMin: 218000,
      mfjMax: 274000,
      partBMonthlyAdjustment: 81.20,
      partBTotalMonthlyPremium: 284.10,
      partDMonthlyAdjustment: 14.50,
    },
    {
      tierIndex: 2,
      label: 'IRMAA Tier 2',
      singleMin: 137000,
      singleMax: 171000,
      mfjMin: 274000,
      mfjMax: 342000,
      partBMonthlyAdjustment: 202.90,
      partBTotalMonthlyPremium: 405.80,
      partDMonthlyAdjustment: 37.50,
    },
    {
      tierIndex: 3,
      label: 'IRMAA Tier 3',
      singleMin: 171000,
      singleMax: 205000,
      mfjMin: 342000,
      mfjMax: 410000,
      partBMonthlyAdjustment: 324.60,
      partBTotalMonthlyPremium: 527.50,
      partDMonthlyAdjustment: 60.40,
    },
    {
      tierIndex: 4,
      label: 'IRMAA Tier 4',
      singleMin: 205000,
      singleMax: 500000, // strictly less than $500,000
      mfjMin: 410000,
      mfjMax: 750000, // strictly less than $750,000
      partBMonthlyAdjustment: 446.30,
      partBTotalMonthlyPremium: 649.20,
      partDMonthlyAdjustment: 83.30,
    },
    {
      tierIndex: 5,
      label: 'IRMAA Tier 5 (Top)',
      singleMin: 500000, // >= $500,000
      singleMax: Infinity,
      mfjMin: 750000, // >= $750,000
      mfjMax: Infinity,
      partBMonthlyAdjustment: 487.00,
      partBTotalMonthlyPremium: 689.90,
      partDMonthlyAdjustment: 91.00,
    },
  ],
  mfsLivedWithSpouseTiers: [
    {
      tierIndex: 0,
      label: 'Standard (No IRMAA)',
      min: 0,
      max: 109000,
      partBMonthlyAdjustment: 0.00,
      partBTotalMonthlyPremium: 202.90,
      partDMonthlyAdjustment: 0.00,
    },
    {
      tierIndex: 1,
      label: 'MFS IRMAA Tier 1',
      min: 109000,
      max: 391000, // strictly less than $391,000
      partBMonthlyAdjustment: 446.30,
      partBTotalMonthlyPremium: 649.20,
      partDMonthlyAdjustment: 83.30,
    },
    {
      tierIndex: 2,
      label: 'MFS IRMAA Tier 2 (Top)',
      min: 391000, // >= $391,000
      max: Infinity,
      partBMonthlyAdjustment: 487.00,
      partBTotalMonthlyPremium: 689.90,
      partDMonthlyAdjustment: 91.00,
    },
  ],
};
