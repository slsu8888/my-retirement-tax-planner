import React, { useMemo } from 'react';
import {
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
} from 'recharts';
import { AlertTriangle, Sliders, Sparkles } from 'lucide-react';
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
      profile.traditionalIraBalance > 0 ? Math.ceil(profile.traditionalIraBalance / 10000) * 10000 : 250000,
    ),
  );

  const analysis = useMemo(
    () => analyzeRothConversion(profile, income, proposedConversion),
    [profile, income, proposedConversion],
  );

  // Build Roth Conversion Impact curve across 20 steps from $0 to maxSlider
  const impactCurve = useMemo(() => {
    const steps = 20;
    const stepSize = Math.max(2500, Math.round(maxSlider / steps / 1000) * 1000);
    const points: Array<{
      conversion: number;
      additionalTax: number;
      irmaaIncrease: number;
      effectiveMarginalRatePct: number;
    }> = [];

    for (let amt = 0; amt <= maxSlider; amt += stepSize) {
      const res = analyzeRothConversion(profile, income, amt);
      points.push({
        conversion: amt,
        additionalTax: Math.round(res.additionalFederalTax),
        irmaaIncrease: Math.round(res.additionalAnnualIrmaaHousehold),
        effectiveMarginalRatePct: Number((res.effectiveMarginalConversionRate * 100).toFixed(2)),
      });
    }
    return points;
  }, [profile, income, maxSlider]);

  return (
    <div className="stack-md">
      <div className="section-header">
        <div>
          <h1 className="section-title">Roth Conversion Planner ({profile.taxYear})</h1>
          <p className="section-subtitle">
            Model a proposed Traditional-to-Roth IRA conversion and compare No Conversion vs.
            Proposed Conversion—capturing federal tax brackets, Social Security tax phase-ins,
            senior deduction phase-outs, and 2-year lookback Medicare IRMAA cliffs.
          </p>
        </div>
        <span className="badge badge-blue">
          <Sliders size={13} /> Interactive Modeling
        </span>
      </div>

      {/* Interactive Slider Control Panel */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Proposed Roth Conversion Amount</h2>
            <p className="card-desc">
              Drag the slider or use smart targets to fill your current bracket or stay below the next IRMAA cliff.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              id="btn-fill-bracket"
              className="btn btn-soft-blue btn-sm"
              onClick={() => onProposedConversionChange(analysis.recommendedBracketFillAmount)}
            >
              <Sparkles size={14} /> Fill {formatPercent(analysis.baselineTax.marginalOrdinaryRate, 0)} Bracket (
              {formatCurrency(analysis.recommendedBracketFillAmount)})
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
            <label htmlFor="roth-conv-input">Conversion Amount ($)</label>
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
              Available Traditional IRA balance: {formatCurrency(profile.traditionalIraBalance)}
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

        {analysis.triggersIrmaaJump && (
          <div className="alert alert-warning" style={{ marginTop: '1rem' }}>
            <AlertTriangle size={18} />
            <div>
              <strong>IRMAA Cliff Triggered ({analysis.withConversionIrmaa.applicablePremiumYear}):</strong>{' '}
              Converting {formatCurrency(proposedConversion)} raises IRMAA MAGI from{' '}
              <strong>{formatCurrency(analysis.baselineIrmaa.irmaaMagi)}</strong> ({analysis.baselineIrmaa.tierLabel})
              to <strong>{formatCurrency(analysis.withConversionIrmaa.irmaaMagi)}</strong> (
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

      {/* KPI Row */}
      <div className="grid-4">
        <div className="kpi-card accent-blue">
          <span className="kpi-label">Additional Federal Tax</span>
          <span className="kpi-value num">{formatCurrency(analysis.additionalFederalTax)}</span>
          <span className="kpi-sub">
            Eff. marginal tax cost: {formatPercent(analysis.effectiveMarginalConversionRate, 2)}
          </span>
        </div>
        <div className="kpi-card accent-amber">
          <span className="kpi-label">Potential IRMAA Impact</span>
          <span className="kpi-value num">
            +{formatCurrency(analysis.additionalAnnualIrmaaHousehold)}/yr
          </span>
          <span className="kpi-sub">
            Premium Yr {analysis.withConversionIrmaa.applicablePremiumYear} (
            {analysis.withConversionIrmaa.status === 'official' ? 'Official CMS' : '2027 Ref.'})
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Combined Tax + 1-Yr IRMAA</span>
          <span className="kpi-value num">{formatCurrency(analysis.combinedTaxAndIrmaaCost)}</span>
          <span className="kpi-sub">
            All-in conversion cost: {formatPercent(analysis.combinedEffectiveRate, 2)}
          </span>
        </div>
        <div className="kpi-card accent-green">
          <span className="kpi-label">Remaining Bracket Capacity</span>
          <span className="kpi-value num">
            {Number.isFinite(analysis.remainingCurrentBracketCapacityAfter)
              ? formatCurrency(analysis.remainingCurrentBracketCapacityAfter)
              : 'Top Bracket'}
          </span>
          <span className="kpi-sub">
            Post-conversion bracket: {formatPercent(analysis.withConversionTax.marginalOrdinaryRate, 0)}
          </span>
        </div>
      </div>

      {/* Comparison Table & Chart 2 */}
      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Side-by-Side Comparison: No Conversion vs. Proposed</h2>
              <p className="card-desc">
                Includes indirect effects (Social Security taxability &amp; senior deduction phase-out)
              </p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th className="text-right">No Conversion ($0)</th>
                  <th className="text-right">Proposed ({formatCompactCurrency(proposedConversion)})</th>
                  <th className="text-right">Difference</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Adjusted Gross Income (AGI)</td>
                  <td className="text-right num">{formatCurrency(analysis.baselineTax.agi)}</td>
                  <td className="text-right num">{formatCurrency(analysis.withConversionTax.agi)}</td>
                  <td className="text-right num">
                    +{formatCurrency(analysis.withConversionTax.agi - analysis.baselineTax.agi)}
                  </td>
                </tr>
                <tr>
                  <td>Taxable Social Security</td>
                  <td className="text-right num">
                    {formatCurrency(analysis.baselineTax.socialSecurity.taxableAmount)}
                  </td>
                  <td className="text-right num">
                    {formatCurrency(analysis.withConversionTax.socialSecurity.taxableAmount)}
                  </td>
                  <td className="text-right num">
                    +{formatCurrency(analysis.socialSecurityTaxIncrease)}
                  </td>
                </tr>
                <tr>
                  <td>Enhanced Senior Deduction</td>
                  <td className="text-right num">
                    {formatCurrency(analysis.baselineTax.deductions.enhancedSeniorDeductionAllowed)}
                  </td>
                  <td className="text-right num">
                    {formatCurrency(analysis.withConversionTax.deductions.enhancedSeniorDeductionAllowed)}
                  </td>
                  <td className="text-right num">
                    {analysis.seniorDeductionReduction > 0
                      ? `−${formatCurrency(analysis.seniorDeductionReduction)}`
                      : '$0'}
                  </td>
                </tr>
                <tr>
                  <td>Taxable Income</td>
                  <td className="text-right num">{formatCurrency(analysis.baselineTax.taxableIncome)}</td>
                  <td className="text-right num">
                    {formatCurrency(analysis.withConversionTax.taxableIncome)}
                  </td>
                  <td className="text-right num">
                    +
                    {formatCurrency(
                      analysis.withConversionTax.taxableIncome - analysis.baselineTax.taxableIncome,
                    )}
                  </td>
                </tr>
                <tr>
                  <td>Marginal Ordinary Bracket</td>
                  <td className="text-right num">
                    {formatPercent(analysis.baselineTax.marginalOrdinaryRate, 0)}
                  </td>
                  <td className="text-right num">
                    {formatPercent(analysis.withConversionTax.marginalOrdinaryRate, 0)}
                  </td>
                  <td className="text-right num">
                    {analysis.withConversionTax.marginalOrdinaryRate >
                    analysis.baselineTax.marginalOrdinaryRate
                      ? `+${formatPercent(
                          analysis.withConversionTax.marginalOrdinaryRate -
                            analysis.baselineTax.marginalOrdinaryRate,
                          0,
                        )}`
                      : 'Same'}
                  </td>
                </tr>
                <tr className="row-highlight">
                  <td>Total Federal Income Tax</td>
                  <td className="text-right num">{formatCurrency(analysis.baselineTax.totalFederalTax)}</td>
                  <td className="text-right num">
                    {formatCurrency(analysis.withConversionTax.totalFederalTax)}
                  </td>
                  <td className="text-right num text-blue">
                    +{formatCurrency(analysis.additionalFederalTax)}
                  </td>
                </tr>
                <tr>
                  <td>IRMAA MAGI</td>
                  <td className="text-right num">{formatCurrency(analysis.baselineIrmaa.irmaaMagi)}</td>
                  <td className="text-right num">
                    {formatCurrency(analysis.withConversionIrmaa.irmaaMagi)}
                  </td>
                  <td className="text-right num">
                    +
                    {formatCurrency(
                      analysis.withConversionIrmaa.irmaaMagi - analysis.baselineIrmaa.irmaaMagi,
                    )}
                  </td>
                </tr>
                <tr>
                  <td>Annual Household IRMAA</td>
                  <td className="text-right num">
                    {formatCurrency(analysis.baselineIrmaa.totalIrmaaAnnualHousehold)}
                  </td>
                  <td className="text-right num">
                    {formatCurrency(analysis.withConversionIrmaa.totalIrmaaAnnualHousehold)}
                  </td>
                  <td className="text-right num text-amber">
                    +{formatCurrency(analysis.additionalAnnualIrmaaHousehold)}
                  </td>
                </tr>
                <tr className="row-total">
                  <td>Combined Federal Tax + Annual IRMAA</td>
                  <td className="text-right num">
                    {formatCurrency(
                      analysis.baselineTax.totalFederalTax +
                        analysis.baselineIrmaa.totalIrmaaAnnualHousehold,
                    )}
                  </td>
                  <td className="text-right num">
                    {formatCurrency(
                      analysis.withConversionTax.totalFederalTax +
                        analysis.withConversionIrmaa.totalIrmaaAnnualHousehold,
                    )}
                  </td>
                  <td className="text-right num">
                    +{formatCurrency(analysis.combinedTaxAndIrmaaCost)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Chart 2: Roth Conversion Impact Curve */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Roth Conversion Tax &amp; IRMAA Cost Curve</h2>
              <p className="card-desc">
                Additional federal tax, IRMAA jumps, and effective marginal conversion rate across conversion sizes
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
                  tick={{ fill: '#1e7e56', fontSize: 11 }}
                />
                <Tooltip
                  labelFormatter={(v) => `Conversion: ${formatCurrency(Number(v))}`}
                  formatter={(value: unknown, name: unknown) => {
                    if (name === 'Effective Tax Rate (%)') return [`${Number(value).toFixed(2)}%`, String(name)];
                    return [formatCurrency(Number(value)), String(name)];
                  }}
                />
                <Legend />
                <Bar yAxisId="left" dataKey="additionalTax" name="Additional Federal Tax" stackId="c" fill="#2563a6" />
                <Bar yAxisId="left" dataKey="irmaaIncrease" name="Annual IRMAA Jump" stackId="c" fill="#d97706" />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="effectiveMarginalRatePct"
                  name="Effective Tax Rate (%)"
                  stroke="#166544"
                  strokeWidth={2.5}
                  dot={false}
                />
                {proposedConversion > 0 && proposedConversion <= maxSlider && (
                  <ReferenceLine
                    x={Math.round(proposedConversion / 1000) * 1000}
                    yAxisId="left"
                    stroke="#0f294a"
                    strokeDasharray="4 4"
                    label={{ value: 'Proposed', position: 'top', fill: '#0f294a', fontSize: 11 }}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
};
