import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { SUPPORTED_TAX_YEARS } from '../../data/taxYears';
import { US_STATES } from '../../data/states';
import type {
  FilingStatus,
  IncomeInputs,
  PersonalProfile,
  SupportedTaxYear,
  ValidationIssue,
} from '../../engine/types';
import { formatCurrency } from '../../utils/format';

interface ProfileAndIncomeViewProps {
  profile: PersonalProfile;
  income: IncomeInputs;
  validationIssues: ValidationIssue[];
  calculatedRmd: number;
  onProfileChange: (next: PersonalProfile) => void;
  onIncomeChange: (next: IncomeInputs) => void;
}

function CurrencyField({
  id,
  label,
  value,
  hint,
  hasError,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  hint?: string;
  hasError?: boolean;
  onChange: (val: number) => void;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-wrap">
        <span className="input-prefix">$</span>
        <input
          id={id}
          type="number"
          min={0}
          step={100}
          className={`input has-prefix num ${hasError ? 'input-error' : ''}`}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            onChange(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
          }}
        />
      </div>
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

export const ProfileAndIncomeView: React.FC<ProfileAndIncomeViewProps> = ({
  profile,
  income,
  validationIssues,
  calculatedRmd,
  onProfileChange,
  onIncomeChange,
}) => {
  const isMarried = profile.filingStatus === 'mfj' || profile.filingStatus === 'mfs';
  const nonQualifiedDividends = Math.max(0, income.ordinaryDividends - income.qualifiedDividends);
  const qualifiedError = income.qualifiedDividends > income.ordinaryDividends;
  const selectedState = US_STATES.find((s) => s.code === profile.stateOfResidence);

  const updateProfile = <K extends keyof PersonalProfile>(key: K, val: PersonalProfile[K]) => {
    onProfileChange({ ...profile, [key]: val });
  };

  const updateIncome = <K extends keyof IncomeInputs>(key: K, val: IncomeInputs[K]) => {
    onIncomeChange({ ...income, [key]: val });
  };

  return (
    <div className="stack-md">
      <div className="section-header">
        <div>
          <h1 className="section-title">Personal Profile &amp; Annual Income Inputs</h1>
          <p className="section-subtitle">
            Enter your household profile, retirement balances, and annual income streams. All inputs
            stay locally in your browser and automatically guard against category double counting.
          </p>
        </div>
        <span className="badge badge-official">
          <ShieldCheck size={14} /> Local-Only Storage
        </span>
      </div>

      {validationIssues.length > 0 && (
        <div className="stack-sm">
          {validationIssues.map((issue, idx) => (
            <div
              key={`${issue.field}-${idx}`}
              className={`alert ${issue.severity === 'error' ? 'alert-error' : 'alert-warning'}`}
              role="alert"
            >
              <AlertTriangle size={18} />
              <div>
                <strong>{issue.severity === 'error' ? 'Input Guardrail:' : 'Planning Notice:'}</strong>{' '}
                {issue.message}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid-2">
        {/* MODULE 1: PERSONAL PROFILE */}
        <section className="card" aria-labelledby="profile-heading">
          <div className="card-header">
            <div>
              <h2 id="profile-heading" className="card-title">
                1. Personal Profile &amp; Account Balances
              </h2>
              <p className="card-desc">
                Select official IRS tax year, filing status, ages, and retirement account balances.
              </p>
            </div>
            <span className="badge badge-blue">Tax Year {profile.taxYear}</span>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="tax-year-select">Tax Year (Official IRS)</label>
              <select
                id="tax-year-select"
                className="select"
                value={profile.taxYear}
                onChange={(e) =>
                  updateProfile('taxYear', Number(e.target.value) as SupportedTaxYear)
                }
              >
                {SUPPORTED_TAX_YEARS.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr} (Official IRS Tables)
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="filing-status-select">Filing Status</label>
              <select
                id="filing-status-select"
                className="select"
                value={profile.filingStatus}
                onChange={(e) => updateProfile('filingStatus', e.target.value as FilingStatus)}
              >
                <option value="single">Single</option>
                <option value="mfj">Married Filing Jointly</option>
                <option value="mfs">Married Filing Separately</option>
                <option value="hoh">Head of Household</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="taxpayer-age">Age of Taxpayer (Year-End)</label>
              <input
                id="taxpayer-age"
                type="number"
                min={18}
                max={115}
                className="input num"
                value={profile.taxpayerAge}
                onChange={(e) =>
                  updateProfile('taxpayerAge', Math.max(18, Math.min(115, Number(e.target.value) || 65)))
                }
              />
              <span className="field-hint">
                Birth year est.: {profile.taxYear - profile.taxpayerAge}
              </span>
            </div>

            <div className="field">
              <label htmlFor="spouse-age">
                Age of Spouse {isMarried ? '(Year-End)' : '(N/A)'}
              </label>
              <input
                id="spouse-age"
                type="number"
                min={18}
                max={115}
                disabled={!isMarried}
                className="input num"
                value={profile.spouseAge}
                onChange={(e) =>
                  updateProfile('spouseAge', Math.max(18, Math.min(115, Number(e.target.value) || 65)))
                }
              />
              <span className="field-hint">
                {isMarried
                  ? `Age difference: ${profile.taxpayerAge - profile.spouseAge} yrs`
                  : 'Used only for married filing statuses'}
              </span>
            </div>

            <div className="field">
              <label htmlFor="state-select">State of Residence</label>
              <select
                id="state-select"
                className="select"
                value={profile.stateOfResidence}
                onChange={(e) => updateProfile('stateOfResidence', e.target.value)}
              >
                {US_STATES.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.name} ({st.code})
                  </option>
                ))}
              </select>
              <span className="field-hint">
                Informational only — federal income taxes calculated; state income taxes excluded.
              </span>
            </div>

            <CurrencyField
              id="prior-year-ira"
              label="Prior Dec 31 Trad. IRA (RMD Basis)"
              value={profile.priorYearEndIraBalance}
              hint="Used by IRS Pub. 590-B for current-year RMD"
              onChange={(val) => updateProfile('priorYearEndIraBalance', val)}
            />
          </div>

          {profile.filingStatus === 'mfs' && (
            <label className="checkbox-row" style={{ marginTop: '0.6rem' }}>
              <input
                id="mfs-lived-with-spouse"
                type="checkbox"
                checked={profile.mfsLivedWithSpouse}
                onChange={(e) => updateProfile('mfsLivedWithSpouse', e.target.checked)}
              />
              <span>
                Lived with spouse at any time during {profile.taxYear} (triggers stricter SSA/IRMAA
                &amp; Social Security rules)
              </span>
            </label>
          )}

          <div className="form-grid" style={{ marginTop: '0.85rem' }}>
            <div className="field">
              <label htmlFor="profile-taxpayer-medicare">Taxpayer Medicare Enrollment</label>
              <select
                id="profile-taxpayer-medicare"
                className="select"
                value={profile.taxpayerMedicareStatus ?? 'part_b_and_d'}
                onChange={(e) =>
                  updateProfile(
                    'taxpayerMedicareStatus',
                    e.target.value as PersonalProfile['taxpayerMedicareStatus'],
                  )
                }
              >
                <option value="part_b_and_d">Enrolled — Part B &amp; Part D</option>
                <option value="part_b_only">Enrolled — Part B Only (No Part D)</option>
                <option value="none">Not Enrolled in Medicare ($0 Premium)</option>
              </select>
            </div>

            {profile.filingStatus === 'mfj' && (
              <div className="field">
                <label htmlFor="profile-spouse-medicare">Spouse Medicare Enrollment</label>
                <select
                  id="profile-spouse-medicare"
                  className="select"
                  value={
                    profile.spouseMedicareStatus ??
                    (profile.bothSpousesOnMedicare ? 'part_b_and_d' : 'none')
                  }
                  onChange={(e) => {
                    const nextStatus = e.target.value as NonNullable<
                      PersonalProfile['spouseMedicareStatus']
                    >;
                    onProfileChange({
                      ...profile,
                      spouseMedicareStatus: nextStatus,
                      bothSpousesOnMedicare: nextStatus !== 'none',
                    });
                  }}
                >
                  <option value="part_b_and_d">Enrolled — Part B &amp; Part D</option>
                  <option value="part_b_only">Enrolled — Part B Only (No Part D)</option>
                  <option value="none">Not Enrolled in Medicare ($0 Premium)</option>
                </select>
              </div>
            )}
          </div>

          {profile.filingStatus === 'mfj' && (
            <div style={{ marginTop: '0.45rem' }}>
              <label className="checkbox-row">
                <input
                  id="spouse-sole-bene"
                  type="checkbox"
                  checked={profile.spouseIsSoleBeneficiary}
                  onChange={(e) => updateProfile('spouseIsSoleBeneficiary', e.target.checked)}
                />
                <span>
                  Spouse is sole primary IRA beneficiary for full year (enables IRS Table II if &gt;10 yrs younger)
                </span>
              </label>
            </div>
          )}

          <hr className="divider" />

          <h3 className="card-title" style={{ fontSize: '0.95rem', marginBottom: '0.75rem' }}>
            Current Retirement Account Balances
          </h3>
          <div className="form-grid-3">
            <CurrencyField
              id="trad-ira-balance"
              label="Traditional IRA Balance"
              value={profile.traditionalIraBalance}
              onChange={(val) =>
                onProfileChange({
                  ...profile,
                  traditionalIraBalance: val,
                  priorYearEndIraBalance:
                    profile.priorYearEndIraBalance === profile.traditionalIraBalance
                      ? val
                      : profile.priorYearEndIraBalance,
                })
              }
            />
            <CurrencyField
              id="roth-ira-balance"
              label="Roth IRA Balance"
              value={profile.rothIraBalance}
              onChange={(val) => updateProfile('rothIraBalance', val)}
            />
            <CurrencyField
              id="taxable-balance"
              label="Taxable Investments"
              value={profile.taxableBalance}
              onChange={(val) => updateProfile('taxableBalance', val)}
            />
          </div>

          <hr className="divider" />

          <div className="form-grid">
            <div className="field">
              <label className="checkbox-row">
                <input
                  id="use-itemized"
                  type="checkbox"
                  checked={profile.useItemizedDeductions}
                  onChange={(e) => updateProfile('useItemizedDeductions', e.target.checked)}
                />
                <span>Use Itemized Deductions (Schedule A)</span>
              </label>
              <span className="field-hint">
                If unchecked, the calculator applies the official IRS Standard Deduction + Age 65+ add-on.
              </span>
            </div>
            <CurrencyField
              id="itemized-deductions"
              label="Itemized Deductions Total"
              value={profile.itemizedDeductions}
              hint="Enter total allowable Schedule A deductions (SALT/medical floors not sub-calculated)."
              onChange={(val) => updateProfile('itemizedDeductions', val)}
            />
          </div>

          {selectedState?.hasBroadStateIncomeTax && (
            <div className="alert alert-info" style={{ marginTop: '1rem' }}>
              <Info size={16} />
              <div>
                <strong>Scope Notice ({selectedState.name}):</strong> This calculator models{' '}
                <strong>US Federal income tax, Social Security taxation, RMDs, and Medicare IRMAA</strong>{' '}
                only. State and local income taxes are not estimated.
              </div>
            </div>
          )}
        </section>

        {/* MODULE 2: INCOME INPUTS */}
        <section className="card" aria-labelledby="income-heading">
          <div className="card-header">
            <div>
              <h2 id="income-heading" className="card-title">
                2. Annual Income Inputs ({profile.taxYear})
              </h2>
              <p className="card-desc">
                Enter each income category once. Qualified dividends are treated as a subset of
                ordinary dividends per Form 1040 (Lines 3a &amp; 3b).
              </p>
            </div>
            <span className="badge badge-official">
              <CheckCircle2 size={13} /> Double-Count Guard
            </span>
          </div>

          <div className="form-grid">
            <CurrencyField
              id="inc-wages"
              label="Wages &amp; Salary (W-2)"
              value={income.wages}
              onChange={(val) => updateIncome('wages', val)}
            />
            <CurrencyField
              id="inc-pension"
              label="Pension &amp; Annuity Income"
              value={income.pensionIncome}
              hint="Taxable portion of pensions/annuities"
              onChange={(val) => updateIncome('pensionIncome', val)}
            />
            <CurrencyField
              id="inc-ss"
              label="Social Security Benefits (Gross)"
              value={income.socialSecurityBenefits}
              hint="Full SSA-1099 Box 5 amount; taxable share computed automatically (0%–85%)"
              onChange={(val) => updateIncome('socialSecurityBenefits', val)}
            />
            <CurrencyField
              id="inc-ira-wd"
              label="Traditional IRA Withdrawals"
              value={income.traditionalIraWithdrawals}
              hint={
                calculatedRmd > 0
                  ? `Exclude Roth conversions. Current-year est. RMD: ${formatCurrency(calculatedRmd)}`
                  : 'Exclude Roth conversions to avoid double counting'
              }
              onChange={(val) => updateIncome('traditionalIraWithdrawals', val)}
            />
            <CurrencyField
              id="inc-roth-conv"
              label="Roth IRA Conversions (Baseline)"
              value={income.rothConversions}
              hint="Ordinary taxable income; does not satisfy RMD"
              onChange={(val) => updateIncome('rothConversions', val)}
            />
            <CurrencyField
              id="inc-other"
              label="Other Ordinary Income"
              value={income.otherIncome}
              hint="Rental net income, non-qualified distributions, etc."
              onChange={(val) => updateIncome('otherIncome', val)}
            />
            <CurrencyField
              id="inc-taxable-int"
              label="Taxable Interest (Line 2b)"
              value={income.taxableInterest}
              onChange={(val) => updateIncome('taxableInterest', val)}
            />
            <CurrencyField
              id="inc-tax-exempt-int"
              label="Tax-Exempt Interest (Line 2a)"
              value={income.taxExemptInterest}
              hint="Excluded from AGI, but INCLUDED in SS Provisional Income & IRMAA MAGI"
              onChange={(val) => updateIncome('taxExemptInterest', val)}
            />
            <CurrencyField
              id="inc-ord-div"
              label="Ordinary Dividends (Line 3b — Total)"
              value={income.ordinaryDividends}
              hint={`Total dividends (includes qualified). Non-qualified: ${formatCurrency(nonQualifiedDividends)}`}
              onChange={(val) => updateIncome('ordinaryDividends', val)}
            />
            <CurrencyField
              id="inc-qual-div"
              label="Qualified Dividends (Line 3a — Subset)"
              value={income.qualifiedDividends}
              hasError={qualifiedError}
              hint="Subset of Ordinary Dividends taxed at preferential 0%/15%/20% rates"
              onChange={(val) => updateIncome('qualifiedDividends', val)}
            />
            <CurrencyField
              id="inc-stcg"
              label="Short-Term Capital Gains (≤ 1 yr)"
              value={income.shortTermCapitalGains}
              hint="Taxed at ordinary income rates"
              onChange={(val) => updateIncome('shortTermCapitalGains', val)}
            />
            <CurrencyField
              id="inc-ltcg"
              label="Long-Term Capital Gains (> 1 yr)"
              value={income.longTermCapitalGains}
              hint="Stacked on ordinary income at 0%/15%/20%"
              onChange={(val) => updateIncome('longTermCapitalGains', val)}
            />
          </div>

          <div className="alert alert-success" style={{ marginTop: '1rem' }}>
            <CheckCircle2 size={16} />
            <div>
              <strong>Double-Counting Protection Active:</strong> Ordinary dividends (
              {formatCurrency(income.ordinaryDividends)}) are split into{' '}
              <strong>{formatCurrency(Math.min(income.qualifiedDividends, income.ordinaryDividends))}</strong>{' '}
              qualified (preferential rates) + <strong>{formatCurrency(nonQualifiedDividends)}</strong>{' '}
              non-qualified (ordinary rates). Traditional IRA withdrawals and Roth conversions are tracked
              in separate lines.
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
