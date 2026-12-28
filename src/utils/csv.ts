import type {
  FederalTaxResult,
  IrmaaResult,
  PersonalProfile,
  RmdResult,
  ScenarioId,
  ScenarioSummary,
} from '../engine/types';

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(filename: string, rows: Array<Array<string | number>>): void {
  const csvContent = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportSummaryCsv(
  profile: PersonalProfile,
  tax: FederalTaxResult,
  irmaa: IrmaaResult,
  rmd: RmdResult,
  scenarios: Record<ScenarioId, ScenarioSummary>,
): void {
  const rows: Array<Array<string | number>> = [
    ['US Retirement Tax Planning Calculator — Summary Export'],
    ['Generated At', new Date().toISOString()],
    ['Disclaimer', 'Educational estimate only; not professional tax advice.'],
    [],
    ['CURRENT YEAR TAX SUMMARY', `Tax Year ${profile.taxYear}`],
    ['Filing Status', profile.filingStatus.toUpperCase()],
    ['Taxpayer Age', profile.taxpayerAge],
    ['Spouse Age', profile.filingStatus === 'mfj' ? profile.spouseAge : 'N/A'],
    ['State of Residence (Informational — Federal Only)', profile.stateOfResidence],
    ['Gross Economic Income', tax.grossEconomicIncome],
    ['Taxable Social Security', tax.socialSecurity.taxableAmount],
    ['Adjusted Gross Income (AGI)', tax.agi],
    ['IRMAA MAGI (AGI + Tax-Exempt Interest)', tax.magiDefinitions.irmaaMagi],
    ['Primary Deduction Method', tax.deductions.deductionMethodUsed],
    ['Primary Deduction Taken', tax.deductions.primaryDeductionTaken],
    ['Enhanced Senior Deduction (2025-2028)', tax.deductions.enhancedSeniorDeductionAllowed],
    ['Total Deductions Taken', tax.deductions.totalDeductionsTaken],
    ['Taxable Income', tax.taxableIncome],
    ['Ordinary Income Tax', tax.ordinaryIncomeTax],
    ['Preferential Capital Gains / Qualified Dividends Tax', tax.preferentialCapitalGainsTax],
    ['Net Investment Income Tax (3.8%)', tax.niitTax],
    ['Total Estimated Federal Income Tax', tax.totalFederalTax],
    ['Marginal Ordinary Rate', `${(tax.marginalOrdinaryRate * 100).toFixed(1)}%`],
    ['Effective Rate (on Gross Income)', `${(tax.effectiveTaxRateOnGross * 100).toFixed(2)}%`],
    [],
    ['MEDICARE IRMAA SUMMARY', `Premium Year ${irmaa.applicablePremiumYear} (${irmaa.status.toUpperCase()})`],
    ['Applicable Income Tax Year (2-Year Lookback)', irmaa.taxYear],
    ['Taxpayer Medicare Enrollment', irmaa.taxpayerBreakdown.enrollmentStatus],
    [
      'Spouse Medicare Enrollment',
      irmaa.spouseBreakdown ? irmaa.spouseBreakdown.enrollmentStatus : 'N/A',
    ],
    ['IRMAA Tier', irmaa.tierLabel],
    ['Part B Standard + IRMAA Monthly (Per Enrolled Person)', irmaa.partBTotalMonthlyPerPerson],
    ['Part B Monthly IRMAA (Per Enrolled Person)', irmaa.partBIrmaaMonthlyPerPerson],
    ['Part D Monthly IRMAA (Per Enrolled Person)', irmaa.partDIrmaaMonthlyPerPerson],
    ['Annual Household Part B Total (Base + IRMAA)', irmaa.totalPartBAnnualHousehold],
    ['Annual Household Part D IRMAA', irmaa.totalPartDIrmaaAnnualHousehold],
    ['Annual Household IRMAA Surcharge Only', irmaa.totalIrmaaAnnualHousehold],
    ['Total Annual Household Medicare Impact (Part B + Part D IRMAA)', irmaa.totalMedicareBaseAndIrmaaAnnualHousehold],
    [],
    ['RMD SUMMARY'],
    ['RMD Required', rmd.isRmdRequired ? 'Yes' : 'No'],
    ['Applicable Table', rmd.tableUsed],
    ['Distribution Period', rmd.distributionPeriod ?? 'N/A'],
    ['Estimated Annual RMD', rmd.rmdAmount],
    [],
    ['MULTI-YEAR SCENARIO COMPARISON (AGES 70-95)'],
    [
      'Scenario',
      'Total Roth Conversions',
      'Cumulative Federal Taxes',
      'Cumulative IRMAA Costs',
      'Total Combined Taxes & IRMAA',
      'Ending Traditional IRA',
      'Ending Roth IRA',
      'Ending Taxable',
      'Ending Total Portfolio',
    ],
    ...(['A', 'B', 'C'] as ScenarioId[]).map((id) => {
      const s = scenarios[id];
      return [
        s.name,
        s.totalRothConversions,
        s.totalFederalTaxes,
        s.totalIrmaaCosts,
        s.totalCombinedCosts,
        s.endingTraditionalIra,
        s.endingRothIra,
        s.endingTaxable,
        s.endingTotalBalance,
      ];
    }),
  ];

  triggerCsvDownload(`retirement-tax-summary-${profile.taxYear}.csv`, rows);
}

export function exportProjectionCsv(scenario: ScenarioSummary): void {
  const rows: Array<Array<string | number>> = [
    [
      'Calendar Year',
      'Age',
      'Spouse Age',
      'Tax Rule Basis',
      'IRMAA Rule Basis',
      'Beginning Trad IRA',
      'Beginning Roth IRA',
      'Beginning Taxable',
      'RMD',
      'Roth Conversion',
      'Social Security (Gross)',
      'Pension & Other',
      'Spending Target',
      'AGI',
      'IRMAA MAGI',
      'Federal Tax',
      'Annual IRMAA',
      'Cumulative Federal Tax',
      'Cumulative IRMAA',
      'Ending Trad IRA',
      'Ending Roth IRA',
      'Ending Taxable',
      'Ending Total Portfolio',
    ],
    ...scenario.rows.map((r) => [
      r.calendarYear,
      r.age,
      r.spouseAge,
      r.taxRuleStatus,
      r.irmaaRuleStatus,
      r.beginningTraditionalIra,
      r.beginningRothIra,
      r.beginningTaxable,
      r.rmdAmount,
      r.rothConversion,
      r.socialSecurityGross,
      r.pensionAndOtherIncome,
      r.spendingTarget,
      r.agi,
      r.irmaaMagi,
      r.federalTax,
      r.irmaaAnnualCost,
      r.cumulativeFederalTax,
      r.cumulativeIrmaaCost,
      r.endingTraditionalIra,
      r.endingRothIra,
      r.endingTaxable,
      r.endingTotalBalance,
    ]),
  ];

  triggerCsvDownload(`projection-scenario-${scenario.id.toLowerCase()}.csv`, rows);
}
