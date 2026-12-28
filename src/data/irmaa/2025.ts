import type { IrmaaYearParameters } from '../../engine/types';

export const IRMAA_2025: IrmaaYearParameters = {
  premiumYear: 2025,
  lookbackTaxYear: 2023,
  status: 'official',
  source: {
    title: 'CMS 2025 Medicare Parts A & B Premiums and Deductibles & Part D IRMAA',
    citation: 'CMS Fact Sheet (CMS-8086-N / CMS-8087-N / CMS-8088-N)',
    url: 'https://www.cms.gov/newsroom/fact-sheets/2025-medicare-parts-b-premiums-and-deductibles',
    effectiveDate: '2025-01-01',
    publishedDate: '2024-11-08',
    notes: 'Based on 2023 tax return MAGI (2-year lookback). Standard Part B monthly premium is $185.00.',
  },
  partBStandardMonthlyPremium: 185.00,
  partBAnnualDeductible: 257,
  tiers: [
    {
      tierIndex: 0,
      label: 'Standard (No IRMAA)',
      singleMin: 0,
      singleMax: 106000,
      mfjMin: 0,
      mfjMax: 212000,
      partBMonthlyAdjustment: 0.00,
      partBTotalMonthlyPremium: 185.00,
      partDMonthlyAdjustment: 0.00,
    },
    {
      tierIndex: 1,
      label: 'IRMAA Tier 1',
      singleMin: 106000,
      singleMax: 133000,
      mfjMin: 212000,
      mfjMax: 266000,
      partBMonthlyAdjustment: 74.00,
      partBTotalMonthlyPremium: 259.00,
      partDMonthlyAdjustment: 13.70,
    },
    {
      tierIndex: 2,
      label: 'IRMAA Tier 2',
      singleMin: 133000,
      singleMax: 167000,
      mfjMin: 266000,
      mfjMax: 334000,
      partBMonthlyAdjustment: 185.00,
      partBTotalMonthlyPremium: 370.00,
      partDMonthlyAdjustment: 35.30,
    },
    {
      tierIndex: 3,
      label: 'IRMAA Tier 3',
      singleMin: 167000,
      singleMax: 200000,
      mfjMin: 334000,
      mfjMax: 400000,
      partBMonthlyAdjustment: 295.90,
      partBTotalMonthlyPremium: 480.90,
      partDMonthlyAdjustment: 57.00,
    },
    {
      tierIndex: 4,
      label: 'IRMAA Tier 4',
      singleMin: 200000,
      singleMax: 500000, // strictly less than $500,000 per CMS table
      mfjMin: 400000,
      mfjMax: 750000, // strictly less than $750,000 per CMS table
      partBMonthlyAdjustment: 406.90,
      partBTotalMonthlyPremium: 591.90,
      partDMonthlyAdjustment: 78.60,
    },
    {
      tierIndex: 5,
      label: 'IRMAA Tier 5 (Top)',
      singleMin: 500000, // >= $500,000
      singleMax: Infinity,
      mfjMin: 750000, // >= $750,000
      mfjMax: Infinity,
      partBMonthlyAdjustment: 443.90,
      partBTotalMonthlyPremium: 628.90,
      partDMonthlyAdjustment: 85.80,
    },
  ],
  mfsLivedWithSpouseTiers: [
    {
      tierIndex: 0,
      label: 'Standard (No IRMAA)',
      min: 0,
      max: 106000,
      partBMonthlyAdjustment: 0.00,
      partBTotalMonthlyPremium: 185.00,
      partDMonthlyAdjustment: 0.00,
    },
    {
      tierIndex: 1,
      label: 'MFS IRMAA Tier 1',
      min: 106000,
      max: 394000, // strictly less than $394,000
      partBMonthlyAdjustment: 406.90,
      partBTotalMonthlyPremium: 591.90,
      partDMonthlyAdjustment: 78.60,
    },
    {
      tierIndex: 2,
      label: 'MFS IRMAA Tier 2 (Top)',
      min: 394000, // >= $394,000
      max: Infinity,
      partBMonthlyAdjustment: 443.90,
      partBTotalMonthlyPremium: 628.90,
      partDMonthlyAdjustment: 85.80,
    },
  ],
};
