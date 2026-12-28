export type FilingStatus = 'single' | 'mfj' | 'mfs' | 'hoh';

export type SupportedTaxYear = 2024 | 2025 | 2026 | 2027;

export type SupportedIrmaaYear = 2025 | 2026 | 2027;

export type ParameterStatus = 'official' | 'projected' | 'unannounced';

export interface OfficialSourceMeta {
  title: string;
  citation: string;
  url: string;
  effectiveDate: string;
  publishedDate: string;
  notes?: string;
}

export interface TaxBracket {
  rate: number;
  min: number;
  max: number; // Infinity for top bracket
}

export interface CapitalGainsThresholds {
  zeroPercentMax: number;
  fifteenPercentMax: number;
}

export interface EnhancedSeniorDeductionRules {
  effectiveYears: string;
  amountPerEligibleSenior: number;
  phaseoutRate: number;
  magiThresholds: Record<FilingStatus, number | null>; // null = ineligible (MFS)
  source: OfficialSourceMeta;
}

export interface TaxYearParameters {
  year: SupportedTaxYear;
  status: 'official';
  sources: OfficialSourceMeta[];
  standardDeduction: Record<FilingStatus, number>;
  additionalStandardDeduction65OrBlind: {
    unmarried: number; // Single or HOH
    married: number;   // MFJ or MFS (per eligible individual)
  };
  enhancedSeniorDeduction: EnhancedSeniorDeductionRules | null;
  ordinaryBrackets: Record<FilingStatus, TaxBracket[]>;
  capitalGainsBrackets: Record<FilingStatus, CapitalGainsThresholds>;
  niitThreshold: Record<FilingStatus, number>;
  niitRate: number;
}

export interface IrmaaTier {
  tierIndex: number;
  label: string;
  singleMin: number;
  singleMax: number; // Infinity for top tier
  mfjMin: number;
  mfjMax: number;
  partBMonthlyAdjustment: number;
  partBTotalMonthlyPremium: number;
  partDMonthlyAdjustment: number;
}

export interface IrmaaMfsTier {
  tierIndex: number;
  label: string;
  min: number;
  max: number;
  partBMonthlyAdjustment: number;
  partBTotalMonthlyPremium: number;
  partDMonthlyAdjustment: number;
}

export interface IrmaaYearParameters {
  premiumYear: SupportedIrmaaYear;
  lookbackTaxYear: number;
  status: 'official';
  source: OfficialSourceMeta;
  partBStandardMonthlyPremium: number;
  partBAnnualDeductible: number;
  tiers: IrmaaTier[];
  mfsLivedWithSpouseTiers: IrmaaMfsTier[];
}

export type MedicareEnrollmentStatus = 'none' | 'part_b_only' | 'part_b_and_d';

export interface PersonalProfile {
  taxYear: SupportedTaxYear;
  filingStatus: FilingStatus;
  mfsLivedWithSpouse: boolean;
  taxpayerAge: number;
  spouseAge: number;
  stateOfResidence: string;
  traditionalIraBalance: number;
  rothIraBalance: number;
  taxableBalance: number;
  itemizedDeductions: number;
  useItemizedDeductions: boolean;
  spouseIsSoleBeneficiary: boolean;
  priorYearEndIraBalance: number; // Dec 31 prior year balance for RMD
  bothSpousesOnMedicare: boolean;
  taxpayerMedicareStatus?: MedicareEnrollmentStatus;
  spouseMedicareStatus?: MedicareEnrollmentStatus;
}

export interface IncomeInputs {
  wages: number;
  pensionIncome: number;
  socialSecurityBenefits: number;
  traditionalIraWithdrawals: number;
  rothConversions: number;
  taxableInterest: number;
  taxExemptInterest: number;
  ordinaryDividends: number;
  qualifiedDividends: number; // Subset of ordinaryDividends (Form 1040 3a vs 3b)
  shortTermCapitalGains: number;
  longTermCapitalGains: number;
  otherIncome: number;
}

export interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface SocialSecurityTaxResult {
  grossBenefits: number;
  provisionalIncome: number;
  baseThreshold: number;
  upperThreshold: number;
  taxableAmount: number;
  taxablePercent: number;
  tierDescription: string;
}

export interface BracketSlice {
  rate: number;
  bracketMin: number;
  bracketMax: number;
  ordinaryAmountInBracket: number;
  ordinaryTaxInBracket: number;
  capacityRemaining: number;
}

export interface CapitalGainsSlice {
  rate: number;
  amount: number;
  tax: number;
  thresholdMax: number;
}

export interface FederalTaxResult {
  taxYear: SupportedTaxYear;
  filingStatus: FilingStatus;
  parameterStatus: ParameterStatus;
  grossEconomicIncome: number;
  form1040TotalIncome: number;
  socialSecurity: SocialSecurityTaxResult;
  agi: number;
  magiDefinitions: {
    provisionalIncome: number;
    irmaaMagi: number;
    niitMagi: number;
    seniorDeductionMagi: number;
  };
  deductions: {
    baseStandardDeduction: number;
    ageBasedStandardDeduction: number;
    totalStandardDeduction: number;
    itemizedDeductions: number;
    deductionMethodUsed: 'standard' | 'itemized';
    primaryDeductionTaken: number;
    enhancedSeniorDeductionEligibleCount: number;
    enhancedSeniorDeductionMax: number;
    enhancedSeniorDeductionAllowed: number;
    totalDeductionsTaken: number;
  };
  taxableIncome: number;
  ordinaryTaxableIncome: number;
  preferentialIncome: number;
  nonQualifiedDividends: number;
  ordinaryIncomeTax: number;
  preferentialCapitalGainsTax: number;
  netInvestmentIncome: number;
  niitTax: number;
  totalFederalTax: number;
  ordinaryBracketBreakdown: BracketSlice[];
  capitalGainsBreakdown: CapitalGainsSlice[];
  marginalOrdinaryRate: number;
  marginalCapitalGainsRate: number;
  effectiveTaxRateOnGross: number;
  effectiveTaxRateOnAgi: number;
  currentBracketCap: number;
  remainingCurrentBracketCapacity: number;
  nextOrdinaryBracketRate: number | null;
}

export interface PersonMedicareCost {
  role: 'taxpayer' | 'spouse';
  enrollmentStatus: MedicareEnrollmentStatus;
  enrolledInPartB: boolean;
  enrolledInPartD: boolean;
  partBStandardMonthly: number;
  partBIrmaaMonthly: number;
  partBTotalMonthly: number;
  partDIrmaaMonthly: number;
  totalIrmaaMonthly: number;
  totalIrmaaAnnual: number;
  totalPartBAndPartDIrmaaAnnual: number;
}

export interface IrmaaResult {
  taxYear: number;
  applicablePremiumYear: number;
  irmaaMagi: number;
  status: ParameterStatus;
  referenceYearUsed: SupportedIrmaaYear;
  statusNote: string;
  source: OfficialSourceMeta;
  tierIndex: number;
  tierLabel: string;
  beneficiaryCount: number;
  partBEnrolledCount: number;
  partDEnrolledCount: number;
  taxpayerBreakdown: PersonMedicareCost;
  spouseBreakdown: PersonMedicareCost | null;
  partBStandardMonthlyPerPerson: number;
  partBIrmaaMonthlyPerPerson: number;
  partBTotalMonthlyPerPerson: number;
  partDIrmaaMonthlyPerPerson: number;
  totalIrmaaMonthlyPerPerson: number;
  totalIrmaaAnnualPerPerson: number;
  totalPartBAnnualHousehold: number;
  totalPartDIrmaaAnnualHousehold: number;
  totalIrmaaAnnualHousehold: number;
  totalMedicareBaseAndIrmaaAnnualHousehold: number;
  nextThresholdMagi: number | null;
  distanceToNextCliff: number | null;
  nextTierAnnualHouseholdIncrease: number | null;
  tiersForDisplay: Array<{
    tierIndex: number;
    label: string;
    min: number;
    max: number;
    partBTotalMonthlyPerPerson: number;
    partBIrmaaMonthly: number;
    partDIrmaaMonthly: number;
    annualIrmaaHousehold: number;
    annualTotalPremiumHousehold: number;
    isCurrent: boolean;
  }>;
}

export interface RmdResult {
  taxYear: number;
  ownerAge: number;
  birthYear: number;
  rmdStartAge: number;
  isRmdRequired: boolean;
  priorYearEndBalance: number;
  tableUsed: 'Table III (Uniform Lifetime)' | 'Table II (Joint Life & Last Survivor)' | 'Not Yet Required' | 'Table II Unsupported Age Pair';
  isSpouseExceptionActive: boolean;
  ageDifferenceYears: number | null;
  distributionPeriod: number | null;
  rmdPercentage: number;
  rmdAmount: number;
  startAgeNote: string;
  source: OfficialSourceMeta;
  unsupportedReason?: string;
}

export interface OrdinaryBracketRoom {
  rate: number;
  bracketMin: number;
  bracketMax: number;
  filledBeforeConversion: number;
  remainingBeforeConversion: number;
  filledAfterConversion: number;
  remainingAfterConversion: number;
  conversionToFillFromZero: number;
  isCurrentAfterConversion: boolean;
}

export interface RothConversionAnalysis {
  proposedConversion: number;
  baselineTax: FederalTaxResult;
  withConversionTax: FederalTaxResult;
  additionalFederalTax: number;
  ordinaryTaxIncrease: number;
  preferentialTaxIncrease: number;
  niitTaxIncrease: number;
  effectiveMarginalConversionRate: number;
  differsFromOrdinaryBracketRate: boolean;
  rateDifferenceReasons: string[];
  remainingCurrentBracketCapacityAfter: number;
  bracketRoomBreakdown: OrdinaryBracketRoom[];
  baselineIrmaa: IrmaaResult;
  withConversionIrmaa: IrmaaResult;
  additionalAnnualIrmaaHousehold: number;
  combinedTaxAndIrmaaCost: number;
  combinedEffectiveRate: number;
  recommendedBracketFillAmount: number;
  recommendedIrmaaSafeAmount: number | null;
  triggersIrmaaJump: boolean;
  socialSecurityTaxIncrease: number;
  seniorDeductionReduction: number;
}

export interface ProjectionAssumptions {
  startAge: number; // default 70
  endAge: number;   // default 95
  investmentReturnRate: number; // e.g. 0.06
  inflationRate: number;        // e.g. 0.025
  annualSpending: number;       // today's dollars
  socialSecurityCola: number;   // e.g. 0.025
  targetBracketRate: number;    // e.g. 0.22 or 0.24 for Scenario B
  irmaaMaxTierIndex: number;    // 0 = stay below first IRMAA cliff, 1 = tier 1, etc. for Scenario C
  taxBracketInflationRate: number; // inflation indexing for projected years beyond official tables
}

export interface ProjectionYearRow {
  calendarYear: number;
  age: number;
  spouseAge: number;
  taxRuleStatus: 'official' | 'projected';
  irmaaRuleStatus: 'official' | 'projected';
  beginningTraditionalIra: number;
  beginningRothIra: number;
  beginningTaxable: number;
  rmdAmount: number;
  rothConversion: number;
  iraWithdrawalForSpending: number;
  taxableWithdrawal: number;
  rothWithdrawal: number;
  socialSecurityGross: number;
  pensionAndOtherIncome: number;
  spendingTarget: number;
  agi: number;
  irmaaMagi: number;
  federalTax: number;
  irmaaAnnualCost: number;
  cumulativeFederalTax: number;
  cumulativeIrmaaCost: number;
  endingTraditionalIra: number;
  endingRothIra: number;
  endingTaxable: number;
  endingTotalBalance: number;
}

export type ScenarioId = 'A' | 'B' | 'C';

export interface ScenarioSummary {
  id: ScenarioId;
  name: string;
  description: string;
  rows: ProjectionYearRow[];
  totalFederalTaxes: number;
  totalIrmaaCosts: number;
  totalCombinedCosts: number;
  totalRothConversions: number;
  endingTraditionalIra: number;
  endingRothIra: number;
  endingTaxable: number;
  endingTotalBalance: number;
}

export interface SavedScenarioSnapshot {
  id: string;
  name: string;
  savedAt: string;
  profile: PersonalProfile;
  income: IncomeInputs;
  proposedRothConversion: number;
  assumptions: ProjectionAssumptions;
}
