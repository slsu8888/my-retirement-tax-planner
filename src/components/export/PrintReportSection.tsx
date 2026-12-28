import React from 'react';
import type {
  FederalTaxResult,
  IrmaaResult,
  PersonalProfile,
  RmdResult,
  ScenarioId,
  ScenarioSummary,
} from '../../engine/types';
import { formatCurrency, formatFilingStatusLabel, formatPercent } from '../../utils/format';

interface PrintReportSectionProps {
  profile: PersonalProfile;
  tax: FederalTaxResult;
  irmaa: IrmaaResult;
  rmd: RmdResult;
  scenarios: Record<ScenarioId, ScenarioSummary>;
}

export const PrintReportSection: React.FC<PrintReportSectionProps> = ({
  profile,
  tax,
  irmaa,
  rmd,
  scenarios,
}) => {
  return (
    <section className="print-only" style={{ marginTop: '1.5rem' }}>
      <div className="card" style={{ marginBottom: '1rem' }}>
        <h2 className="card-title">Executive Retirement Tax Report — Tax Year {profile.taxYear}</h2>
        <p className="card-desc">
          Filing Status: {formatFilingStatusLabel(profile.filingStatus)} · Taxpayer Age:{' '}
          {profile.taxpayerAge}
          {profile.filingStatus === 'mfj' ? ` · Spouse Age: ${profile.spouseAge}` : ''} · State:{' '}
          {profile.stateOfResidence} (Federal Only)
        </p>

        <table className="data-table" style={{ marginTop: '0.75rem' }}>
          <tbody>
            <tr>
              <td>Gross Economic Income</td>
              <td className="text-right num">{formatCurrency(tax.grossEconomicIncome)}</td>
              <td>Adjusted Gross Income (AGI)</td>
              <td className="text-right num">{formatCurrency(tax.agi)}</td>
            </tr>
            <tr>
              <td>Taxable Income</td>
              <td className="text-right num">{formatCurrency(tax.taxableIncome)}</td>
              <td>Total Estimated Federal Tax</td>
              <td className="text-right num">
                <strong>{formatCurrency(tax.totalFederalTax, true)}</strong>
              </td>
            </tr>
            <tr>
              <td>Marginal / Effective Rate</td>
              <td className="text-right num">
                {formatPercent(tax.marginalOrdinaryRate, 0)} /{' '}
                {formatPercent(tax.effectiveTaxRateOnGross, 1)}
              </td>
              <td>IRMAA ({irmaa.applicablePremiumYear} · {irmaa.status.toUpperCase()})</td>
              <td className="text-right num">
                {formatCurrency(irmaa.totalIrmaaAnnualHousehold, true)}/yr
              </td>
            </tr>
            <tr>
              <td>Estimated RMD ({rmd.tableUsed})</td>
              <td className="text-right num">{formatCurrency(rmd.rmdAmount, true)}</td>
              <td>Trad / Roth / Taxable Balances</td>
              <td className="text-right num">
                {formatCurrency(profile.traditionalIraBalance)} /{' '}
                {formatCurrency(profile.rothIraBalance)} / {formatCurrency(profile.taxableBalance)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3 className="card-title">Multi-Year Scenario Comparison (Projected Ages 70–95)</h3>
        <table className="data-table" style={{ marginTop: '0.5rem' }}>
          <thead>
            <tr>
              <th>Scenario</th>
              <th className="text-right">Total Conversions</th>
              <th className="text-right">Cum. Fed. Tax</th>
              <th className="text-right">Cum. IRMAA</th>
              <th className="text-right">Ending Roth IRA</th>
              <th className="text-right">Ending Portfolio</th>
            </tr>
          </thead>
          <tbody>
            {(['A', 'B', 'C'] as ScenarioId[]).map((id) => {
              const s = scenarios[id];
              return (
                <tr key={id}>
                  <td>{s.name}</td>
                  <td className="text-right num">{formatCurrency(s.totalRothConversions)}</td>
                  <td className="text-right num">{formatCurrency(s.totalFederalTaxes)}</td>
                  <td className="text-right num">{formatCurrency(s.totalIrmaaCosts)}</td>
                  <td className="text-right num">{formatCurrency(s.endingRothIra)}</td>
                  <td className="text-right num">{formatCurrency(s.endingTotalBalance)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.75rem' }}>
          Disclaimer: For educational and planning estimation purposes only. Does not constitute
          professional tax, legal, or financial advice. Official IRS tables apply to 2024–2027 and
          official CMS IRMAA tables apply to 2025–2027; years 2028+ are inflation-indexed estimates.
        </p>
      </div>
    </section>
  );
};
