import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { gameConfig, isSettingInRange } from '../../game/config/game-config';
import type { MatchSettings } from '../../game/config/game-config';
import type { MatchResult } from '../../game/simulation/battle';
import { formatMatchTime } from '../format-match-time';
import type { RegistrationState } from '../match-records/use-registration';
import { BattleInstructions } from './battle-controls';

function BattleDialog({ title, children, onCancel }: { title: string; children: ReactNode; onCancel?: () => void }) {
  const node = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = node.current;
    if (!dialog) {
      return;
    }

    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={node}
      className="battle-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onCancel?.();
      }}
    >
      <div className="battle-dialog-content">
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

function settingRange(key: keyof MatchSettings) {
  return `${gameConfig.settings.minimum[key]}–${gameConfig.settings.maximum[key]} seconds`;
}

const settingFields = [
  { key: 'sessionSeconds', label: 'Game session time' },
  { key: 'spawnIntervalSeconds', label: 'Enemy spawn time' },
] as const;

export function InstructionsDialog({ onClose }: { onClose: () => void }) {
  return (
    <BattleDialog title="Instructions" onCancel={onClose}>
      <BattleInstructions />
      <div className="battle-dialog-actions">
        <button className="battle-button battle-button-primary" type="button" onClick={onClose}>Done</button>
      </div>
    </BattleDialog>
  );
}

export function OptionsDialog({
  settings, muted, onSave, onClose,
}: {
  settings: MatchSettings;
  muted: boolean;
  onSave: (settings: MatchSettings, muted: boolean) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState({
    sessionSeconds: String(settings.sessionSeconds),
    spawnIntervalSeconds: String(settings.spawnIntervalSeconds),
  });
  const [invalid, setInvalid] = useState<keyof MatchSettings | null>(null);
  const [draftMuted, setDraftMuted] = useState(muted);
  const fieldId = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const values = {
      sessionSeconds: Number(draft.sessionSeconds),
      spawnIntervalSeconds: Number(draft.spawnIntervalSeconds),
    };

    for (const { key } of settingFields) {
      if (!isSettingInRange(key, values[key])) {
        setInvalid(key);
        document.getElementById(`${fieldId}-${key}`)?.focus();
        return;
      }
    }

    onSave(values, draftMuted);
  }

  return (
    <BattleDialog title="Options" onCancel={onClose}>
      <p>Match settings apply to the next battle.</p>
      <form className="battle-options" onSubmit={submit} noValidate>
        {settingFields.map(({ key, label }) => {
          const id = `${fieldId}-${key}`;
          return (
            <div className="battle-option" key={key}>
              <label htmlFor={id}>{label}</label>
              <input
                id={id}
                type="number"
                min={gameConfig.settings.minimum[key]}
                max={gameConfig.settings.maximum[key]}
                step={1}
                value={draft[key]}
                aria-invalid={invalid === key}
                aria-describedby={invalid === key ? `${id}-range ${id}-error` : `${id}-range`}
                onChange={(event) => {
                  setDraft({ ...draft, [key]: event.target.value });
                  if (invalid === key) {
                    setInvalid(null);
                  }
                }}
              />
              <small id={`${id}-range`}>{settingRange(key)}</small>
              {invalid === key && <p id={`${id}-error`} className="battle-form-error" role="alert">Enter a whole number within this range.</p>}
            </div>
          );
        })}
        <label className="battle-mute">
          <input type="checkbox" checked={draftMuted} onChange={(event) => setDraftMuted(event.target.checked)} />
          Mute sound effects
        </label>
        <div className="battle-dialog-actions">
          <button className="battle-button battle-button-primary" type="submit">Save Options</button>
          <button className="battle-button" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </BattleDialog>
  );
}

export function PauseDialog({
  onResume, onOptions, onMainMenu,
}: {
  onResume: () => void;
  onOptions: () => void;
  onMainMenu: () => void;
}) {
  return (
    <BattleDialog title="Paused">
      <div className="battle-dialog-actions">
        <button className="battle-button battle-button-primary" type="button" onClick={onResume}>Resume</button>
        <button className="battle-button" type="button" onClick={onOptions}>Options</button>
        <button className="battle-button" type="button" onClick={onMainMenu}>Main Menu</button>
      </div>
    </BattleDialog>
  );
}

export function ResultDialog({
  result, saved, registration, onRetry, onPlayAgain, onMainMenu,
}: {
  result: MatchResult;
  saved: boolean;
  registration: RegistrationState;
  onRetry: () => void;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}) {
  const messages = {
    sending: 'Registering match…',
    pending: 'Registration pending.',
    registered: 'Match registered.',
    local: 'Registration has not been sent.',
    error: 'Registration failed.',
  };
  return (
    <BattleDialog title="Match complete" onCancel={onMainMenu}>
      <p className="battle-result-reason">{result.reason === 'time' ? 'Time expired' : 'Ship sunk'}</p>
      <dl className="battle-result">
        <div><dt>Total score</dt><dd>{result.score}</dd></div>
        <div><dt>Time played</dt><dd>{formatMatchTime(result.durationSeconds)}</dd></div>
      </dl>
      <p className="battle-result-status">{saved ? 'Saved locally' : 'Available for this visit'}</p>
      <p className="battle-result-registration" role="status">{messages[registration.phase]}</p>
      {registration.phase === 'error' && <p role="alert">{registration.message}</p>}
      <div className="battle-dialog-actions">
        {registration.phase !== 'registered' && registration.phase !== 'sending' && (
          <button className="battle-button" type="button" onClick={onRetry}>Retry registration</button>
        )}
        <button className="battle-button battle-button-primary" type="button" onClick={onPlayAgain}>Play Again</button>
        <button className="battle-button" type="button" onClick={onMainMenu}>Main Menu</button>
      </div>
    </BattleDialog>
  );
}
