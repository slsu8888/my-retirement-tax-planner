import React, { useRef, useState } from 'react';
import { Download, FolderOpen, Save, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import { SAMPLE_PRESETS } from '../../data/presets';
import type { SavedScenarioSnapshot } from '../../engine/types';
import {
  clearAllLocalData,
  deleteNamedScenario,
  downloadScenarioJson,
  listSavedScenarios,
  parseImportedScenarioJson,
  saveNamedScenario,
  type WorkspaceState,
} from '../../utils/storage';
import { formatCurrency } from '../../utils/format';

interface ScenarioManagerModalProps {
  currentState: WorkspaceState;
  onLoadState: (next: WorkspaceState) => void;
  onResetDefault: () => void;
  onClose: () => void;
}

export const ScenarioManagerModal: React.FC<ScenarioManagerModalProps> = ({
  currentState,
  onLoadState,
  onResetDefault,
  onClose,
}) => {
  const [scenarioName, setScenarioName] = useState('');
  const [savedList, setSavedList] = useState<SavedScenarioSnapshot[]>(() => listSavedScenarios());
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveLocal = () => {
    const updated = saveNamedScenario(
      scenarioName || `Plan ${currentState.profile.taxYear} (${currentState.profile.filingStatus.toUpperCase()})`,
      currentState,
    );
    setSavedList(updated);
    setScenarioName('');
    setFeedback({ type: 'success', text: 'Scenario saved locally in your browser.' });
  };

  const handleDelete = (id: string) => {
    setSavedList(deleteNamedScenario(id));
    setFeedback({ type: 'success', text: 'Saved scenario removed from local storage.' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseImportedScenarioJson(text);
    if (parsed) {
      onLoadState(parsed);
      setFeedback({ type: 'success', text: `Loaded scenario from "${file.name}".` });
    } else {
      setFeedback({
        type: 'error',
        text: 'Invalid scenario JSON file. Please select a file previously exported by this calculator.',
      });
    }
    e.target.value = '';
  };

  const handleClearAll = () => {
    clearAllLocalData();
    setSavedList([]);
    onResetDefault();
    setFeedback({
      type: 'success',
      text: 'All local browser data cleared and reset to default synthetic sample.',
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="scenario-modal-title">
      <div className="modal-panel">
        <div className="modal-header">
          <div>
            <h2 id="scenario-modal-title" className="card-title">
              Save, Load &amp; Privacy Controls
            </h2>
            <p className="card-desc">
              100% browser-local storage — no financial data is ever sent to any external server.
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body stack-md">
          {feedback && (
            <div className={`alert ${feedback.type === 'success' ? 'alert-success' : 'alert-error'}`}>
              <ShieldCheck size={16} />
              <div>{feedback.text}</div>
            </div>
          )}

          {/* Save Current Scenario */}
          <div className="stack-sm">
            <h3 className="card-title" style={{ fontSize: '0.95rem' }}>
              Save Current Scenario
            </h3>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <input
                type="text"
                className="input"
                style={{ flex: 1, minWidth: '200px' }}
                placeholder="Scenario name (e.g., 2026 Base Plan)"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
              />
              <button type="button" className="btn btn-primary" onClick={handleSaveLocal}>
                <Save size={15} /> Save Locally
              </button>
              <button
                type="button"
                className="btn btn-soft-blue"
                onClick={() => downloadScenarioJson(scenarioName || 'retirement-tax-scenario', currentState)}
              >
                <Download size={15} /> Export JSON
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={15} /> Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={handleImportFile}
              />
            </div>
          </div>

          <hr className="divider" />

          {/* Saved Local Scenarios */}
          <div className="stack-sm">
            <h3 className="card-title" style={{ fontSize: '0.95rem' }}>
              Saved in This Browser ({savedList.length})
            </h3>
            {savedList.length === 0 ? (
              <p className="text-muted" style={{ fontSize: '0.84rem', margin: 0 }}>
                No saved snapshots yet. Save your current scenario above to compare or revisit later.
              </p>
            ) : (
              <div className="stack-sm">
                {savedList.map((snap) => (
                  <div
                    key={snap.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: '0.65rem 0.85rem',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{snap.name}</div>
                      <div className="text-muted" style={{ fontSize: '0.76rem' }}>
                        Tax Year {snap.profile.taxYear} · {snap.profile.filingStatus.toUpperCase()} ·
                        Trad. IRA {formatCurrency(snap.profile.traditionalIraBalance)} · Saved{' '}
                        {new Date(snap.savedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button
                        type="button"
                        className="btn btn-soft-blue btn-sm"
                        onClick={() => {
                          onLoadState({
                            profile: snap.profile,
                            income: snap.income,
                            proposedRothConversion: snap.proposedRothConversion,
                            assumptions: snap.assumptions,
                          });
                          onClose();
                        }}
                      >
                        <FolderOpen size={13} /> Load
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => handleDelete(snap.id)}
                        aria-label={`Delete ${snap.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <hr className="divider" />

          {/* Synthetic Sample Profiles */}
          <div className="stack-sm">
            <h3 className="card-title" style={{ fontSize: '0.95rem' }}>
              Load Illustrative Sample Profile (Synthetic Data)
            </h3>
            {SAMPLE_PRESETS.map((preset) => (
              <div
                key={preset.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  padding: '0.65rem 0.85rem',
                  background: 'var(--bg-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>{preset.label}</div>
                  <div className="text-muted" style={{ fontSize: '0.76rem' }}>
                    {preset.description}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    onLoadState(preset.state);
                    onClose();
                  }}
                >
                  Load Sample
                </button>
              </div>
            ))}
          </div>

          <hr className="divider" />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <span className="text-muted" style={{ fontSize: '0.78rem' }}>
              Erase all saved scenarios and cached inputs from this browser.
            </span>
            <button type="button" className="btn btn-danger-outline btn-sm" onClick={handleClearAll}>
              <Trash2 size={14} /> Clear All Local Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
