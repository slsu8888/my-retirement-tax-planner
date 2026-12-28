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
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { SSA_IRMAA_SOURCE } from '../../data/irmaa';
import type {
  IrmaaResult,
  MedicareEnrollmentStatus,
  PersonMedicareCost,
  PersonalProfile,
  RothConversionAnalysis,
} from '../../engine/types';
import { formatCompactCurrency, formatCurrency, formatFilingStatusLabel } from '../../utils/format';

export interface IrmaaViewProps {
  profile: PersonalProfile;
  irmaa: IrmaaResult;
  proposedConversion?: number;
  rothAnalysis?: RothConversionAnalysis;
  onProfileChange?: (next: PersonalProfile) => void;
  onProposedConversionChange?: (amount: number) => void;
}

function formatEnrollmentLabel(status: MedicareEnrollmentStatus): string {
  switch (status) {
    case 'part_b_and_d':
      return 'Part B & Part D';
    case 'part_b_only':
      return 'Part B Only';
    case 'none':
      return 'Not Enrolled';
  }
}

function formatTierRange(
  idx: number,
  totalTiers: number,
  min: number,
  max: number,
): string {
  const isSecondToLast = idx === totalTiers - 2;
  const isLast = idx === totalTiers - 1;
  if (idx === 0) return `≤ ${formatCurrency(max)}`;
  if (isLast) return `≥ ${formatCurrency(min)}`;
  if (isSecondToLast) return `> ${formatCurrency(min)} to < ${formatCurrency(max)}`;
  return `> ${formatCurrency(min)} to ≤ ${formatCurrency(max)}`;
}

export const IrmaaView: React.FC<IrmaaViewProps> = ({
  profile,
  irmaa,
  proposedConversion = 0,
  rothAnalysis,
  onProfileChange,
  onProposedConversionChange,
}) => {
  const isJoint = profile.filingStatus === 'mfj';
  const hasAnyEnrolled = irmaa.partBEnrolledCount > 0;
  const hasProposedConversion = proposedConversion > 0 && Boolean(rothAnalysis);

  const baselineIrmaa = hasProposedConversion && rothAnalysis ? rothAnalysis.baselineIrmaa : irmaa;
  const postConversionIrmaa =
    hasProposedConversion && rothAnalysis ? rothAnalysis.withConversionIrmaa : irmaa;
  const crossesThreshold = Boolean(hasProposedConversion && rothAnalysis?.triggersIrmaaJump);
  const tierJumpCount = crossesThreshold
    ? postConversionIrmaa.tierIndex - baselineIrmaa.tierIndex
    : 0;
  const baselineWasSecondToLast =
    baselineIrmaa.tierIndex === irmaa.tiersForDisplay.length - 2;
  const isCurrentSecondToLast = irmaa.tierIndex === irmaa.tiersForDisplay.length - 2;
  const crossedThresholdMagi = baselineIrmaa.nextThresholdMagi;
  const dollarsOverThreshold =
    crossesThreshold && crossedThresholdMagi !== null
      ? Math.max(0, Math.round((postConversionIrmaa.irmaaMagi - crossedThresholdMagi) * 100) / 100)
      : 0;

  // Chart data: highlight baseline tier (navy), post-conversion tier (amber if jumped), others (soft blue)
  const chartData = irmaa.tiersForDisplay.map((t, idx) => {
    const isBaselineTier = t.tierIndex === baselineIrmaa.tierIndex;
    const isPostConvTier = hasProposedConversion && t.tierIndex === postConversionIrmaa.tierIndex;
    const referenceSingleAnnual = Math.round((t.partBIrmaaMonthly + t.partDIrmaaMonthly) * 12 * 100) / 100;
    const isLast = idx === irmaa.tiersForDisplay.length - 1;
    const axisThreshold =
      idx === 0
        ? `≤${formatCompactCurrency(t.max)}`
        : isLast
          ? `≥${formatCompactCurrency(t.min)}`
          : `>${formatCompactCurrency(t.min)}`;
    return {
      tier: idx === 0 ? `Std (${axisThreshold})` : `T${idx} (${axisThreshold})`,
      tierLabel: t.label,
      threshold: formatTierRange(idx, irmaa.tiersForDisplay.length, t.min, t.max),
      annualHouseholdIrmaa: Math.round(t.annualIrmaaHousehold * 100) / 100,
      annualHouseholdTotal: Math.round(t.annualTotalPremiumHousehold * 100) / 100,
      referenceSingleAnnual,
      // When no household member is enrolled, show CMS 1-person reference bars in muted slate so thresholds remain visible while clearly labeled $0 billed
      chartValue: hasAnyEnrolled ? Math.round(t.annualIrmaaHousehold) : Math.round(referenceSingleAnnual),
      isBaselineTier,
      isPostConvTier,
      isCurrent: t.tierIndex === baselineIrmaa.tierIndex,
    };
  });

  const handleTaxpayerEnrollmentChange = (nextStatus: MedicareEnrollmentStatus) => {
    if (!onProfileChange) return;
    onProfileChange({
      ...profile,
      taxpayerMedicareStatus: nextStatus,
      bothSpousesOnMedicare:
        isJoint &&
        nextStatus !== 'none' &&
        (irmaa.spouseBreakdown?.enrollmentStatus ?? 'none') !== 'none',
    });
  };

  const handleSpouseEnrollmentChange = (nextStatus: MedicareEnrollmentStatus) => {
    if (!onProfileChange) return;
    onProfileChange({
      ...profile,
      spouseMedicareStatus: nextStatus,
      bothSpousesOnMedicare:
        isJoint &&
        irmaa.taxpayerBreakdown.enrollmentStatus !== 'none' &&
        nextStatus !== 'none',
    });
  };

  const personRows: Array<{ label: string; age: number; data: PersonMedicareCost }> = [
    {
      label: 'Taxpayer',
      age: profile.taxpayerAge,
      data: irmaa.taxpayerBreakdown,
    },
    ...(irmaa.spouseBreakdown
      ? [
          {
            label: 'Spouse',
            age: profile.spouseAge,
            data: irmaa.spouseBreakdown,
          },
        ]
      : []),
  ];

  const activeEnrollmentSummary = (() => {
    if (!hasAnyEnrolled) return 'No Enrolled Beneficiaries ($0 Billed)';
    if (irmaa.partBEnrolledCount === 2 && irmaa.partDEnrolledCount === 2) {
      return '2 Enrolled (Part B & D)';
    }
    if (irmaa.partBEnrolledCount === 2 && irmaa.partDEnrolledCount === 1) {
      return '2 Part B · 1 Part D';
    }
    if (irmaa.partBEnrolledCount === 2 && irmaa.partDEnrolledCount === 0) {
      return '2 Enrolled (Part B Only)';
    }
    if (irmaa.partBEnrolledCount === 1 && irmaa.partDEnrolledCount === 1) {
      return '1 Enrolled (Part B & D)';
    }
    return '1 Enrolled (Part B Only)';
  })();

  return (
    <div className="stack-md">
      {/* Header */}
      <div className="section-header">
        <div>
          <h1 className="section-title">Medicare IRMAA Calculator (Part B &amp; Part D)</h1>
          <p className="section-subtitle">
            2-Year Income Lookback Rule: Applicable Income Tax Year{' '}
            <strong>{irmaa.taxYear}</strong> MAGI determines Medicare Part B &amp; Part D premiums
            and IRMAA surcharges for Medicare Premium Year{' '}
            <strong>{irmaa.applicablePremiumYear}</strong>.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="badge badge-blue">
            Lookback Tax Year: {irmaa.taxYear} → Premium Year: {irmaa.applicablePremiumYear}
          </span>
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
      </div>

      {/* Official vs Unannounced Status Banner */}
      <div className={`alert ${irmaa.status === 'official' ? 'alert-success' : 'alert-warning'}`}>
        {irmaa.status === 'official' ? <Info size={18} /> : <AlertTriangle size={18} />}
        <div>
          <strong>
            {irmaa.status === 'official'
              ? `Official CMS ${irmaa.applicablePremiumYear} Determination (Tax Year ${irmaa.taxYear} Lookback):`
              : `Official CMS ${irmaa.applicablePremiumYear} Schedule Pending (Tax Year ${irmaa.taxYear} Lookback):`}
          </strong>{' '}
          {irmaa.statusNote}
        </div>
      </div>

      {/* Roth Conversion IRMAA Threshold-Crossing Warning or Confirmation */}
      {hasProposedConversion && rothAnalysis && crossesThreshold && (
        <div
          id="irmaa-roth-cliff-warning"
          role="alert"
          className="alert alert-warning"
          style={{ borderLeftWidth: '4px' }}
        >
          <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <div>
            <strong>
              Roth Conversion IRMAA Threshold Warning ({formatCurrency(proposedConversion)}{' '}
              Proposed Conversion):
            </strong>{' '}
            Converting <strong>{formatCurrency(proposedConversion)}</strong> in Tax Year{' '}
            <strong>{irmaa.taxYear}</strong> increases IRMAA MAGI from{' '}
            <strong>{formatCurrency(baselineIrmaa.irmaaMagi)}</strong> ({baselineIrmaa.tierLabel})
            to <strong>{formatCurrency(postConversionIrmaa.irmaaMagi)}</strong> (
            {postConversionIrmaa.tierLabel})
            {crossedThresholdMagi !== null &&
              (tierJumpCount > 1 ? (
                <>
                  , jumping <strong>{tierJumpCount} IRMAA tiers</strong> (crossing the{' '}
                  <strong>{formatCurrency(crossedThresholdMagi)}</strong> threshold into{' '}
                  {postConversionIrmaa.tierLabel})
                </>
              ) : baselineWasSecondToLast && dollarsOverThreshold === 0 ? (
                <>
                  , reaching the <strong>{formatCurrency(crossedThresholdMagi)}</strong> CMS
                  top-tier threshold
                </>
              ) : (
                <>
                  , crossing the <strong>{formatCurrency(crossedThresholdMagi)}</strong> CMS
                  threshold by <strong>{formatCurrency(dollarsOverThreshold)}</strong>
                </>
              ))}
            .{' '}
            {hasAnyEnrolled ? (
              <>
                This triggers{' '}
                <strong>
                  +{formatCurrency(rothAnalysis.additionalAnnualIrmaaHousehold, true)}/year
                </strong>{' '}
                in additional household Medicare IRMAA for Premium Year{' '}
                <strong>{irmaa.applicablePremiumYear}</strong> (total annual Part B + Part D IRMAA
                rises from{' '}
                <strong>
                  {formatCurrency(baselineIrmaa.totalMedicareBaseAndIrmaaAnnualHousehold, true)}
                </strong>{' '}
                to{' '}
                <strong>
                  {formatCurrency(
                    postConversionIrmaa.totalMedicareBaseAndIrmaaAnnualHousehold,
                    true,
                  )}
                </strong>
                ).
              </>
            ) : (
              <>
                Because no household member is currently enrolled in Medicare,{' '}
                <strong>$0.00/year</strong> is billed now (if enrolled in{' '}
                {irmaa.applicablePremiumYear}, this tier jump would add{' '}
                <strong>
                  +
                  {formatCurrency(
                    postConversionIrmaa.totalIrmaaAnnualPerPerson -
                      baselineIrmaa.totalIrmaaAnnualPerPerson,
                    true,
                  )}
                  /year
                </strong>{' '}
                per Part B &amp; D enrollee).
              </>
            )}
            {rothAnalysis.recommendedIrmaaSafeAmount !== null && (
              <>
                {' '}
                Max conversion to stay in <strong>{baselineIrmaa.tierLabel}</strong>:{' '}
                <strong>{formatCurrency(rothAnalysis.recommendedIrmaaSafeAmount)}</strong>.
              </>
            )}
          </div>
        </div>
      )}

      {hasProposedConversion && rothAnalysis && !crossesThreshold && (
        <div id="irmaa-roth-cliff-safe" className="alert alert-success">
          <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <div>
            <strong>
              Proposed Roth Conversion ({formatCurrency(proposedConversion)}) Stays Within{' '}
              {postConversionIrmaa.tierLabel}:
            </strong>{' '}
            Tax Year {irmaa.taxYear} IRMAA MAGI moves from{' '}
            <strong>{formatCurrency(baselineIrmaa.irmaaMagi)}</strong> to{' '}
            <strong>{formatCurrency(postConversionIrmaa.irmaaMagi)}</strong> with no IRMAA tier
            increase.
            {postConversionIrmaa.distanceToNextCliff !== null &&
            postConversionIrmaa.nextThresholdMagi !== null
              ? ` You still have ${formatCurrency(postConversionIrmaa.distanceToNextCliff)} of headroom before the ${formatCurrency(postConversionIrmaa.nextThresholdMagi)} cliff.`
              : ' Already in the top IRMAA tier.'}
          </div>
        </div>
      )}

      {/* Medicare Enrollment Controls & Roth Conversion Threshold Test */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Users size={17} /> Medicare Enrollment Status &amp; Lookback Settings
            </h2>
            <p className="card-desc">
              Configure taxpayer and spouse Medicare enrollment independently. Unenrolled individuals
              are never charged Part B or Part D Medicare premiums ($0.00).
            </p>
          </div>
          <span className="badge badge-blue">{activeEnrollmentSummary}</span>
        </div>

        <div className="form-grid-3">
          <div className="field">
            <label htmlFor="irmaa-taxpayer-enrollment">
              Taxpayer Enrollment (Age {profile.taxpayerAge})
            </label>
            <select
              id="irmaa-taxpayer-enrollment"
              className="select"
              value={irmaa.taxpayerBreakdown.enrollmentStatus}
              disabled={!onProfileChange}
              onChange={(e) =>
                handleTaxpayerEnrollmentChange(e.target.value as MedicareEnrollmentStatus)
              }
            >
              <option value="part_b_and_d">Enrolled in Part B &amp; Part D</option>
              <option value="part_b_only">Enrolled in Part B Only (No Part D)</option>
              <option value="none">Not Enrolled in Medicare ($0)</option>
            </select>
            <span className="field-hint">
              {irmaa.taxpayerBreakdown.enrolledInPartB
                ? `Billed ${formatCurrency(irmaa.taxpayerBreakdown.totalPartBAndPartDIrmaaAnnual, true)}/yr`
                : 'Not enrolled — $0.00 charged'}
            </span>
          </div>

          {isJoint ? (
            <div className="field">
              <label htmlFor="irmaa-spouse-enrollment">
                Spouse Enrollment (Age {profile.spouseAge})
              </label>
              <select
                id="irmaa-spouse-enrollment"
                className="select"
                value={irmaa.spouseBreakdown?.enrollmentStatus ?? 'none'}
                disabled={!onProfileChange}
                onChange={(e) =>
                  handleSpouseEnrollmentChange(e.target.value as MedicareEnrollmentStatus)
                }
              >
                <option value="part_b_and_d">Enrolled in Part B &amp; Part D</option>
                <option value="part_b_only">Enrolled in Part B Only (No Part D)</option>
                <option value="none">Not Enrolled in Medicare ($0)</option>
              </select>
              <span className="field-hint">
                {irmaa.spouseBreakdown?.enrolledInPartB
                  ? `Billed ${formatCurrency(irmaa.spouseBreakdown.totalPartBAndPartDIrmaaAnnual, true)}/yr`
                  : 'Not enrolled — $0.00 charged'}
              </span>
            </div>
          ) : (
            <div className="field">
              <label>Filing Status Schedule</label>
              <div
                className="input"
                style={{
                  background: '#f6f9fd',
                  display: 'flex',
                  alignItems: 'center',
                  fontWeight: 600,
                }}
              >
                {formatFilingStatusLabel(profile.filingStatus)}
              </div>
              {profile.filingStatus === 'mfs' && onProfileChange ? (
                <label className="checkbox-row" style={{ marginTop: '0.15rem' }}>
                  <input
                    id="irmaa-mfs-lived-with-spouse"
                    type="checkbox"
                    checked={profile.mfsLivedWithSpouse}
                    onChange={(e) =>
                      onProfileChange({ ...profile, mfsLivedWithSpouse: e.target.checked })
                    }
                  />
                  <span>Lived with spouse during {irmaa.taxYear} (3-tier MFS table)</span>
                </label>
              ) : (
                <span className="field-hint">Individual CMS IRMAA threshold schedule applies</span>
              )}
            </div>
          )}

          <div className="field">
            <label htmlFor="irmaa-proposed-roth">
              Proposed Roth Conversion (Cliff Check)
            </label>
            <div className="input-wrap">
              <span className="input-prefix">$</span>
              <input
                id="irmaa-proposed-roth"
                type="number"
                className="input has-prefix num"
                min={0}
                step={5000}
                value={proposedConversion}
                disabled={!onProposedConversionChange}
                onChange={(e) =>
                  onProposedConversionChange?.(Math.max(0, Number(e.target.value) || 0))
                }
              />
            </div>
            <span className="field-hint">
              Synced with Roth Conversion tab · Post-conv. MAGI:{' '}
              {formatCurrency(postConversionIrmaa.irmaaMagi)}
            </span>
          </div>
        </div>
      </section>

      {/* KPI Row */}
      <div className="grid-4">
        <div className="kpi-card">
          <span className="kpi-label">Applicable IRMAA MAGI</span>
          <span className="kpi-value num">{formatCurrency(irmaa.irmaaMagi)}</span>
          <span className="kpi-sub">
            Income Tax Year <strong>{irmaa.taxYear}</strong> (AGI + Tax-Exempt Int.)
          </span>
        </div>

        <div className="kpi-card accent-blue">
          <span className="kpi-label">
            Part B Premium ({irmaa.applicablePremiumYear})
          </span>
          <span className="kpi-value num">
            {hasAnyEnrolled
              ? `${formatCurrency(irmaa.partBTotalMonthlyPerPerson, true)}/mo`
              : '$0.00/mo'}
          </span>
          <span className="kpi-sub">
            {hasAnyEnrolled
              ? `${formatCurrency(irmaa.partBStandardMonthlyPerPerson, true)} std + ${formatCurrency(irmaa.partBIrmaaMonthlyPerPerson, true)} IRMAA · ${formatCurrency(irmaa.totalPartBAnnualHousehold, true)}/yr`
              : 'Not enrolled — no Part B premium charged'}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Part D IRMAA ({irmaa.applicablePremiumYear})</span>
          <span className="kpi-value num">
            {irmaa.partDEnrolledCount > 0
              ? `+${formatCurrency(irmaa.partDIrmaaMonthlyPerPerson, true)}/mo`
              : '$0.00/mo'}
          </span>
          <span className="kpi-sub">
            {irmaa.partDEnrolledCount > 0
              ? `${formatCurrency(irmaa.totalPartDIrmaaAnnualHousehold, true)}/yr (${irmaa.partDEnrolledCount} enrolled)`
              : 'No Part D enrollees — $0.00 charged'}
          </span>
        </div>

        <div
          className={`kpi-card ${
            !hasAnyEnrolled
              ? 'accent-green'
              : irmaa.tierIndex > 0
                ? 'accent-amber'
                : 'accent-green'
          }`}
        >
          <span className="kpi-label">Total Annual Premium Impact</span>
          <span className="kpi-value num">
            {formatCurrency(irmaa.totalMedicareBaseAndIrmaaAnnualHousehold, true)}
          </span>
          <span className="kpi-sub">
            {hasAnyEnrolled
              ? `Includes ${formatCurrency(irmaa.totalIrmaaAnnualHousehold, true)}/yr IRMAA surcharge`
              : 'No Medicare beneficiaries enrolled ($0/yr)'}
          </span>
        </div>
      </div>

      {/* Per-Person Medicare Premium & IRMAA Breakdown Table */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              Per-Person Medicare Premium Breakdown — Premium Year {irmaa.applicablePremiumYear}
            </h2>
            <p className="card-desc">
              Based on Income Tax Year {irmaa.taxYear} MAGI ({formatCurrency(irmaa.irmaaMagi)}) ·{' '}
              {formatFilingStatusLabel(profile.filingStatus)} · {irmaa.tierLabel}
            </p>
          </div>
          <span className={`badge ${irmaa.tierIndex > 0 && hasAnyEnrolled ? 'badge-unannounced' : 'badge-official'}`}>
            IRMAA Surcharge: {formatCurrency(irmaa.totalIrmaaAnnualHousehold, true)}/yr
          </span>
        </div>

        <div className="table-wrap">
          <table className="data-table" id="irmaa-person-breakdown-table">
            <thead>
              <tr>
                <th>Person</th>
                <th>Enrollment</th>
                <th className="text-right">Part B Std/mo</th>
                <th className="text-right">Part B IRMAA/mo</th>
                <th className="text-right">Total Part B/mo</th>
                <th className="text-right">Part D IRMAA/mo</th>
                <th className="text-right">Annual IRMAA</th>
                <th className="text-right">Annual Total</th>
              </tr>
            </thead>
            <tbody>
              {personRows.map(({ label, age, data }) => (
                <tr key={data.role}>
                  <td>
                    <strong>{label}</strong> <span style={{ color: '#64748b' }}>(Age {age})</span>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        data.enrollmentStatus === 'none'
                          ? 'badge-neutral'
                          : data.enrollmentStatus === 'part_b_only'
                            ? 'badge-blue'
                            : 'badge-official'
                      }`}
                    >
                      {formatEnrollmentLabel(data.enrollmentStatus)}
                    </span>
                  </td>
                  <td className="text-right num">{formatCurrency(data.partBStandardMonthly, true)}</td>
                  <td className="text-right num">{formatCurrency(data.partBIrmaaMonthly, true)}</td>
                  <td className="text-right num">{formatCurrency(data.partBTotalMonthly, true)}</td>
                  <td className="text-right num">{formatCurrency(data.partDIrmaaMonthly, true)}</td>
                  <td className="text-right num">{formatCurrency(data.totalIrmaaAnnual, true)}</td>
                  <td className="text-right num">
                    <strong>{formatCurrency(data.totalPartBAndPartDIrmaaAnnual, true)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="row-highlight">
                <td colSpan={2}>
                  <strong>Household Total ({irmaa.applicablePremiumYear})</strong>
                </td>
                <td className="text-right num">
                  {formatCurrency(
                    irmaa.taxpayerBreakdown.partBStandardMonthly +
                      (irmaa.spouseBreakdown?.partBStandardMonthly ?? 0),
                    true,
                  )}
                </td>
                <td className="text-right num">
                  {formatCurrency(
                    irmaa.taxpayerBreakdown.partBIrmaaMonthly +
                      (irmaa.spouseBreakdown?.partBIrmaaMonthly ?? 0),
                    true,
                  )}
                </td>
                <td className="text-right num">
                  {formatCurrency(
                    irmaa.taxpayerBreakdown.partBTotalMonthly +
                      (irmaa.spouseBreakdown?.partBTotalMonthly ?? 0),
                    true,
                  )}
                </td>
                <td className="text-right num">
                  {formatCurrency(
                    irmaa.taxpayerBreakdown.partDIrmaaMonthly +
                      (irmaa.spouseBreakdown?.partDIrmaaMonthly ?? 0),
                    true,
                  )}
                </td>
                <td className="text-right num">
                  <strong>{formatCurrency(irmaa.totalIrmaaAnnualHousehold, true)}</strong>
                </td>
                <td className="text-right num">
                  <strong>
                    {formatCurrency(irmaa.totalMedicareBaseAndIrmaaAnnualHousehold, true)}
                  </strong>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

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
                Tax Year {irmaa.taxYear} MAGI · {formatFilingStatusLabel(profile.filingStatus)}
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
                  <th className="text-right">Part B Total</th>
                  <th className="text-right">Part D IRMAA</th>
                  <th className="text-right">HH IRMAA/yr</th>
                </tr>
              </thead>
              <tbody>
                {irmaa.tiersForDisplay.map((t, idx) => {
                  const rangeStr = formatTierRange(
                    idx,
                    irmaa.tiersForDisplay.length,
                    t.min,
                    t.max,
                  );
                  const isBaseRow = t.tierIndex === baselineIrmaa.tierIndex;
                  const isPostConvJumpRow =
                    crossesThreshold && t.tierIndex === postConversionIrmaa.tierIndex;
                  return (
                    <tr
                      key={t.tierIndex}
                      className={
                        isBaseRow || isPostConvJumpRow ? 'row-highlight' : ''
                      }
                    >
                      <td>
                        {t.label}{' '}
                        {isBaseRow && (
                          <span className="badge badge-blue" style={{ marginLeft: '0.2rem' }}>
                            Base
                          </span>
                        )}
                        {isPostConvJumpRow && (
                          <span className="badge badge-projected" style={{ marginLeft: '0.2rem' }}>
                            +Roth
                          </span>
                        )}
                      </td>
                      <td className="num">{rangeStr}</td>
                      <td className="text-right num">
                        {formatCurrency(t.partBTotalMonthlyPerPerson, true)}
                      </td>
                      <td className="text-right num">
                        +{formatCurrency(t.partDIrmaaMonthly, true)}
                      </td>
                      <td className="text-right num">
                        {formatCurrency(t.annualIrmaaHousehold, true)}
                      </td>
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
                <strong>Cliff Warning:</strong>{' '}
                {isCurrentSecondToLast ? (
                  <>
                    Reaching <strong>{formatCurrency(irmaa.nextThresholdMagi)}</strong> MAGI in Tax
                    Year <strong>{irmaa.taxYear}</strong> moves you into the top IRMAA tier
                  </>
                ) : (
                  <>
                    Exceeding <strong>{formatCurrency(irmaa.nextThresholdMagi)}</strong> MAGI in Tax
                    Year <strong>{irmaa.taxYear}</strong> by even $1 moves you into the next tier
                  </>
                )}
                {hasAnyEnrolled ? (
                  <>
                    , adding{' '}
                    <strong>{formatCurrency(irmaa.nextTierAnnualHouseholdIncrease, true)}/year</strong>{' '}
                    in household Medicare IRMAA for the entire {irmaa.applicablePremiumYear} calendar
                    year.
                  </>
                ) : (
                  <>
                    {' '}
                    ($0.00/year currently billed because no household member is enrolled in Medicare).
                  </>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Chart: IRMAA Thresholds & Annual Household Surcharge */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">IRMAA Threshold Chart ({irmaa.applicablePremiumYear})</h2>
              <p className="card-desc">
                {hasAnyEnrolled
                  ? `Annual household IRMAA surcharge by CMS tier (${activeEnrollmentSummary})`
                  : 'No household members enrolled ($0 billed) — bars show CMS 1-person reference schedule'}
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              gap: '0.85rem',
              flexWrap: 'wrap',
              fontSize: '0.78rem',
              color: '#435a75',
              marginBottom: '0.5rem',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 2,
                  background: '#0f294a',
                  display: 'inline-block',
                }}
              />
              Current MAGI ({formatCurrency(baselineIrmaa.irmaaMagi)})
            </span>
            {crossesThreshold && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 2,
                    background: '#d97706',
                    display: 'inline-block',
                  }}
                />
                With Roth Conversion ({formatCurrency(postConversionIrmaa.irmaaMagi)})
              </span>
            )}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 2,
                  background: hasAnyEnrolled ? '#8cb8e8' : '#cbd5e1',
                  display: 'inline-block',
                }}
              />
              {hasAnyEnrolled ? 'Other CMS Tiers' : 'CMS 1-Person Reference ($0 Billed)'}
            </span>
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
                  formatter={(_value: unknown, _name: unknown, item: { payload?: (typeof chartData)[number] }) => {
                    const row = item.payload;
                    if (!row) return ['', ''];
                    if (!hasAnyEnrolled) {
                      return [
                        `$0.00 billed (CMS 1-person ref: ${formatCurrency(row.referenceSingleAnnual, true)}/yr)`,
                        `${row.tierLabel} (${row.threshold})`,
                      ];
                    }
                    return [
                      `${formatCurrency(row.annualHouseholdIrmaa, true)}/yr IRMAA (${formatCurrency(row.annualHouseholdTotal, true)}/yr incl. Part B base)`,
                      `${row.tierLabel} (${row.threshold})`,
                    ];
                  }}
                />
                <Bar
                  dataKey="chartValue"
                  name={hasAnyEnrolled ? 'Annual Household IRMAA' : 'CMS 1-Person Reference'}
                  radius={[6, 6, 0, 0]}
                >
                  {chartData.map((entry, index) => {
                    let fill = hasAnyEnrolled ? '#8cb8e8' : '#cbd5e1';
                    if (entry.isBaselineTier) fill = '#0f294a';
                    if (crossesThreshold && entry.isPostConvTier) fill = '#d97706';
                    return <Cell key={`cell-${index}`} fill={fill} />;
                  })}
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
              <strong>Life-Changing Event Appeal (Form SSA-44):</strong> If your income dropped due
              to work stoppage, work reduction, marriage, divorce, or death of a spouse, you may
              request a more recent tax year via{' '}
              <a href={SSA_IRMAA_SOURCE.url} target="_blank" rel="noreferrer">
                SSA Medicare Premiums{' '}
                <ExternalLink size={12} style={{ verticalAlign: 'middle' }} />
              </a>
              .
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
