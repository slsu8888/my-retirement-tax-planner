import type {
  IncomeInputs,
  PersonalProfile,
  ProjectionAssumptions,
  SavedScenarioSnapshot,
} from '../engine/types';

const CURRENT_STATE_KEY = 'rtp_current_workspace_v1';
const SAVED_SCENARIOS_KEY = 'rtp_saved_scenarios_v1';

export interface WorkspaceState {
  profile: PersonalProfile;
  income: IncomeInputs;
  proposedRothConversion: number;
  assumptions: ProjectionAssumptions;
}

export function loadWorkspaceState(): WorkspaceState | null {
  try {
    const raw = window.localStorage.getItem(CURRENT_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkspaceState;
    if (!parsed || typeof parsed !== 'object' || !parsed.profile || !parsed.income || !parsed.assumptions) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveWorkspaceState(state: WorkspaceState): void {
  try {
    window.localStorage.setItem(CURRENT_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearAllLocalData(): void {
  try {
    window.localStorage.removeItem(CURRENT_STATE_KEY);
    window.localStorage.removeItem(SAVED_SCENARIOS_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function listSavedScenarios(): SavedScenarioSnapshot[] {
  try {
    const raw = window.localStorage.getItem(SAVED_SCENARIOS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNamedScenario(name: string, state: WorkspaceState): SavedScenarioSnapshot[] {
  const existing = listSavedScenarios();
  const snapshot: SavedScenarioSnapshot = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim() || `Scenario ${existing.length + 1}`,
    savedAt: new Date().toISOString(),
    profile: state.profile,
    income: state.income,
    proposedRothConversion: state.proposedRothConversion,
    assumptions: state.assumptions,
  };
  const updated = [snapshot, ...existing].slice(0, 25);
  try {
    window.localStorage.setItem(SAVED_SCENARIOS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

export function deleteNamedScenario(id: string): SavedScenarioSnapshot[] {
  const updated = listSavedScenarios().filter((s) => s.id !== id);
  try {
    window.localStorage.setItem(SAVED_SCENARIOS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }
  return updated;
}

export function downloadScenarioJson(name: string, state: WorkspaceState): void {
  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    name: name || 'retirement-tax-scenario',
    note: 'Generated locally by US Retirement Tax Planning Calculator. Contains user financial assumptions—store securely.',
    ...state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(name || 'retirement-tax-scenario').toLowerCase().replace(/[^a-z0-9-_]+/g, '-')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedScenarioJson(text: string): WorkspaceState | null {
  try {
    const parsed = JSON.parse(text);
    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.profile &&
      parsed.income &&
      parsed.assumptions &&
      typeof parsed.profile.taxYear === 'number' &&
      typeof parsed.profile.filingStatus === 'string'
    ) {
      return {
        profile: parsed.profile,
        income: parsed.income,
        proposedRothConversion:
          typeof parsed.proposedRothConversion === 'number' ? parsed.proposedRothConversion : 0,
        assumptions: parsed.assumptions,
      };
    }
    return null;
  } catch {
    return null;
  }
}
