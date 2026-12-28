import React, { useMemo } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Info, Sliders, Sparkles } from 'lucide-react';
import { analyzeRothConversion } from '../../engine/rothConversion';
import type { IncomeInputs, PersonalProfile } from '../../engine/types';
import { formatCompactCurrency, formatCurrency, formatPercent } from '../../utils/format';

interface RothConversionViewProps {
  profile: PersonalProfile;
  income: IncomeInputs;
  proposedConversion: number;
  onProposedConversionChange: (val: number) => void;
}

export const RothConversionView: React.FC<RothConversionViewProps> = ({
  profile,
  income,
  proposedConversion,
  onProposedConversionChange,
}) => {
  const maxSlider = Math.max(
    150000,
    Math.min(
      500000,
      profile.traditionalIraBalance > 0
        ? Math.ceil(profile.traditionalIraBalance / 10000) * 10000
        : 250000,
    ),
  );

  const analysis = useMemo(
    () => analyzeRothConversion(profile, income, proposedConversion),
    [profile, income, proposedConversion],
  );

  // Build Conversion Amount vs. Additional Tax curve across 20 steps from $0 to maxSlider
  const impactCurve = useMemo(() => {
    const steps = 20;
    const stepSize = Math.max(2500, Math.round(maxSlider / steps / 1000) * 1000);
    const points: Array<{
      conversion: number;
      ordinaryTaxIncrease: number;
      preferentialAndNiitIncrease: number;
      totalAdditionalTax: number;
      effectiveMarginalRatePct: number;
      statutoryBracketPct: number;
    }> = [];

    for (let amt = 0; amt <= maxSlider; amt += stepSize) {
      const res = analyzeRothConversion(profile, income, amt);
      points.push({
        conversion: amt,
        ordinaryTaxIncrease: Math.round(res.ordinaryTaxIncrease),
        preferentialAndNiitIncrease: Math.round(res.preferentialTaxIncrease + res.niitTaxIncrease),
        totalAdditionalTax: Math.round(res.additionalFederalTax),
        effectiveMarginalRatePct: Number((res.effectiveMarginalConversionRate * 100).toFixed(2)),
        statutoryBracketPct: Number((res.withConversionTax.marginalOrdinaryRate * 100).toFixed(1)),
      });
    }
    return points;
  }, [profile, income, maxSlider]);

  return (
    <div className="stack-md">
      <div className="section-header">
        <div>
          <h1 className="section-title">Roth Conversion Planning Module ({profile.taxYear})</h1>
          <p className="section-subtitle">
            Calculates exact before- and after-conversion federal income tax, true effective
            marginal conversion rate, remaining room in every ordinary tax bracket, qualified
            dividend &amp; capital gains stacking, taxable Social Security effects, and IRMAA impact.
          </p>
        </div>
        <span className="badge badge-blue">
          <Sliders size={13} /> Exact Incremental Tax Engine
        </span>
      </div>

      {/* Interactive Slider Control Panel */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Proposed Roth Conversion Amount</h2>
            <p className="card-desc">
              Adjust the slider, type an amount, or snap directly to a bracket ceiling or IRMAA cliff.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              id="btn-fill-bracket"
              className="btn btn-soft-blue btn-sm"
              onClick={() => onProposedConversionChange(analysis.recommendedBracketFillAmount)}
            >
              <Sparkles size={14} /> Fill {formatPercent(analysis.baselineTax.marginalOrdinaryRate, 0)}{' '}
              Bracket ({formatCurrency(analysis.recommendedBracketFillAmount)})
            </button>
            {analysis.recommendedIrmaaSafeAmount !== null && (
              <button
                type="button"
                id="btn-irmaa-safe"
                className="btn btn-soft-green btn-sm"
                onClick={() => onProposedConversionChange(analysis.recommendedIrmaaSafeAmount ?? 0)}
              >
                Stay Below Next IRMAA Cliff ({formatCurrency(analysis.recommendedIrmaaSafeAmount)})
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onProposedConversionChange(0)}
            >
              Reset $0
            </button>
          </div>
        </div>

        <div className="grid-sidebar-split" style={{ alignItems: 'center' }}>
          <div className="field">
            <label htmlFor="roth-conv-input">Proposed Conversion ($)</label>
            <div className="input-wrap">
              <span className="input-prefix">$</span>
              <input
                id="roth-conv-input"
                type="number"
                min={0}
                step={1000}
                className="input has-prefix num"
                value={proposedConversion}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  onProposedConversionChange(Number.isFinite(v) && v >= 0 ? v : 0);
                }}
              />
            </div>
            <span className="field-hint">
              Traditional IRA balance: {formatCurrency(profile.traditionalIraBalance)}
            </span>
          </div>

          <div className="stack-sm">
            <input
              id="roth-conv-slider"
              aria-label="Proposed Roth conversion amount slider"
              type="range"
              className="range-slider"
              min={0}
              max={maxSlider}
              step={1000}
              value={Math.min(proposedConversion, maxSlider)}
              onChange={(e) => onProposedConversionChange(Number(e.target.value))}
            />
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.76rem',
                color: 'var(--text-muted)',
              }}
              className="num"
            >
              <span>$0</span>
              <span>{formatCompactCurrency(maxSlider * 0.25)}</span>
              <span>{formatCompactCurrency(maxSlider * 0.5)}</span>
              <span>{formatCompactCurrency(maxSlider * 0.75)}</span>
              <span>{formatCompactCurrency(maxSlider)}</span>
            </div>
          </div>
        </div>

        {analysis.differsFromOrdinaryBracketRate && analysis.rateDifferenceReasons.length > 0 && (
          <div className="alert alert-info" style={{ marginTop: '1rem' }}>
            <Info size={18} />
            <div>
              <strong>
                Effective Marginal Conversion Rate ({formatPercent(analysis.effectiveMarginalConversionRate, 2)})
                Differs from Statutory Bracket ({formatPercent(analysis.withConversionTax.marginalOrdinaryRate, 0)}):
              </strong>
              <ul style={{ margin: '0.3rem 0 0', paddingLeft: '1.2rem' }}>
                {analysis.rateDifferenceReasons.map((reason, i) => (
                  <li key={i}>{reason}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {analysis.triggersIrmaaJump && (
          <div className="alert alert-warning" style={{ marginTop: '0.75rem' }}>
            <AlertTriangle size={18} />
            <div>
              <strong>IRMAA Cliff Triggered ({analysis.withConversionIrmaa.applicablePremiumYear}):</strong>{' '}
              Converting {formatCurrency(proposedConversion)} raises IRMAA MAGI from{' '}
              <strong>{formatCurrency(analysis.baselineIrmaa.irmaaMagi)}</strong> (
              {analysis.baselineIrmaa.tierLabel}) to{' '}
              <strong>{formatCurrency(analysis.withConversionIrmaa.irmaaMagi)}</strong> (
              {analysis.withConversionIrmaa.tierLabel}), adding{' '}
              <strong>{formatCurrency(analysis.additionalAnnualIrmaaHousehold, true)}/yr</strong> in
              household Medicare Part B + D surcharges
              {analysis.withConversionIrmaa.status === 'unannounced'
                ? ` (reference estimate using latest official ${analysis.withConversionIrmaa.referenceYearUsed} CMS schedule; official ${analysis.withConversionIrmaa.applicablePremiumYear} CMS tables not yet published).`
                : '.'}
            </div>
          </div>
        )}
      </section>

      {/* Primary KPI Row: Before, After, Incremental Tax, Effective Marginal Rate */}
      <div className="grid-4">
        <div className="kpi-card">
          <span className="kpi-label">Federal Tax Before Conversion</span>
          <span className="kpi-value num">
            {formatCurrency(analysis.baselineTax.totalFederalTax, true)}
          </span>
          <span className="kpi-sub">
            Bracket: {formatPercent(analysis.baselineTax.marginalOrdinaryRate, 0)} · Eff. rate:{' '}
            {formatPercent(analysis.baselineTax.effectiveTaxRateOnGross, 1)}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Federal Tax After Conversion</span>
          <span className="kpi-value num">
            {formatCurrency(analysis.withConversionTax.totalFederalTax, true)}
          </span>
          <span className="kpi-sub">
            Bracket: {formatPercent(analysis.withConversionTax.marginalOrdinaryRate, 0)} · Eff. rate:{' '}
            {formatPercent(analysis.withConversionTax.effectiveTaxRateOnGross, 1)}
          </span>
        </div>
        <div className="kpi-card accent-blue">
          <span className="kpi-label">Incremental Federal Tax Cost</span>
          <span className="kpi-value num">
            +{formatCurrency(analysis.additionalFederalTax, true)}
          </span>
          <span className="kpi-sub">
            Ord: {formatCurrency(analysis.ordinaryTaxIncrease)}
            {analysis.preferentialTaxIncrease > 0
              ? ` · LTCG/QDiv: +${formatCurrency(analysis.preferentialTaxIncrease)}`
              : ''}
            {analysis.niitTaxIncrease > 0
              ? ` · NIIT: +${formatCurrency(analysis.niitTaxIncrease)}`
              : ''}
          </span>
        </div>
        <div className="kpi-card accent-green">
          <span className="kpi-label">Effective Marginal Conv. Rate</span>
          <span className="kpi-value num">
            {formatPercent(analysis.effectiveMarginalConversionRate, 2)}
          </span>
          <span className="kpi-sub">
            {analysis.additionalAnnualIrmaaHousehold > 0
              ? `Incl. 1-yr IRMAA (+${formatCurrency(analysis.additionalAnnualIrmaaHousehold)}): ${formatPercent(analysis.combinedEffectiveRate, 2)}`
              : `vs. ${formatPercent(analysis.withConversionTax.marginalOrdinaryRate, 0)} statutory bracket`}
          </span>
        </div>
      </div>

      {/* Chart: Conversion Amount vs Additional Tax & Effective Rate */}
      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Conversion Amount vs. Additional Federal Tax</h2>
              <p className="card-desc">
                Stacked incremental ordinary tax &amp; LTCG/QDiv/NIIT bump-up vs. effective marginal
                conversion rate (%)
              </p>
            </div>
          </div>
          <div className="chart-box-tall">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={impactCurve} margin={{ top: 10, right: 16, left: 4, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ecf5" />
                <XAxis
                  dataKey="conversion"
                  tickFormatter={(v) => formatCompactCurrency(Number(v))}
                  tick={{ fill: '#435a75', fontSize: 11 }}
                />
                <YAxis
                  yAxisId="left"
                  tickFormatter={(v) => formatCompactCurrency(Number(v))}
                  tick={{ fill: '#435a75', fontSize: 11 }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#166544', fontSize: 11 }}
                />
                <Tooltip
                  labelFormatter={(v) => `Proposed Conversion: ${formatCurrency(Number(v))}`}
                  formatter={(value: unknown, name: unknown) => {
                    if (String(name).includes('%')) {
                      return [`${Number(value).toFixed(2)}%`, String(name)];
                    }
                    return [formatCurrency(Number(value)), String(name)];
                  }}
                />
                <Legend />
                <Bar
                  yAxisId="left"
                  dataKey="ordinaryTaxIncrease"
                  name="Incremental Ordinary Tax"
                  stackId="tax"
                  fill="#2563a6"
                />
                <Bar
                  yAxisId="left"
                  dataKey="preferentialAndNiitIncrease"
                  name="LTCG/QDiv Bump + NIIT"
                  stackId="tax"
                  fill="#d97706"
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="effectiveMarginalRatePct"
                  name="Effective Marginal Conv. Rate (%)"
                  stroke="#166544"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="stepAfter"
                  dataKey="statutoryBracketPct"
                  name="Statutory Ordinary Bracket (%)"
                  stroke="#64748b"
                  strokeWidth={1.75}
                  strokeDasharray="4 4"
                  dot={false}
                />
                {proposedConversion > 0 && proposedConversion <= maxSlider && (
                  <ReferenceLine
                    x={Math.round(proposedConversion / 1000) * 1000}
                    yAxisId="left"
                    stroke="#0f294a"
                    strokeDasharray="3 3"
                    label={{ value: 'Selected', position: 'top', fill: '#0f294a', fontSize: 11 }}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Remaining Room in Each Ordinary Income Tax Bracket */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Remaining Room in Each Ordinary Tax Bracket</h2>
              <p className="card-desc">
                Ordinary taxable income headroom per bracket before and after conversion, plus exact
                conversion capacity to fill each bracket (accounting for SS &amp; phase-outs)
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Bracket</th>
                  <th className="text-right">Cap</th>
                  <th className="text-right">Room Before</th>
                  <th className="text-right">Room After</th>
                  <th className="text-right">Conv. to Fill</th>
                  <th className="text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {analysis.bracketRoomBreakdown.map((row) => (
                  <tr
                    key={row.rate}
                    className={row.isCurrentAfterConversion ? 'row-highlight' : ''}
                  >
                    <td>
                      <strong>{formatPercent(row.rate, 0)}</strong>
                      {row.isCurrentAfterConversion && (
                        <span className="badge badge-blue" style={{ marginLeft: '0.3rem' }}>
                          Active
                        </span>
                      )}
                    </td>
                    <td className="text-right num">
                      {Number.isFinite(row.bracketMax) ? formatCurrency(row.bracketMax) : 'Unlimited'}
                    </td>
                    <td className="text-right num">
                      {Number.isFinite(row.remainingBeforeConversion)
                        ? formatCurrency(row.remainingBeforeConversion)
                        : '∞'}
                    </td>
                    <td className="text-right num">
                      {Number.isFinite(row.remainingAfterConversion)
                        ? formatCurrency(row.remainingAfterConversion)
                        : '∞'}
                    </td>
                    <td className="text-right num text-blue">
                      {Number.isFinite(row.bracketMax)
                        ? formatCurrency(row.conversionToFillFromZero)
                        : '—'}
                    </td>
                    <td className="text-center">
                      {Number.isFinite(row.bracketMax) && row.conversionToFillFromZero > 0 ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-soft-blue"
                          style={{ padding: '0.2rem 0.5rem', fontSize: '0.73rem' }}
                          onClick={() => onProposedConversionChange(row.conversionToFillFromZero)}
                        >
                          Fill
                        </button>
                      ) : (
                        <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                          {Number.isFinite(row.bracketMax) ? 'Full' : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Detailed Before vs. After Side-by-Side Tax Decomposition */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Before vs. After Conversion — Complete Tax Decomposition</h2>
            <p className="card-desc">
              Shows how the conversion affects Social Security taxability, senior deductions,
              ordinary tax, qualified dividends/LTCG stacking, 3.8% NIIT, and Medicare IRMAA
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tax / Medicare Line Item</th>
                <th className="text-right">Before Conversion ($0)</th>
                <th className="text-right">After Conversion ({formatCompactCurrency(proposedConversion)})</th>
                <th className="text-right">Incremental Impact</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Taxable Social Security Benefits (IRC §86)</td>
                <td className="text-right num">
                  {formatCurrency(analysis.baselineTax.socialSecurity.taxableAmount, true)}
                </td>
                <td className="text-right num">
                  {formatCurrency(analysis.withConversionTax.socialSecurity.taxableAmount, true)}
                </td>
                <td className={`text-right num ${analysis.socialSecurityTaxIncrease > 0 ? 'text-amber' : ''}`}>
                  +{formatCurrency(analysis.socialSecurityTaxIncrease, true)}
                </td>
              </tr>
              <tr>
                <td>Adjusted Gross Income (AGI)</td>
                <td className="text-right num">{formatCurrency(analysis.baselineTax.agi, true)}</td>
                <td className="text-right num">{formatCurrency(analysis.withConversionTax.agi, true)}</td>
                <td className="text-right num">
                  +{formatCurrency(analysis.withConversionTax.agi - analysis.baselineTax.agi, true)}
                </td>
              </tr>
              <tr>
                <td>Enhanced Senior Deduction (2025–2028)</td>
                <td className="text-right num">
                  {formatCurrency(analysis.baselineTax.deductions.enhancedSeniorDeductionAllowed, true)}
                </td>
                <td className="text-right num">
                  {formatCurrency(
                    analysis.withConversionTax.deductions.enhancedSeniorDeductionAllowed,
                    true,
                  )}
                </td>
                <td className={`text-right num ${analysis.seniorDeductionReduction > 0 ? 'text-amber' : ''}`}>
                  {analysis.seniorDeductionReduction > 0
                    ? `−${formatCurrency(analysis.seniorDeductionReduction, true)}`
                    : '$0.00'}
                </td>
              </tr>
              <tr>
                <td>Ordinary Taxable Income</td>
                <td className="text-right num">
                  {formatCurrency(analysis.baselineTax.ordinaryTaxableIncome, true)}
                </td>
                <td className="text-right num">
                  {formatCurrency(analysis.withConversionTax.ordinaryTaxableIncome, true)}
                </td>
                <td className="text-right num">
                  +
                  {formatCurrency(
                    analysis.withConversionTax.ordinaryTaxableIncome -
                      analysis.baselineTax.ordinaryTaxableIncome,
                    true,
                  )}
                </td>
              </tr>
              <tr>
                <td>Ordinary Income Tax</td>
                <td className="text-right num">
                  {formatCurrency(analysis.baselineTax.ordinaryIncomeTax, true)}
                </td>
                <td className="text-right num">
                  {formatCurrency(analysis.withConversionTax.ordinaryIncomeTax, true)}
                </td>
                <td className="text-right num">
                  +{formatCurrency(analysis.ordinaryTaxIncrease, true)}
                </td>
              </tr>
              <tr>
                <td>Preferential Tax (Qualified Dividends &amp; Long-Term Capital Gains)</td>
                <td className="text-right num">
                  {formatCurrency(analysis.baselineTax.preferentialCapitalGainsTax, true)}
                </td>
                <td className="text-right num">
                  {formatCurrency(analysis.withConversionTax.preferentialCapitalGainsTax, true)}
                </td>
                <td className={`text-right num ${analysis.preferentialTaxIncrease > 0 ? 'text-amber' : ''}`}>
                  +{formatCurrency(analysis.preferentialTaxIncrease, true)}
                </td>
              </tr>
              <tr>
                <td>Net Investment Income Tax (3.8% NIIT)</td>
                <td className="text-right num">{formatCurrency(analysis.baselineTax.niitTax, true)}</td>
                <td className="text-right num">
                  {formatCurrency(analysis.withConversionTax.niitTax, true)}
                </td>
                <td className={`text-right num ${analysis.niitTaxIncrease > 0 ? 'text-amber' : ''}`}>
                  +{formatCurrency(analysis.niitTaxIncrease, true)}
                </td>
              </tr>
              <tr className="row-highlight">
                <td>Total Federal Income Tax</td>
                <td className="text-right num">
                  {formatCurrency(analysis.baselineTax.totalFederalTax, true)}
                </td>
                <td className="text-right num">
                  {formatCurrency(analysis.withConversionTax.totalFederalTax, true)}
                </td>
                <td className="text-right num text-blue">
                  +{formatCurrency(analysis.additionalFederalTax, true)}
                </td>
              </tr>
              <tr>
                <td>
                  Annual Household Medicare IRMAA (Premium Year{' '}
                  {analysis.withConversionIrmaa.applicablePremiumYear})
                </td>
                <td className="text-right num">
                  {formatCurrency(analysis.baselineIrmaa.totalIrmaaAnnualHousehold, true)}
                </td>
                <td className="text-right num">
                  {formatCurrency(analysis.withConversionIrmaa.totalIrmaaAnnualHousehold, true)}
                </td>
                <td
                  className={`text-right num ${analysis.additionalAnnualIrmaaHousehold > 0 ? 'text-amber' : ''}`}
                >
                  +{formatCurrency(analysis.additionalAnnualIrmaaHousehold, true)}
                </td>
              </tr>
              <tr className="row-total">
                <td>Combined Federal Tax + Annual IRMAA</td>
                <td className="text-right num">
                  {formatCurrency(
                    analysis.baselineTax.totalFederalTax +
                      analysis.baselineIrmaa.totalIrmaaAnnualHousehold,
                    true,
                  )}
                </td>
                <td className="text-right num">
                  {formatCurrency(
                    analysis.withConversionTax.totalFederalTax +
                      analysis.withConversionIrmaa.totalIrmaaAnnualHousehold,
                    true,
                  )}
                </td>
                <td className="text-right num">
                  +{formatCurrency(analysis.combinedTaxAndIrmaaCost, true)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
