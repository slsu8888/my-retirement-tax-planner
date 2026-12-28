import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Calculator,
  CalendarClock,
  Download,
  HeartPulse,
  Landmark,
  Printer,
  Save,
  ShieldCheck,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { DEFAULT_WORKSPACE_STATE } from './data/presets';
import { calculateFederalTax } from './engine/federalTax';
import { calculateIrmaaForProfile } from './engine/irmaa';
import { runAllScenarios } from './engine/projection';
import { calculateRmd } from './engine/rmd';
import { analyzeRothConversion } from './engine/rothConversion';
import { validateInputs } from './engine/validation';
import { ProfileAndIncomeView } from './components/profile/ProfileAndIncomeView';
import { FederalTaxView } from './components/calculators/FederalTaxView';
import { RothConversionView } from './components/calculators/RothConversionView';
import { IrmaaView } from './components/calculators/IrmaaView';
import { RmdView } from './components/calculators/RmdView';
import { MultiYearPlannerView } from './components/planner/MultiYearPlannerView';
import { ScenarioComparisonView } from './components/planner/ScenarioComparisonView';
import { ScenarioManagerModal } from './components/export/ScenarioManagerModal';
import { OfficialSourcesModal } from './components/reference/OfficialSourcesModal';
import { PrintReportSection } from './components/export/PrintReportSection';
import { exportSummaryCsv } from './utils/csv';
import { formatCurrency, formatPercent } from './utils/format';
import {
  loadWorkspaceState,
  saveWorkspaceState,
  type WorkspaceState,
} from './utils/storage';

type TabId =
  | 'profile'
  | 'federal'
  | 'roth'
  | 'irmaa'
  | 'rmd'
  | 'planner'
  | 'scenarios';

const NAV_TABS: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
  { id: 'profile', label: 'Profile & Income', icon: <UserCheck size={16} /> },
  { id: 'federal', label: 'Federal Tax', icon: <Calculator size={16} /> },
  { id: 'roth', label: 'Roth Conversion', icon: <ArrowLeftRight size={16} /> },
  { id: 'irmaa', label: 'Medicare IRMAA', icon: <HeartPulse size={16} /> },
  { id: 'rmd', label: 'RMD Calculator', icon: <CalendarClock size={16} /> },
  { id: 'planner', label: 'Multi-Year (70–95)', icon: <TrendingUp size={16} /> },
  { id: 'scenarios', label: 'Scenarios A / B / C', icon: <BarChart3 size={16} /> },
];

export function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => {
    return loadWorkspaceState() ?? DEFAULT_WORKSPACE_STATE;
  });
  const [activeTab, setActiveTab] = useState<TabId>('profile');
  const [showScenarioModal, setShowScenarioModal] = useState(false);
  const [showSourcesModal, setShowSourcesModal] = useState(false);

  // Persist user inputs strictly locally in browser localStorage
  useEffect(() => {
    saveWorkspaceState(workspace);
  }, [workspace]);

  const { profile, income, proposedRothConversion, assumptions } = workspace;

  const rmdResult = useMemo(
    () =>
      calculateRmd({
        taxYear: profile.taxYear,
        ownerAge: profile.taxpayerAge,
        priorYearEndBalance: profile.priorYearEndIraBalance,
        spouseIsSoleBeneficiary: profile.spouseIsSoleBeneficiary,
        spouseAge: profile.spouseAge,
        isMarried: profile.filingStatus === 'mfj' || profile.filingStatus === 'mfs',
      }),
    [profile],
  );

  const validationIssues = useMemo(
    () => validateInputs(profile, income, rmdResult.rmdAmount),
    [profile, income, rmdResult.rmdAmount],
  );

  const federalTaxResult = useMemo(
    () => calculateFederalTax(profile, income),
    [profile, income],
  );

  const irmaaResult = useMemo(
    () => calculateIrmaaForProfile(profile, federalTaxResult.magiDefinitions.irmaaMagi),
    [profile, federalTaxResult.magiDefinitions.irmaaMagi],
  );

  const rothAnalysis = useMemo(
    () => analyzeRothConversion(profile, income, proposedRothConversion),
    [profile, income, proposedRothConversion],
  );

  const scenarios = useMemo(
    () => runAllScenarios(profile, income, assumptions),
    [profile, income, assumptions],
  );

  return (
    <div className="app-shell">
      {/* Top Executive Header */}
      <header className="top-header">
        <div className="top-header-inner">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">
              <Landmark size={20} />
            </div>
            <div>
              <div className="brand-title">US Retirement Tax Planning Calculator</div>
              <div className="brand-subtitle">
                <span>Official IRS (2024–2027) · CMS &amp; SSA IRMAA (2025–2027)</span>
                <span className="badge badge-official" style={{ padding: '0.1rem 0.5rem', fontSize: '0.7rem' }}>
                  <ShieldCheck size={12} /> 100% Local Privacy
                </span>
              </div>
            </div>
          </div>

          <div className="header-actions no-print">
            <button
              type="button"
              id="btn-open-sources"
              className="btn btn-sm"
              onClick={() => setShowSourcesModal(true)}
            >
              <BookOpen size={14} /> Official Sources
            </button>
            <button
              type="button"
              id="btn-open-scenarios"
              className="btn btn-sm btn-soft-blue"
              onClick={() => setShowScenarioModal(true)}
            >
              <Save size={14} /> Save / Load
            </button>
            <button
              type="button"
              id="btn-export-csv"
              className="btn btn-sm"
              onClick={() =>
                exportSummaryCsv(profile, federalTaxResult, irmaaResult, rmdResult, scenarios)
              }
            >
              <Download size={14} /> Export CSV
            </button>
            <button
              type="button"
              id="btn-print-report"
              className="btn btn-sm btn-primary"
              onClick={() => window.print()}
            >
              <Printer size={14} /> Print Report
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="module-nav-bar no-print" aria-label="Calculator modules">
          <div className="module-nav-inner">
            {NAV_TABS.map((tab) => (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                type="button"
                className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
                aria-current={activeTab === tab.id ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </nav>

        {/* Live At-a-Glance Metric Strip */}
        <div className="summary-strip no-print">
          <div className="summary-strip-inner">
            <div className="strip-metrics">
              <div className="strip-item">
                <span className="strip-label">Tax Year</span>
                <span className="strip-value num">{profile.taxYear}</span>
              </div>
              <div className="strip-item">
                <span className="strip-label">AGI</span>
                <span className="strip-value num">{formatCurrency(federalTaxResult.agi)}</span>
              </div>
              <div className="strip-item">
                <span className="strip-label">Est. Federal Tax</span>
                <span className="strip-value blue num">
                  {formatCurrency(federalTaxResult.totalFederalTax)}
                </span>
              </div>
              <div className="strip-item">
                <span className="strip-label">Marginal / Effective</span>
                <span className="strip-value num">
                  {formatPercent(federalTaxResult.marginalOrdinaryRate, 0)} /{' '}
                  {formatPercent(federalTaxResult.effectiveTaxRateOnGross, 1)}
                </span>
              </div>
              <div className="strip-item">
                <span className="strip-label">
                  IRMAA ({irmaaResult.applicablePremiumYear})
                </span>
                <span
                  className={`strip-value num ${
                    irmaaResult.totalIrmaaAnnualHousehold > 0 ? 'amber' : 'green'
                  }`}
                >
                  {irmaaResult.partBEnrolledCount === 0
                    ? 'Not Enrolled ($0)'
                    : `${formatCurrency(irmaaResult.totalIrmaaAnnualHousehold)}/yr`}
                </span>
              </div>
              <div className="strip-item">
                <span className="strip-label">Est. RMD</span>
                <span className="strip-value num">
                  {rmdResult.isRmdRequired ? formatCurrency(rmdResult.rmdAmount) : 'Not Due'}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <span className="badge badge-official">Federal Tax: Official {profile.taxYear}</span>
              <span
                className={`badge ${
                  irmaaResult.status === 'official' ? 'badge-official' : 'badge-unannounced'
                }`}
              >
                IRMAA {irmaaResult.applicablePremiumYear}:{' '}
                {irmaaResult.status === 'official' ? 'Official' : 'Unannounced'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Module Workspace */}
      <main className="workspace-main">
        {activeTab === 'profile' && (
          <ProfileAndIncomeView
            profile={profile}
            income={income}
            validationIssues={validationIssues}
            calculatedRmd={rmdResult.rmdAmount}
            onProfileChange={(nextProfile) =>
              setWorkspace((prev) => ({ ...prev, profile: nextProfile }))
            }
            onIncomeChange={(nextIncome) =>
              setWorkspace((prev) => ({ ...prev, income: nextIncome }))
            }
          />
        )}

        {activeTab === 'federal' && (
          <FederalTaxView profile={profile} tax={federalTaxResult} />
        )}

        {activeTab === 'roth' && (
          <RothConversionView
            profile={profile}
            income={income}
            proposedConversion={proposedRothConversion}
            onProposedConversionChange={(val) =>
              setWorkspace((prev) => ({ ...prev, proposedRothConversion: val }))
            }
          />
        )}

        {activeTab === 'irmaa' && (
          <IrmaaView
            profile={profile}
            irmaa={irmaaResult}
            proposedConversion={proposedRothConversion}
            rothAnalysis={rothAnalysis}
            onProfileChange={(nextProfile) =>
              setWorkspace((prev) => ({ ...prev, profile: nextProfile }))
            }
            onProposedConversionChange={(val) =>
              setWorkspace((prev) => ({ ...prev, proposedRothConversion: val }))
            }
          />
        )}

        {activeTab === 'rmd' && (
          <RmdView
            profile={profile}
            rmd={rmdResult}
            onProfileChange={(nextProfile) =>
              setWorkspace((prev) => ({ ...prev, profile: nextProfile }))
            }
          />
        )}

        {activeTab === 'planner' && (
          <MultiYearPlannerView
            assumptions={assumptions}
            scenarios={scenarios}
            onAssumptionsChange={(nextAssumptions) =>
              setWorkspace((prev) => ({ ...prev, assumptions: nextAssumptions }))
            }
          />
        )}

        {activeTab === 'scenarios' && (
          <ScenarioComparisonView assumptions={assumptions} scenarios={scenarios} />
        )}

        {/* Consolidated Print-Only Report */}
        <PrintReportSection
          profile={profile}
          tax={federalTaxResult}
          irmaa={irmaaResult}
          rmd={rmdResult}
          scenarios={scenarios}
        />
      </main>

      {/* Persistent Disclaimer Footer */}
      <footer className="app-footer no-print">
        <div className="app-footer-inner">
          <div>
            <strong>Educational Planning Tool — Not Professional Tax Advice:</strong> Estimates are
            computed strictly locally in your browser using official IRS, CMS, and SSA tables for
            published years and clearly labeled projections for 2028+. State taxes, AMT, and credits
            are excluded. Consult a qualified CPA or tax advisor before acting.
          </div>
          <div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowSourcesModal(true)}
            >
              View Sources &amp; Scope
            </button>
          </div>
        </div>
      </footer>

      {showScenarioModal && (
        <ScenarioManagerModal
          currentState={workspace}
          onLoadState={(next) => setWorkspace(next)}
          onResetDefault={() => setWorkspace(DEFAULT_WORKSPACE_STATE)}
          onClose={() => setShowScenarioModal(false)}
        />
      )}

      {showSourcesModal && (
        <OfficialSourcesModal onClose={() => setShowSourcesModal(false)} />
      )}
    </div>
  );
}

export default App;
