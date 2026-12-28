import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, Info } from 'lucide-react';
import { calculateRmd } from '../../engine/rmd';
import type { PersonalProfile, RmdResult } from '../../engine/types';
import { formatCurrency, formatPercent } from '../../utils/format';

interface RmdViewProps {
  profile: PersonalProfile;
  rmd: RmdResult;
  onProfileChange: (next: PersonalProfile) => void;
}

export const RmdView: React.FC<RmdViewProps> = ({ profile, rmd, onProfileChange }) => {
  const isMarried = profile.filingStatus === 'mfj' || profile.filingStatus === 'mfs';

  // Next 10-year RMD preview using flat balance illustration to display IRS divisor progression
  const schedulePreview = useMemo(() => {
    const startPreviewAge = Math.max(profile.taxpayerAge, Math.ceil(rmd.rmdStartAge));
    const rows = [];
    for (let offset = 0; offset < 10; offset++) {
      const age = startPreviewAge + offset;
      const year = profile.taxYear + (age - profile.taxpayerAge);
      const spouseAge = profile.spouseAge + (age - profile.taxpayerAge);
      const res = calculateRmd({
        taxYear: year,
        ownerAge: age,
        priorYearEndBalance: profile.priorYearEndIraBalance,
        spouseIsSoleBeneficiary: profile.spouseIsSoleBeneficiary,
        spouseAge,
        isMarried,
      });
      rows.push({ year, age, spouseAge, res });
    }
    return rows;
  }, [profile, rmd.rmdStartAge, isMarried]);

  return (
    <div className="stack-md">
      <div className="section-header">
        <div>
          <h1 className="section-title">Required Minimum Distribution (RMD) Calculator</h1>
          <p className="section-subtitle">
            Calculates Traditional IRA RMDs using official IRS Publication 590-B life expectancy
            tables (effective 2022–present) and SECURE 2.0 Act starting age rules.
          </p>
        </div>
        <span className="badge badge-official">IRS Pub. 590-B · SECURE 2.0</span>
      </div>

      {/* KPI Row */}
      <div className="grid-4">
        <div className="kpi-card">
          <span className="kpi-label">RMD Starting Age</span>
          <span className="kpi-value num">Age {rmd.rmdStartAge}</span>
          <span className="kpi-sub">Est. birth year {rmd.birthYear}</span>
        </div>
        <div className="kpi-card accent-blue">
          <span className="kpi-label">{profile.taxYear} Estimated RMD</span>
          <span className="kpi-value num">
            {rmd.isRmdRequired ? formatCurrency(rmd.rmdAmount, true) : '$0.00'}
          </span>
          <span className="kpi-sub">
            {rmd.isRmdRequired
              ? `${formatPercent(rmd.rmdPercentage, 2)} of prior year-end IRA`
              : `Starts in ${profile.taxYear + Math.ceil(rmd.rmdStartAge - profile.taxpayerAge)}`}
          </span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">IRS Distribution Period</span>
          <span className="kpi-value num">
            {rmd.distributionPeriod ? `${rmd.distributionPeriod.toFixed(1)} yrs` : 'N/A'}
          </span>
          <span className="kpi-sub">{rmd.tableUsed}</span>
        </div>
        <div className="kpi-card accent-green">
          <span className="kpi-label">Roth IRA Lifetime RMD</span>
          <span className="kpi-value num">$0</span>
          <span className="kpi-sub">Original Roth IRA owners have no lifetime RMDs</span>
        </div>
      </div>

      {rmd.unsupportedReason && (
        <div className="alert alert-warning" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>Table II Lookup Outside Embedded Matrix:</strong> {rmd.unsupportedReason}
          </div>
        </div>
      )}

      <div className="grid-2">
        {/* RMD Inputs & Beneficiary Rule Controls */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">RMD Parameters &amp; Spouse Exception</h2>
              <p className="card-desc">
                Adjust prior year-end balance or beneficiary settings to compare Table III vs. Table II
              </p>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="rmd-prior-bal">Prior Dec 31 Traditional IRA Balance</label>
              <div className="input-wrap">
                <span className="input-prefix">$</span>
                <input
                  id="rmd-prior-bal"
                  type="number"
                  min={0}
                  step={5000}
                  className="input has-prefix num"
                  value={profile.priorYearEndIraBalance}
                  onChange={(e) =>
                    onProfileChange({
                      ...profile,
                      priorYearEndIraBalance: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                />
              </div>
              <span className="field-hint">
                IRS requires using Dec 31, {profile.taxYear - 1} fair market value.
              </span>
            </div>

            <div className="field">
              <label htmlFor="rmd-owner-age">IRA Owner Age (in {profile.taxYear})</label>
              <input
                id="rmd-owner-age"
                type="number"
                min={50}
                max={115}
                className="input num"
                value={profile.taxpayerAge}
                onChange={(e) =>
                  onProfileChange({
                    ...profile,
                    taxpayerAge: Math.max(18, Math.min(115, Number(e.target.value) || 73)),
                  })
                }
              />
            </div>

            {isMarried && (
              <>
                <div className="field">
                  <label htmlFor="rmd-spouse-age">Spouse Age (in {profile.taxYear})</label>
                  <input
                    id="rmd-spouse-age"
                    type="number"
                    min={18}
                    max={115}
                    className="input num"
                    value={profile.spouseAge}
                    onChange={(e) =>
                      onProfileChange({
                        ...profile,
                        spouseAge: Math.max(18, Math.min(115, Number(e.target.value) || 65)),
                      })
                    }
                  />
                </div>
                <div className="field" style={{ justifyContent: 'center' }}>
                  <label className="checkbox-row">
                    <input
                      id="rmd-spouse-sole"
                      type="checkbox"
                      checked={profile.spouseIsSoleBeneficiary}
                      onChange={(e) =>
                        onProfileChange({
                          ...profile,
                          spouseIsSoleBeneficiary: e.target.checked,
                        })
                      }
                    />
                    <span>Spouse is sole primary IRA beneficiary for full year</span>
                  </label>
                  <span className="field-hint">
                    Age difference: {profile.taxpayerAge - profile.spouseAge} yrs (must be &gt; 10 yrs for Table II)
                  </span>
                </div>
              </>
            )}
          </div>

          <hr className="divider" />

          <div className="stack-sm">
            <div className="alert alert-info">
              <Info size={16} />
              <div>
                <strong>SECURE 2.0 Starting Age Rule:</strong> {rmd.startAgeNote}
              </div>
            </div>

            {rmd.isSpouseExceptionActive && (
              <div className="alert alert-success">
                <CheckCircle2 size={16} />
                <div>
                  <strong>Spouse Beneficiary Exception Active:</strong> Because your spouse is your
                  sole primary beneficiary and is {rmd.ageDifferenceYears} years younger (&gt;10 years),
                  IRS Table II (Joint Life &amp; Last Survivor) applies—producing a longer divisor and
                  smaller annual RMD.
                </div>
              </div>
            )}

            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              <strong>Key IRS RMD Rules:</strong>
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.25rem' }}>
                <li>
                  Your very first RMD may be delayed until <strong>April 1</strong> of the following
                  year, though delaying means taking two taxable RMDs in that second calendar year.
                </li>
                <li>
                  <strong>Roth conversions cannot satisfy an RMD.</strong> The full annual RMD must be
                  distributed before converting additional Traditional IRA funds to a Roth IRA.
                </li>
                <li>
                  Source:{' '}
                  <a href={rmd.source.url} target="_blank" rel="noreferrer">
                    {rmd.source.title} <ExternalLink size={12} style={{ verticalAlign: 'middle' }} />
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* 10-Year IRS Divisor & RMD Percentage Table */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">10-Year IRS Life Expectancy Schedule</h2>
              <p className="card-desc">
                Illustrates official IRS divisors and required % of balance from age{' '}
                {schedulePreview[0]?.age} to {schedulePreview[schedulePreview.length - 1]?.age}
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Year</th>
                  <th>Age</th>
                  <th>IRS Table</th>
                  <th className="text-right">Divisor</th>
                  <th className="text-right">% Bal.</th>
                  <th className="text-right">Est. RMD</th>
                </tr>
              </thead>
              <tbody>
                {schedulePreview.map(({ year, age, res }) => (
                  <tr
                    key={year}
                    className={year === profile.taxYear ? 'row-highlight' : ''}
                  >
                    <td className="num">{year}</td>
                    <td className="num">{age}</td>
                    <td>
                      {res.tableUsed === 'Table II (Joint Life & Last Survivor)'
                        ? 'Table II (Joint)'
                        : res.tableUsed === 'Table III (Uniform Lifetime)'
                          ? 'Table III (Uniform)'
                          : res.tableUsed}
                    </td>
                    <td className="text-right num">
                      {res.distributionPeriod ? res.distributionPeriod.toFixed(1) : '—'}
                    </td>
                    <td className="text-right num">
                      {res.distributionPeriod ? formatPercent(res.rmdPercentage, 2) : '—'}
                    </td>
                    <td className="text-right num">
                      {res.distributionPeriod ? formatCurrency(res.rmdAmount) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
