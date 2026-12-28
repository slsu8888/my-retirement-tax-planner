import type { IrmaaYearParameters } from '../../engine/types';

export const IRMAA_2027: IrmaaYearParameters = {
  premiumYear: 2027,
  lookbackTaxYear: 2025,
  status: 'official',
  source: {
    title: 'CMS 2027 Medicare Parts A & B Premiums and Deductibles & Part D IRMAA',
    citation: 'CMS Fact Sheet (CMS-8092-N / CMS-8093-N / CMS-8094-N)',
    url: 'https://www.cms.gov/newsroom/fact-sheets/2027-medicare-parts-b-premiums-deductibles',
    effectiveDate: '2027-01-01',
    publishedDate: '2026-11-17',
    notes: 'Based on 2025 tax return MAGI (2-year lookback). Standard Part B monthly premium is $209.40.',
  },
  partBStandardMonthlyPremium: 209.40,
  partBAnnualDeductible: 292,
  tiers: [
    {
      tierIndex: 0,
      label: 'Standard (No IRMAA)',
      singleMin: 0,
      singleMax: 112000,
      mfjMin: 0,
      mfjMax: 224000,
      partBMonthlyAdjustment: 0.00,
      partBTotalMonthlyPremium: 209.40,
      partDMonthlyAdjustment: 0.00,
    },
    {
      tierIndex: 1,
      label: 'IRMAA Tier 1',
      singleMin: 112000,
      singleMax: 141000,
      mfjMin: 224000,
      mfjMax: 282000,
      partBMonthlyAdjustment: 83.70,
      partBTotalMonthlyPremium: 293.10,
      partDMonthlyAdjustment: 15.40,
    },
    {
      tierIndex: 2,
      label: 'IRMAA Tier 2',
      singleMin: 141000,
      singleMax: 177000,
      mfjMin: 282000,
      mfjMax: 354000,
      partBMonthlyAdjustment: 209.40,
      partBTotalMonthlyPremium: 418.80,
      partDMonthlyAdjustment: 39.70,
    },
    {
      tierIndex: 3,
      label: 'IRMAA Tier 3',
      singleMin: 177000,
      singleMax: 212000,
      mfjMin: 354000,
      mfjMax: 424000,
      partBMonthlyAdjustment: 335.00,
      partBTotalMonthlyPremium: 544.40,
      partDMonthlyAdjustment: 64.00,
    },
    {
      tierIndex: 4,
      label: 'IRMAA Tier 4',
      singleMin: 212000,
      singleMax: 500000, // strictly less than $500,000
      mfjMin: 424000,
      mfjMax: 750000, // strictly less than $750,000
      partBMonthlyAdjustment: 460.60,
      partBTotalMonthlyPremium: 670.00,
      partDMonthlyAdjustment: 88.30,
    },
    {
      tierIndex: 5,
      label: 'IRMAA Tier 5 (Top)',
      singleMin: 500000, // >= $500,000
      singleMax: Infinity,
      mfjMin: 750000, // >= $750,000
      mfjMax: Infinity,
      partBMonthlyAdjustment: 502.40,
      partBTotalMonthlyPremium: 711.80,
      partDMonthlyAdjustment: 96.40,
    },
  ],
  mfsLivedWithSpouseTiers: [
    {
      tierIndex: 0,
      label: 'Standard (No IRMAA)',
      min: 0,
      max: 112000,
      partBMonthlyAdjustment: 0.00,
      partBTotalMonthlyPremium: 209.40,
      partDMonthlyAdjustment: 0.00,
    },
    {
      tierIndex: 1,
      label: 'MFS IRMAA Tier 1',
      min: 112000,
      max: 388000, // strictly less than $388,000
      partBMonthlyAdjustment: 460.60,
      partBTotalMonthlyPremium: 670.00,
      partDMonthlyAdjustment: 88.30,
    },
    {
      tierIndex: 2,
      label: 'MFS IRMAA Tier 2 (Top)',
      min: 388000, // >= $388,000
      max: Infinity,
      partBMonthlyAdjustment: 502.40,
      partBTotalMonthlyPremium: 711.80,
      partDMonthlyAdjustment: 96.40,
    },
  ],
};
