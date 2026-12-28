import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ExternalLink, Info, ShieldCheck } from 'lucide-react';
import { SSA_IRMAA_SOURCE } from '../../data/irmaa';
import type { IrmaaResult, PersonalProfile } from '../../engine/types';
import { formatCompactCurrency, formatCurrency, formatFilingStatusLabel } from '../../utils/format';

interface IrmaaViewProps {
  profile: PersonalProfile;
  irmaa: IrmaaResult;
}

export const IrmaaView: React.FC<IrmaaViewProps> = ({ profile, irmaa }) => {
  const chartData = irmaa.tiersForDisplay.map((t) => ({
    tier: t.label.replace('IRMAA ', '').replace('Standard (No IRMAA)', 'Standard'),
    annualHousehold: Math.round(t.annualIrmaaHousehold),
    threshold: Number.isFinite(t.max) ? `≤ ${formatCompactCurrency(t.max)}` : `≥ ${formatCompactCurrency(t.min)}`,
    isCurrent: t.isCurrent,
  }));

  return (
    <div className="stack-md">
      <div className="section-header">
        <div>
          <h1 className="section-title">Medicare IRMAA Calculator (Part B &amp; Part D)</h1>
          <p className="section-subtitle">
            2-Year Income Lookback Rule: Your <strong>{irmaa.taxYear}</strong> Modified Adjusted Gross
            Income determines Medicare Part B &amp; Part D IRMAA surcharges for Premium Year{' '}
            <strong>{irmaa.applicablePremiumYear}</strong>.
          </p>
        </div>
        {irmaa.status === 'official' ? (
          <span className="badge badge-official">
            <ShieldCheck size={14} /> Official CMS {irmaa.applicablePremiumYear} Table
          </span>
        ) : (
          <span className="badge badge-unannounced">
            <AlertTriangle size={14} /> {irmaa.applicablePremiumYear} CMS Table Not Yet Released
          </span>
        )}
      </div>

      {/* Official vs Unannounced Status Banner */}
      <div className={`alert ${irmaa.status === 'official' ? 'alert-success' : 'alert-warning'}`}>
        {irmaa.status === 'official' ? <Info size={18} /> : <AlertTriangle size={18} />}
        <div>
          <strong>
            {irmaa.status === 'official'
              ? `Official CMS ${irmaa.applicablePremiumYear} Determination:`
              : `Official CMS ${irmaa.applicablePremiumYear} Schedule Pending:`}
          </strong>{' '}
          {irmaa.statusNote}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid-4">
        <div className="kpi-card">
          <span className="kpi-label">IRMAA MAGI ({irmaa.taxYear})</span>
          <span className="kpi-value num">{formatCurrency(irmaa.irmaaMagi)}</span>
          <span className="kpi-sub">AGI + Tax-Exempt Interest</span>
        </div>
        <div className="kpi-card accent-blue">
          <span className="kpi-label">Part B Monthly (Per Person)</span>
          <span className="kpi-value num">{formatCurrency(irmaa.partBTotalMonthlyPerPerson, true)}</span>
          <span className="kpi-sub">
            {formatCurrency(irmaa.partBStandardMonthlyPerPerson, true)} base +{' '}
            {formatCurrency(irmaa.partBIrmaaMonthlyPerPerson, true)} IRMAA
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Part D IRMAA (Per Person)</span>
          <span className="kpi-value num">
            +{formatCurrency(irmaa.partDIrmaaMonthlyPerPerson, true)}/mo
          </span>
          <span className="kpi-sub">Paid in addition to Part D plan premium</span>
        </div>
        <div className={`kpi-card ${irmaa.tierIndex > 0 ? 'accent-amber' : 'accent-green'}`}>
          <span className="kpi-label">
            Annual IRMAA Surcharge ({irmaa.beneficiaryCount === 2 ? '2 Spouses' : '1 Person'})
          </span>
          <span className="kpi-value num">{formatCurrency(irmaa.totalIrmaaAnnualHousehold, true)}</span>
          <span className="kpi-sub">
            {irmaa.distanceToNextCliff !== null
              ? `${formatCurrency(irmaa.distanceToNextCliff)} below next cliff`
              : 'Top IRMAA tier reached'}
          </span>
        </div>
      </div>

      <div className="grid-2">
        {/* Official CMS Tier Table */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                {irmaa.status === 'official'
                  ? `Official ${irmaa.applicablePremiumYear} CMS IRMAA Schedule`
                  : `Reference Baseline (${irmaa.referenceYearUsed} Official CMS Table)`}
              </h2>
              <p className="card-desc">
                Filing status: {formatFilingStatusLabel(profile.filingStatus)}
                {profile.filingStatus === 'mfs' && profile.mfsLivedWithSpouse
                  ? ' (Lived with spouse — 3-tier compressed schedule)'
                  : ''}
              </p>
            </div>
            <span className="badge badge-blue">{irmaa.tierLabel}</span>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tier</th>
                  <th>MAGI Range</th>
                  <th className="text-right">Part B/mo</th>
                  <th className="text-right">Part D/mo</th>
                  <th className="text-right">Annual Total</th>
                </tr>
              </thead>
              <tbody>
                {irmaa.tiersForDisplay.map((t, idx) => {
                  const isSecondToLast = idx === irmaa.tiersForDisplay.length - 2;
                  const isLast = idx === irmaa.tiersForDisplay.length - 1;
                  const rangeStr =
                    idx === 0
                      ? `≤ ${formatCurrency(t.max)}`
                      : isLast
                        ? `≥ ${formatCurrency(t.min)}`
                        : isSecondToLast
                          ? `> ${formatCurrency(t.min)} to < ${formatCurrency(t.max)}`
                          : `> ${formatCurrency(t.min)} to ≤ ${formatCurrency(t.max)}`;
                  return (
                    <tr key={t.tierIndex} className={t.isCurrent ? 'row-highlight' : ''}>
                      <td>
                        {t.label}{' '}
                        {t.isCurrent && (
                          <span className="badge badge-blue" style={{ marginLeft: '0.25rem' }}>
                            You
                          </span>
                        )}
                      </td>
                      <td className="num">{rangeStr}</td>
                      <td className="text-right num">{formatCurrency(t.partBIrmaaMonthly, true)}</td>
                      <td className="text-right num">{formatCurrency(t.partDIrmaaMonthly, true)}</td>
                      <td className="text-right num">{formatCurrency(t.annualIrmaaHousehold, true)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {irmaa.nextThresholdMagi !== null && irmaa.nextTierAnnualHouseholdIncrease !== null && (
            <div className="alert alert-info" style={{ marginTop: '1rem' }}>
              <Info size={16} />
              <div>
                <strong>Cliff Warning:</strong> Exceeding{' '}
                <strong>{formatCurrency(irmaa.nextThresholdMagi)}</strong> MAGI by even $1 adds{' '}
                <strong>{formatCurrency(irmaa.nextTierAnnualHouseholdIncrease, true)}/year</strong> in
                household Medicare premiums for the entire {irmaa.applicablePremiumYear} calendar year.
              </div>
            </div>
          )}
        </section>

        {/* Chart 3: IRMAA Thresholds & Annual Surcharge */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Annual Household IRMAA Surcharge by Tier</h2>
              <p className="card-desc">
                Highlighted bar marks your active tier based on {formatCurrency(irmaa.irmaaMagi)} MAGI
              </p>
            </div>
          </div>

          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: 6, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4ecf5" />
                <XAxis dataKey="tier" tick={{ fill: '#435a75', fontSize: 11 }} />
                <YAxis
                  tickFormatter={(v) => formatCompactCurrency(Number(v))}
                  tick={{ fill: '#435a75', fontSize: 11 }}
                />
                <Tooltip
                  formatter={(value: unknown) => [
                    formatCurrency(Number(value), true),
                    'Annual Household IRMAA',
                  ]}
                />
                <Bar dataKey="annualHousehold" name="Annual Household IRMAA" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.isCurrent ? '#0f294a' : '#8cb8e8'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <hr className="divider" />

          <div className="stack-sm" style={{ fontSize: '0.82rem' }}>
            <div>
              <strong>Official CMS Source:</strong> {irmaa.source.title} (Published{' '}
              {irmaa.source.publishedDate}) —{' '}
              <a href={irmaa.source.url} target="_blank" rel="noreferrer">
                CMS Fact Sheet <ExternalLink size={12} style={{ verticalAlign: 'middle' }} />
              </a>
            </div>
            <div>
              <strong>Life-Changing Event Appeal (Form SSA-44):</strong> If your income dropped due to
              work stoppage, work reduction, marriage, divorce, or death of a spouse, you may request a
              more recent tax year via{' '}
              <a href={SSA_IRMAA_SOURCE.url} target="_blank" rel="noreferrer">
                SSA Medicare Premiums <ExternalLink size={12} style={{ verticalAlign: 'middle' }} />
              </a>
              .
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
