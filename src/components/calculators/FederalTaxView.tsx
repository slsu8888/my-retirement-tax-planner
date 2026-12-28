import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ExternalLink, Info } from 'lucide-react';
import { getOfficialTaxYearParameters } from '../../data/taxYears';
import type { FederalTaxResult, PersonalProfile } from '../../engine/types';
import { formatCompactCurrency, formatCurrency, formatFilingStatusLabel, formatPercent } from '../../utils/format';

interface FederalTaxViewProps {
  profile: PersonalProfile;
  tax: FederalTaxResult;
}

export const FederalTaxView: React.FC<FederalTaxViewProps> = ({ profile, tax }) => {
  const yearMeta = getOfficialTaxYearParameters(profile.taxYear);

  const bracketChartData = tax.ordinaryBracketBreakdown.map((slice) => {
    const capWidth = Number.isFinite(slice.bracketMax)
      ? slice.bracketMax - slice.bracketMin
      : Math.max(slice.ordinaryAmountInBracket, 100000);
    const remainingVisible = Number.isFinite(slice.bracketMax)
      ? Math.max(0, capWidth - slice.ordinaryAmountInBracket)
      : 0;
    return {
      bracket: `${(slice.rate * 100).toFixed(0)}%`,
      used: Math.round(slice.ordinaryAmountInBracket),
      remaining: Math.round(remainingVisible),
      tax: Math.round(slice.ordinaryTaxInBracket),
    };
  });

  return (
    <div className="stack-md">
      <div className="section-header">
        <div>
          <h1 className="section-title">Federal Income Tax Calculator ({profile.taxYear})</h1>
          <p className="section-subtitle">
            Official {profile.taxYear} IRS progressive tax brackets, Social Security provisional income,
            age-based and enhanced senior deductions, and preferential capital gains stacking for{' '}
            <strong>{formatFilingStatusLabel(profile.filingStatus)}</strong>.
          </p>
        </div>
        <span className="badge badge-official">Official IRS {profile.taxYear} Tables</span>
      </div>

      {/* KPI Row */}
      <div className="grid-4">
        <div className="kpi-card">
          <span className="kpi-label">Gross Economic Income</span>
          <span className="kpi-value num">{formatCurrency(tax.grossEconomicIncome)}</span>
          <span className="kpi-sub">AGI: {formatCurrency(tax.agi)}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Taxable Income (Line 15)</span>
          <span className="kpi-value num">{formatCurrency(tax.taxableIncome)}</span>
          <span className="kpi-sub">
            Total deductions: {formatCurrency(tax.deductions.totalDeductionsTaken)}
          </span>
        </div>
        <div className="kpi-card accent-blue">
          <span className="kpi-label">Estimated Federal Tax</span>
          <span className="kpi-value num">{formatCurrency(tax.totalFederalTax)}</span>
          <span className="kpi-sub">
            Ord: {formatCurrency(tax.ordinaryIncomeTax)} · LTCG/QDiv:{' '}
            {formatCurrency(tax.preferentialCapitalGainsTax)}
            {tax.niitTax > 0 ? ` · NIIT: ${formatCurrency(tax.niitTax)}` : ''}
          </span>
        </div>
        <div className="kpi-card accent-green">
          <span className="kpi-label">Marginal / Effective Rate</span>
          <span className="kpi-value num">
            {formatPercent(tax.marginalOrdinaryRate, 0)} / {formatPercent(tax.effectiveTaxRateOnGross, 1)}
          </span>
          <span className="kpi-sub">
            {Number.isFinite(tax.remainingCurrentBracketCapacity)
              ? `${formatCurrency(tax.remainingCurrentBracketCapacity)} left in ${formatPercent(tax.marginalOrdinaryRate, 0)} bracket`
              : 'Top 37% ordinary bracket'}
          </span>
        </div>
      </div>

      <div className="grid-2">
        {/* Form 1040 Calculation Summary */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Form 1040 Tax Computation Breakdown</h2>
              <p className="card-desc">Line-by-line reconciliation from Gross Income to Total Federal Tax</p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <tbody>
                <tr>
                  <td>Gross Economic Income (all sources incl. 100% SS &amp; Muni Interest)</td>
                  <td className="text-right num">{formatCurrency(tax.grossEconomicIncome)}</td>
                </tr>
                <tr>
                  <td>
                    Taxable Social Security Benefits{' '}
                    <span className="text-muted">
                      ({formatPercent(tax.socialSecurity.taxablePercent, 1)} of{' '}
                      {formatCurrency(tax.socialSecurity.grossBenefits)})
                    </span>
                  </td>
                  <td className="text-right num">{formatCurrency(tax.socialSecurity.taxableAmount)}</td>
                </tr>
                <tr className="row-highlight">
                  <td>Adjusted Gross Income (AGI)</td>
                  <td className="text-right num">{formatCurrency(tax.agi)}</td>
                </tr>
                <tr>
                  <td>
                    {tax.deductions.deductionMethodUsed === 'itemized'
                      ? 'Itemized Deductions (Schedule A)'
                      : `Standard Deduction (${formatCurrency(tax.deductions.baseStandardDeduction)} base + ${formatCurrency(tax.deductions.ageBasedStandardDeduction)} age 65+)`}
                  </td>
                  <td className="text-right num">
                    −{formatCurrency(tax.deductions.primaryDeductionTaken)}
                  </td>
                </tr>
                {tax.deductions.enhancedSeniorDeductionMax > 0 && (
                  <tr>
                    <td>
                      2025–2028 Enhanced Senior Deduction (Schedule 1-A)
                      {tax.deductions.enhancedSeniorDeductionAllowed <
                        tax.deductions.enhancedSeniorDeductionMax && (
                        <span className="text-amber"> (MAGI phase-out applied)</span>
                      )}
                    </td>
                    <td className="text-right num text-green">
                      −{formatCurrency(tax.deductions.enhancedSeniorDeductionAllowed)}
                    </td>
                  </tr>
                )}
                <tr className="row-highlight">
                  <td>Taxable Income (Form 1040 Line 15)</td>
                  <td className="text-right num">{formatCurrency(tax.taxableIncome)}</td>
                </tr>
                <tr>
                  <td style={{ paddingLeft: '1.5rem' }} className="text-muted">
                    ↳ Ordinary Taxable Income
                  </td>
                  <td className="text-right num">{formatCurrency(tax.ordinaryTaxableIncome)}</td>
                </tr>
                <tr>
                  <td style={{ paddingLeft: '1.5rem' }} className="text-muted">
                    ↳ Preferential Income (Qualified Dividends + LTCG)
                  </td>
                  <td className="text-right num">{formatCurrency(tax.preferentialIncome)}</td>
                </tr>
                <tr>
                  <td>Ordinary Income Tax (Progressive Brackets)</td>
                  <td className="text-right num">{formatCurrency(tax.ordinaryIncomeTax, true)}</td>
                </tr>
                <tr>
                  <td>Preferential Capital Gains &amp; Qualified Dividends Tax (0% / 15% / 20%)</td>
                  <td className="text-right num">
                    {formatCurrency(tax.preferentialCapitalGainsTax, true)}
                  </td>
                </tr>
                <tr>
                  <td>Net Investment Income Tax (3.8% NIIT, Form 8960)</td>
                  <td className="text-right num">{formatCurrency(tax.niitTax, true)}</td>
                </tr>
                <tr className="row-total">
                  <td>Total Estimated Federal Income Tax</td>
                  <td className="text-right num">{formatCurrency(tax.totalFederalTax, true)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Chart 1: Federal Income Tax Brackets */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Federal Ordinary Tax Bracket Utilization</h2>
              <p className="card-desc">
                Filled ordinary taxable income vs. remaining capacity in each {profile.taxYear} IRS bracket
              </p>
            </div>
            <span className="badge badge-blue">
              Current: {formatPercent(tax.marginalOrdinaryRate, 0)}
            </span>
          </div>

          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bracketChartData} margin={{ top: 10, right: 12, left: 4, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ecf5" />
                <XAxis dataKey="bracket" tick={{ fill: '#435a75', fontSize: 12 }} />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(Number(v))}
                  tick={{ fill: '#435a75', fontSize: 12 }}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatCurrency(Number(value)),
                    name === 'used' ? 'Taxable Income in Bracket' : 'Unused Bracket Capacity',
                  ]}
                />
                <Legend />
                <Bar dataKey="used" name="Income in Bracket" stackId="a" fill="#173a66" radius={[0, 0, 0, 0]} />
                <Bar dataKey="remaining" name="Remaining Capacity" stackId="a" fill="#c9dff5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="table-wrap" style={{ marginTop: '1rem' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Preferential Rate (LTCG &amp; QDiv)</th>
                  <th className="text-right">Threshold Cap</th>
                  <th className="text-right">Income Taxed</th>
                  <th className="text-right">Tax</th>
                </tr>
              </thead>
              <tbody>
                {tax.capitalGainsBreakdown.map((cg) => (
                  <tr key={cg.rate}>
                    <td>{(cg.rate * 100).toFixed(0)}% Rate</td>
                    <td className="text-right num">
                      {Number.isFinite(cg.thresholdMax) ? formatCurrency(cg.thresholdMax) : 'Above 15% cap'}
                    </td>
                    <td className="text-right num">{formatCurrency(cg.amount)}</td>
                    <td className="text-right num">{formatCurrency(cg.tax, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Applicable MAGI Definitions & Official Sources */}
      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Applicable MAGI &amp; Income Definitions</h2>
              <p className="card-desc">
                Different US retirement tax provisions use distinct Modified Adjusted Gross Income formulas
              </p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Definition</th>
                  <th>Formula Applied</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>Social Security Provisional Income</strong>
                  </td>
                  <td className="text-muted">Other AGI + Tax-Exempt Int. + 50% Gross SS</td>
                  <td className="text-right num">
                    {formatCurrency(tax.magiDefinitions.provisionalIncome)}
                  </td>
                </tr>
                <tr>
                  <td>
                    <strong>Medicare IRMAA MAGI</strong>
                  </td>
                  <td className="text-muted">AGI (Line 11) + Tax-Exempt Interest (Line 2a)</td>
                  <td className="text-right num">
                    {formatCurrency(tax.magiDefinitions.irmaaMagi)}
                  </td>
                </tr>
                <tr>
                  <td>
                    <strong>Senior Bonus Deduction MAGI</strong>
                  </td>
                  <td className="text-muted">AGI (assumes no foreign §911/931/933 exclusions)</td>
                  <td className="text-right num">
                    {formatCurrency(tax.magiDefinitions.seniorDeductionMagi)}
                  </td>
                </tr>
                <tr>
                  <td>
                    <strong>NIIT MAGI (Form 8960)</strong>
                  </td>
                  <td className="text-muted">AGI (NII = Interest + Dividends + Cap. Gains)</td>
                  <td className="text-right num">{formatCurrency(tax.magiDefinitions.niitMagi)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Official IRS Sources for Tax Year {profile.taxYear}</h2>
              <p className="card-desc">Authoritative federal publications encoded in this year&apos;s module</p>
            </div>
          </div>
          <div className="stack-sm">
            {yearMeta.sources.map((src) => (
              <div key={src.citation} className="alert alert-info">
                <Info size={16} />
                <div>
                  <div>
                    <strong>{src.title}</strong> ({src.citation})
                  </div>
                  <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: '0.2rem' }}>
                    Effective: {src.effectiveDate} · Published: {src.publishedDate}
                  </div>
                  {src.notes && <div style={{ marginTop: '0.25rem' }}>{src.notes}</div>}
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.3rem', fontSize: '0.8rem', fontWeight: 600 }}
                  >
                    View official IRS source <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
