import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Info } from 'lucide-react';
import type { ProjectionAssumptions, ScenarioId, ScenarioSummary } from '../../engine/types';
import { formatCompactCurrency, formatCurrency } from '../../utils/format';

interface ScenarioComparisonViewProps {
  assumptions: ProjectionAssumptions;
  scenarios: Record<ScenarioId, ScenarioSummary>;
}

export const ScenarioComparisonView: React.FC<ScenarioComparisonViewProps> = ({
  assumptions,
  scenarios,
}) => {
  const list: ScenarioSummary[] = [scenarios.A, scenarios.B, scenarios.C];

  const lowestCostScenario = [...list].sort(
    (a, b) => a.totalCombinedCosts - b.totalCombinedCosts,
  )[0];
  const highestWealthScenario = [...list].sort(
    (a, b) => b.endingTotalBalance - a.endingTotalBalance,
  )[0];

  // Chart 6: Cumulative Taxes + IRMAA over ages 70..95 across A, B, C
  const cumulativeChartData = scenarios.A.rows.map((rowA, idx) => {
    const rowB = scenarios.B.rows[idx];
    const rowC = scenarios.C.rows[idx];
    return {
      age: rowA.age,
      cumTaxA: rowA.cumulativeFederalTax + rowA.cumulativeIrmaaCost,
      cumTaxB: (rowB?.cumulativeFederalTax ?? 0) + (rowB?.cumulativeIrmaaCost ?? 0),
      cumTaxC: (rowC?.cumulativeFederalTax ?? 0) + (rowC?.cumulativeIrmaaCost ?? 0),
      annualTaxA: rowA.federalTax + rowA.irmaaAnnualCost,
      annualTaxB: (rowB?.federalTax ?? 0) + (rowB?.irmaaAnnualCost ?? 0),
      annualTaxC: (rowC?.federalTax ?? 0) + (rowC?.irmaaAnnualCost ?? 0),
    };
  });

  return (
    <div className="stack-md">
      <div className="section-header">
        <div>
          <h1 className="section-title">Scenario Comparison (A vs. B vs. C)</h1>
          <p className="section-subtitle">
            Side-by-side lifetime comparison from age {assumptions.startAge} to {assumptions.endAge}:
            No Roth Conversion (A), Fill {(assumptions.targetBracketRate * 100).toFixed(0)}% Bracket (B),
            and IRMAA-Aware Conversion Strategy (C).
          </p>
        </div>
        <span className="badge badge-projected">Includes 2028+ Projected Estimates</span>
      </div>

      {/* Key Comparison Takeaways */}
      <div className="grid-2">
        <div className="alert alert-success">
          <Award size={18} />
          <div>
            <strong>Lowest Cumulative Tax + IRMAA Cost:</strong> {lowestCostScenario.name} at{' '}
            <strong>{formatCurrency(lowestCostScenario.totalCombinedCosts)}</strong> total lifetime
            federal tax &amp; Medicare IRMAA surcharges (saving{' '}
            <strong>
              {formatCurrency(
                Math.max(0, scenarios.A.totalCombinedCosts - lowestCostScenario.totalCombinedCosts),
              )}
            </strong>{' '}
            vs. No Conversion).
          </div>
        </div>
        <div className="alert alert-info">
          <Info size={18} />
          <div>
            <strong>Highest Ending Portfolio at Age {assumptions.endAge}:</strong>{' '}
            {highestWealthScenario.name} at{' '}
            <strong>{formatCurrency(highestWealthScenario.endingTotalBalance)}</strong> (including{' '}
            <strong>{formatCurrency(highestWealthScenario.endingRothIra)}</strong> in tax-free Roth IRA
            assets).
          </div>
        </div>
      </div>

      {/* Scenario Cards */}
      <div className="grid-3">
        {list.map((s) => {
          const isBestCost = s.id === lowestCostScenario.id;
          return (
            <section
              key={s.id}
              className="card"
              style={{
                borderColor: isBestCost ? '#9fd8bc' : undefined,
                background: isBestCost
                  ? 'linear-gradient(180deg, #ffffff 0%, #f5fbf8 100%)'
                  : undefined,
              }}
            >
              <div className="card-header">
                <div>
                  <h2 className="card-title">{s.name}</h2>
                  <p className="card-desc">{s.description}</p>
                </div>
                {isBestCost && <span className="badge badge-official">Lowest Tax</span>}
              </div>

              <div className="stack-sm" style={{ fontSize: '0.86rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Total Roth Conversions</span>
                  <strong className="num text-blue">{formatCurrency(s.totalRothConversions)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Cumulative Federal Taxes</span>
                  <strong className="num">{formatCurrency(s.totalFederalTaxes)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Cumulative IRMAA Costs</span>
                  <strong className="num text-amber">{formatCurrency(s.totalIrmaaCosts)}</strong>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    paddingTop: '0.45rem',
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  <span>
                    <strong>Total Taxes + IRMAA</strong>
                  </span>
                  <strong className="num">{formatCurrency(s.totalCombinedCosts)}</strong>
                </div>
                <hr className="divider" style={{ margin: '0.35rem 0' }} />
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Ending Traditional IRA</span>
                  <span className="num">{formatCurrency(s.endingTraditionalIra)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Ending Roth IRA (Tax-Free)</span>
                  <strong className="num text-green">{formatCurrency(s.endingRothIra)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="text-muted">Ending Taxable Brokerage</span>
                  <span className="num">{formatCurrency(s.endingTaxable)}</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    paddingTop: '0.45rem',
                    borderTop: '1px solid var(--border-subtle)',
                  }}
                >
                  <span>
                    <strong>Ending Total Portfolio</strong>
                  </span>
                  <strong className="num">{formatCurrency(s.endingTotalBalance)}</strong>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Chart 6: Cumulative Taxes & IRMAA + Annual Taxes */}
      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Cumulative Federal Taxes &amp; IRMAA (Scenarios A, B, C)</h2>
              <p className="card-desc">
                Running sum of federal income taxes plus household Medicare IRMAA surcharges
              </p>
            </div>
          </div>
          <div className="chart-box-tall">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cumulativeChartData} margin={{ top: 10, right: 16, left: 6, bottom: 5 }}>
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
                <Line
                  type="monotone"
                  dataKey="cumTaxA"
                  name="Scenario A (No Conversion)"
                  stroke="#64748b"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="cumTaxB"
                  name={`Scenario B (Fill ${(assumptions.targetBracketRate * 100).toFixed(0)}%)`}
                  stroke="#2563a6"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="cumTaxC"
                  name="Scenario C (IRMAA-Aware)"
                  stroke="#166544"
                  strokeWidth={2.75}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Annual Taxes + IRMAA by Age</h2>
              <p className="card-desc">
                Shows upfront conversion taxes in early retirement vs. reduced RMD tax spikes later
              </p>
            </div>
          </div>
          <div className="chart-box-tall">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cumulativeChartData} margin={{ top: 10, right: 16, left: 6, bottom: 5 }}>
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
                <Bar dataKey="annualTaxA" name="Scenario A" fill="#94a3b8" />
                <Bar dataKey="annualTaxB" name="Scenario B" fill="#3b82c4" />
                <Bar dataKey="annualTaxC" name="Scenario C" fill="#2e9a6c" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </div>
  );
};
