import React, { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Download, Info } from 'lucide-react';
import type {
  ProjectionAssumptions,
  ScenarioId,
  ScenarioSummary,
} from '../../engine/types';
import { exportProjectionCsv } from '../../utils/csv';
import { formatCompactCurrency, formatCurrency } from '../../utils/format';

interface MultiYearPlannerViewProps {
  assumptions: ProjectionAssumptions;
  scenarios: Record<ScenarioId, ScenarioSummary>;
  onAssumptionsChange: (next: ProjectionAssumptions) => void;
}

export const MultiYearPlannerView: React.FC<MultiYearPlannerViewProps> = ({
  assumptions,
  scenarios,
  onAssumptionsChange,
}) => {
  const [selectedScenario, setSelectedScenario] = useState<ScenarioId>('C');
  const active = scenarios[selectedScenario];

  const updatePct = (key: keyof ProjectionAssumptions, pctValue: number) => {
    const clamped = Math.max(0, Math.min(20, Number.isFinite(pctValue) ? pctValue : 0));
    onAssumptionsChange({ ...assumptions, [key]: clamped / 100 });
  };

  const balanceChartData = active.rows.map((r) => ({
    age: r.age,
    year: r.calendarYear,
    traditionalIra: r.endingTraditionalIra,
    rothIra: r.endingRothIra,
    taxable: r.endingTaxable,
  }));

  const incomeChartData = active.rows.map((r) => ({
    age: r.age,
    socialSecurity: r.socialSecurityGross,
    pension: r.pensionAndOtherIncome,
    rmd: r.rmdAmount,
    rothConversion: r.rothConversion,
    spendingDraws: r.iraWithdrawalForSpending + r.taxableWithdrawal + r.rothWithdrawal,
  }));

  return (
    <div className="stack-md">
      <div className="section-header">
        <div>
          <h1 className="section-title">
            Multi-Year Retirement Planner (Ages {assumptions.startAge}–{assumptions.endAge})
          </h1>
          <p className="section-subtitle">
            Projects Traditional IRA, Roth IRA, Taxable investments, RMDs, Roth conversions, federal
            taxes, and 2-year lookback Medicare IRMAA from age {assumptions.startAge} through age{' '}
            {assumptions.endAge}.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-soft-blue btn-sm"
            onClick={() => exportProjectionCsv(active)}
          >
            <Download size={14} /> Export {active.id} CSV
          </button>
        </div>
      </div>

      {/* Official vs Projected Distinction Banner */}
      <div className="alert alert-warning">
        <AlertTriangle size={18} />
        <div>
          <strong>Official Tax Parameters vs. Projected Estimates:</strong> Calendar years{' '}
          <strong>2024–2027</strong> use official IRS tax brackets/deductions and{' '}
          <strong>2025–2027</strong> use official CMS IRMAA tables. All years{' '}
          <strong>2028 and beyond</strong> are <strong>projected estimates</strong> that index
          brackets by your assumed inflation rate and model the scheduled 2029 expiration of the
          2025–2028 enhanced senior deduction under current law (P.L. 119-21).
        </div>
      </div>

      {/* Assumptions & Strategy Controls */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Projection Assumptions &amp; Strategy View</h2>
            <p className="card-desc">
              Adjust return, inflation, spending, and Social Security COLA assumptions—all charts and
              Scenarios A, B, and C recalculate immediately.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {(['A', 'B', 'C'] as ScenarioId[]).map((id) => (
              <button
                key={id}
                type="button"
                className={`btn btn-sm ${selectedScenario === id ? 'btn-primary' : ''}`}
                onClick={() => setSelectedScenario(id)}
              >
                Scenario {id}
              </button>
            ))}
          </div>
        </div>

        <div className="form-grid-3">
          <div className="field">
            <label htmlFor="assump-return">Expected Investment Return (%)</label>
            <div className="input-wrap">
              <input
                id="assump-return"
                type="number"
                min={0}
                max={15}
                step={0.5}
                className="input has-suffix num"
                value={Number((assumptions.investmentReturnRate * 100).toFixed(2))}
                onChange={(e) => updatePct('investmentReturnRate', parseFloat(e.target.value))}
              />
              <span className="input-suffix">%</span>
            </div>
          </div>

          <div className="field">
            <label htmlFor="assump-inflation">Annual Inflation &amp; Tax Indexing (%)</label>
            <div className="input-wrap">
              <input
                id="assump-inflation"
                type="number"
                min={0}
                max={10}
                step={0.25}
                className="input has-suffix num"
                value={Number((assumptions.inflationRate * 100).toFixed(2))}
                onChange={(e) => {
                  const pct = parseFloat(e.target.value);
                  const rate = Math.max(0, Math.min(10, Number.isFinite(pct) ? pct : 0)) / 100;
                  onAssumptionsChange({
                    ...assumptions,
                    inflationRate: rate,
                    taxBracketInflationRate: rate,
                  });
                }}
              />
              <span className="input-suffix">%</span>
            </div>
          </div>

          <div className="field">
            <label htmlFor="assump-spending">Annual Retirement Spending ($ Today)</label>
            <div className="input-wrap">
              <span className="input-prefix">$</span>
              <input
                id="assump-spending"
                type="number"
                min={0}
                step={2500}
                className="input has-prefix num"
                value={assumptions.annualSpending}
                onChange={(e) =>
                  onAssumptionsChange({
                    ...assumptions,
                    annualSpending: Math.max(0, Number(e.target.value) || 0),
                  })
                }
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="assump-cola">Social Security COLA (%)</label>
            <div className="input-wrap">
              <input
                id="assump-cola"
                type="number"
                min={0}
                max={10}
                step={0.25}
                className="input has-suffix num"
                value={Number((assumptions.socialSecurityCola * 100).toFixed(2))}
                onChange={(e) => updatePct('socialSecurityCola', parseFloat(e.target.value))}
              />
              <span className="input-suffix">%</span>
            </div>
          </div>

          <div className="field">
            <label htmlFor="assump-target-bracket">Scenario B/C Target Tax Bracket</label>
            <select
              id="assump-target-bracket"
              className="select"
              value={assumptions.targetBracketRate}
              onChange={(e) =>
                onAssumptionsChange({
                  ...assumptions,
                  targetBracketRate: Number(e.target.value),
                })
              }
            >
              <option value={0.12}>12% Federal Bracket</option>
              <option value={0.22}>22% Federal Bracket</option>
              <option value={0.24}>24% Federal Bracket</option>
              <option value={0.32}>32% Federal Bracket</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="assump-irmaa-cap">Scenario C Max IRMAA Tier</label>
            <select
              id="assump-irmaa-cap"
              className="select"
              value={assumptions.irmaaMaxTierIndex}
              onChange={(e) =>
                onAssumptionsChange({
                  ...assumptions,
                  irmaaMaxTierIndex: Number(e.target.value),
                })
              }
            >
              <option value={0}>Tier 0 — Below 1st Cliff ($0 IRMAA)</option>
              <option value={1}>Tier 1 — Below 2nd Cliff</option>
              <option value={2}>Tier 2 — Below 3rd Cliff</option>
            </select>
          </div>
        </div>
      </section>

      {/* Active Scenario Summary Strip */}
      <div className="grid-4">
        <div className="kpi-card">
          <span className="kpi-label">Active Strategy</span>
          <span className="kpi-value" style={{ fontSize: '1.05rem' }}>
            {active.name}
          </span>
          <span className="kpi-sub">Total Conversions: {formatCurrency(active.totalRothConversions)}</span>
        </div>
        <div className="kpi-card accent-blue">
          <span className="kpi-label">Cumulative Federal Taxes</span>
          <span className="kpi-value num">{formatCurrency(active.totalFederalTaxes)}</span>
          <span className="kpi-sub">Ages {assumptions.startAge}–{assumptions.endAge}</span>
        </div>
        <div className="kpi-card accent-amber">
          <span className="kpi-label">Cumulative IRMAA Costs</span>
          <span className="kpi-value num">{formatCurrency(active.totalIrmaaCosts)}</span>
          <span className="kpi-sub">Part B + Part D surcharges</span>
        </div>
        <div className="kpi-card accent-green">
          <span className="kpi-label">Ending Portfolio (Age {assumptions.endAge})</span>
          <span className="kpi-value num">{formatCurrency(active.endingTotalBalance)}</span>
          <span className="kpi-sub">
            Roth: {formatCompactCurrency(active.endingRothIra)} · Trad IRA:{' '}
            {formatCompactCurrency(active.endingTraditionalIra)}
          </span>
        </div>
      </div>

      {/* Charts 4 & 5 */}
      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Traditional IRA vs. Roth IRA &amp; Taxable Balances</h2>
              <p className="card-desc">
                Ending account balances from age {assumptions.startAge} to {assumptions.endAge} ({active.name})
              </p>
            </div>
          </div>
          <div className="chart-box-tall">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={balanceChartData} margin={{ top: 10, right: 12, left: 6, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ecf5" />
                <XAxis dataKey="age" tick={{ fill: '#435a75', fontSize: 11 }} />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(Number(v))}
                  tick={{ fill: '#435a75', fontSize: 11 }}
                />
                <Tooltip
                  labelFormatter={(age) => `Age ${age}`}
                  formatter={(val: unknown, name: unknown) => [formatCurrency(Number(val)), String(name)]}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="traditionalIra"
                  name="Traditional IRA"
                  stackId="1"
                  stroke="#173a66"
                  fill="#a6c6e8"
                />
                <Area
                  type="monotone"
                  dataKey="rothIra"
                  name="Roth IRA (Tax-Free)"
                  stackId="1"
                  stroke="#166544"
                  fill="#8cd3b3"
                />
                <Area
                  type="monotone"
                  dataKey="taxable"
                  name="Taxable Brokerage"
                  stackId="1"
                  stroke="#435a75"
                  fill="#d5e1ee"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Annual Retirement Income &amp; Conversions</h2>
              <p className="card-desc">
                Yearly cash flow sources, mandatory RMDs, and proactive Roth conversions
              </p>
            </div>
          </div>
          <div className="chart-box-tall">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={incomeChartData} margin={{ top: 10, right: 12, left: 6, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ecf5" />
                <XAxis dataKey="age" tick={{ fill: '#435a75', fontSize: 11 }} />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(Number(v))}
                  tick={{ fill: '#435a75', fontSize: 11 }}
                />
                <Tooltip
                  labelFormatter={(age) => `Age ${age}`}
                  formatter={(val: unknown, name: unknown) => [formatCurrency(Number(val)), String(name)]}
                />
                <Legend />
                <Bar dataKey="socialSecurity" name="Social Security" stackId="i" fill="#2563a6" />
                <Bar dataKey="pension" name="Pension / Other" stackId="i" fill="#63a1db" />
                <Bar dataKey="rmd" name="Mandatory RMD" stackId="i" fill="#0f294a" />
                <Bar dataKey="rothConversion" name="Roth Conversion" stackId="i" fill="#1e7e56" />
                <Bar dataKey="spendingDraws" name="Additional Portfolio Draws" stackId="i" fill="#9fb5cc" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Full Year-by-Year Schedule Table */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Year-by-Year Projection Schedule ({active.name})</h2>
            <p className="card-desc">
              Official IRS/CMS years are marked green; inflation-indexed projected years are marked amber.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="badge badge-official">Official Rules</span>
            <span className="badge badge-projected">Projected Estimate</span>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Year</th>
                <th>Age</th>
                <th>Tax Rules</th>
                <th className="text-right">Trad. IRA End</th>
                <th className="text-right">Roth IRA End</th>
                <th className="text-right">RMD</th>
                <th className="text-right">Roth Conv.</th>
                <th className="text-right">Federal Tax</th>
                <th className="text-right">IRMAA</th>
                <th className="text-right">Ending Total</th>
              </tr>
            </thead>
            <tbody>
              {active.rows.map((row) => (
                <tr key={row.age}>
                  <td className="num">{row.calendarYear}</td>
                  <td className="num">{row.age}</td>
                  <td>
                    <span
                      className={`badge ${
                        row.taxRuleStatus === 'official' ? 'badge-official' : 'badge-projected'
                      }`}
                    >
                      {row.taxRuleStatus === 'official' ? 'Official' : 'Projected'}
                    </span>
                  </td>
                  <td className="text-right num">{formatCurrency(row.endingTraditionalIra)}</td>
                  <td className="text-right num text-green">{formatCurrency(row.endingRothIra)}</td>
                  <td className="text-right num">{formatCurrency(row.rmdAmount)}</td>
                  <td className="text-right num text-blue">{formatCurrency(row.rothConversion)}</td>
                  <td className="text-right num">{formatCurrency(row.federalTax)}</td>
                  <td className="text-right num text-amber">{formatCurrency(row.irmaaAnnualCost)}</td>
                  <td className="text-right num">
                    <strong>{formatCurrency(row.endingTotalBalance)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="alert alert-info" style={{ marginTop: '1rem' }}>
          <Info size={16} />
          <div>
            <strong>Projection Methodology:</strong> Spending shortfalls after Social Security,
            pensions, passive yields, and RMDs are drawn from Taxable brokerage first, then
            Traditional IRA, then Roth IRA. Federal taxes and IRMAA surcharges are paid from
            available cash flow/taxable assets first to preserve tax-advantaged compounding.
          </div>
        </div>
      </section>
    </div>
  );
};
