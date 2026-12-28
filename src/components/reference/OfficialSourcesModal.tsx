import React from 'react';
import { AlertTriangle, BookOpen, ExternalLink, X } from 'lucide-react';
import { OFFICIAL_IRMAA_YEARS, SSA_IRMAA_SOURCE } from '../../data/irmaa';
import { RMD_OFFICIAL_SOURCE } from '../../data/rmd/tables';
import { OFFICIAL_TAX_YEARS, SUPPORTED_TAX_YEARS } from '../../data/taxYears';
import { SOCIAL_SECURITY_OFFICIAL_SOURCE } from '../../engine/socialSecurity';

interface OfficialSourcesModalProps {
  onClose: () => void;
}

export const OfficialSourcesModal: React.FC<OfficialSourcesModalProps> = ({ onClose }) => {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sources-modal-title">
      <div className="modal-panel">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <BookOpen size={20} color="#0f294a" />
            <div>
              <h2 id="sources-modal-title" className="card-title">
                Official Tax Sources, Effective Dates &amp; Scope Disclosures
              </h2>
              <p className="card-desc">
                Authoritative IRS, CMS, and SSA tables stored separately by year
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body stack-md">
          <div className="alert alert-warning">
            <AlertTriangle size={18} />
            <div>
              <strong>Not Professional Tax Advice:</strong> This calculator is an independent
              educational and financial planning tool. It does not provide tax, legal, accounting,
              or investment advice. Consult a qualified CPA, Enrolled Agent, or fiduciary financial
              planner before executing Roth conversions or retirement distributions.
            </div>
          </div>

          {/* Federal Tax Year Sources */}
          <div className="stack-sm">
            <h3 className="card-title" style={{ fontSize: '0.96rem' }}>
              Federal Income Tax Parameters (2024–2027)
            </h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Year</th>
                    <th>Official IRS Authority</th>
                    <th>Effective Date</th>
                    <th>Link</th>
                  </tr>
                </thead>
                <tbody>
                  {SUPPORTED_TAX_YEARS.flatMap((yr) =>
                    OFFICIAL_TAX_YEARS[yr].sources.map((src, i) => (
                      <tr key={`${yr}-${i}`}>
                        <td className="num">
                          <strong>{yr}</strong>
                        </td>
                        <td>
                          <div>{src.title}</div>
                          <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                            {src.citation}
                          </div>
                        </td>
                        <td className="num">{src.effectiveDate}</td>
                        <td>
                          <a href={src.url} target="_blank" rel="noreferrer">
                            IRS <ExternalLink size={12} />
                          </a>
                        </td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* CMS / SSA IRMAA Sources */}
          <div className="stack-sm">
            <h3 className="card-title" style={{ fontSize: '0.96rem' }}>
              Medicare Part B &amp; Part D IRMAA Tables (2025–2027)
            </h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Premium Year</th>
                    <th>Lookback Return</th>
                    <th>Official CMS / SSA Source</th>
                    <th>Link</th>
                  </tr>
                </thead>
                <tbody>
                  {[2025, 2026, 2027].map((yr) => {
                    const entry = OFFICIAL_IRMAA_YEARS[yr as 2025 | 2026 | 2027];
                    return (
                      <tr key={yr}>
                        <td className="num">
                          <strong>{entry.premiumYear}</strong>
                        </td>
                        <td className="num">{entry.lookbackTaxYear} MAGI</td>
                        <td>
                          <div>{entry.source.title}</div>
                          <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                            Published {entry.source.publishedDate} · Effective {entry.source.effectiveDate}
                          </div>
                        </td>
                        <td>
                          <a href={entry.source.url} target="_blank" rel="noreferrer">
                            CMS <ExternalLink size={12} />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td className="num">
                      <strong>2028+</strong>
                    </td>
                    <td className="num">2026+ MAGI</td>
                    <td>
                      <span className="badge badge-unannounced">Not Yet Published by CMS</span>{' '}
                      <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                        Flagged clearly as unannounced/projected—never substituted silently as official.
                      </span>
                    </td>
                    <td>
                      <a href={SSA_IRMAA_SOURCE.url} target="_blank" rel="noreferrer">
                        SSA <ExternalLink size={12} />
                      </a>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Social Security & RMD Sources */}
          <div className="stack-sm">
            <h3 className="card-title" style={{ fontSize: '0.96rem' }}>
              Social Security Taxation &amp; RMD Tables
            </h3>
            <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.84rem', lineHeight: 1.6 }}>
              <li>
                <strong>{SOCIAL_SECURITY_OFFICIAL_SOURCE.title}</strong> ({SOCIAL_SECURITY_OFFICIAL_SOURCE.citation}) —{' '}
                <a href={SOCIAL_SECURITY_OFFICIAL_SOURCE.url} target="_blank" rel="noreferrer">
                  IRS Pub. 915 <ExternalLink size={12} />
                </a>
              </li>
              <li>
                <strong>{RMD_OFFICIAL_SOURCE.title}</strong> (Effective {RMD_OFFICIAL_SOURCE.effectiveDate}) —{' '}
                <a href={RMD_OFFICIAL_SOURCE.url} target="_blank" rel="noreferrer">
                  IRS Pub. 590-B <ExternalLink size={12} />
                </a>
              </li>
            </ul>
          </div>

          {/* Unsupported Calculations Disclosure */}
          <div className="stack-sm">
            <h3 className="card-title" style={{ fontSize: '0.96rem' }}>
              Explicitly Unsupported Calculations (Outside Current Scope)
            </h3>
            <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.83rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              <li>State and local income taxes (state of residence is recorded for reference only).</li>
              <li>Alternative Minimum Tax (AMT, Form 6251) and federal tax credits (e.g., Foreign Tax Credit, Child Tax Credit).</li>
              <li>Qualified Business Income (§199A), collectibles (28%) or unrecaptured §1250 (25%) capital gain rates, and capital loss carryforwards.</li>
              <li>Itemized deduction sub-limits (SALT caps/phaseouts, 7.5% medical AGI floor, 0.5% charitable AGI floor, or 35% top-bracket itemized benefit cap).</li>
              <li>Inherited IRA Beneficiary RMDs (IRS Table I / 10-year rule) and Form 8606 non-deductible IRA basis pro-rata calculations.</li>
              <li>Medicare Part B immunosuppressive-drug-only coverage, Part A buy-in premiums (&lt;40 work quarters), private Part D plan base premiums, and Part B/D late-enrollment penalties.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
