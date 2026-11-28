import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ArenaController, BattleHudSnapshot } from '../../game/rendering/mount-arena';
import type { BattleAction, BattleSound, MatchResult } from '../../game/simulation/battle';
import type { MatchSettings } from '../../game/config/game-config';
import { createBattleAudio } from '../../game/audio/battle-audio';
import { BattleControls } from './battle-controls';
import { InstructionsDialog, OptionsDialog, PauseDialog, ResultDialog } from './battle-dialogs';
import { formatMatchTime } from '../format-match-time';
import { playerId, readLastResult, readMute, readSettings, saveLastResult, saveMute, saveSettings } from './battle-storage';
import { RecordsPanel } from '../match-records/records-panel';
import { useRegistration } from '../match-records/use-registration';
import './battle.css';

import healthIcon from '../../../reference/assets/png/default/ui/hud/icon_heart.png';
import scoreIcon from '../../../reference/assets/png/default/ui/hud/icon_score.png';
import timeIcon from '../../../reference/assets/png/default/ui/hud/icon_time.png';
import pauseIcon from '../../../reference/assets/png/default/ui/controls/icon_pause.png';

type ArenaStatus = 'loading' | 'ready' | 'error';
type LastResult = { result: MatchResult; saved: boolean };
const harborTabs = [
  { id: 'harbor', label: 'Harbor' },
  { id: 'ranking', label: 'Ranking' },
  { id: 'history', label: 'Match History' },
] as const;
type HarborTab = (typeof harborTabs)[number]['id'];

function BattleHud({ snapshot, onPause }: { snapshot: BattleHudSnapshot; onPause: () => void }) {
  return (
    <div className="battle-hud" aria-label="Match statistics" role="group">
      <dl className="battle-hud-stats">
        <div className="battle-stat">
          <img src={healthIcon} alt="" />
          <dt>Health</dt>
          <dd>{snapshot.health} / {snapshot.maxHealth}</dd>
        </div>
        <div className="battle-stat">
          <img src={scoreIcon} alt="" />
          <dt>Score</dt>
          <dd>{snapshot.score}</dd>
        </div>
        <div className="battle-stat">
          <img src={timeIcon} alt="" />
          <dt>Time remaining</dt>
          <dd>{formatMatchTime(snapshot.remainingSeconds)}</dd>
        </div>
      </dl>
      <button className="battle-pause" type="button" aria-label="Pause" onClick={onPause} disabled={snapshot.phase !== 'playing'}>
        <img src={pauseIcon} alt="" />
      </button>
    </div>
  );
}

export function ArenaPreview() {
  const host = useRef<HTMLDivElement>(null);
  const arena = useRef<HTMLElement>(null);
  const phaseDescription = useId();
  const playButton = useRef<HTMLButtonElement>(null);
  const optionsButton = useRef<HTMLButtonElement>(null);
  const instructionsButton = useRef<HTMLButtonElement>(null);
  const controller = useRef<ArenaController | null>(null);
  const recordingId = useRef<string | null>(null);
  const audio = useRef<ReturnType<typeof createBattleAudio> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<ArenaStatus>('loading');
  const [snapshot, setSnapshot] = useState<BattleHudSnapshot | null>(null);
  const [settings, setSettings] = useState(readSettings);
  const [muted, setMuted] = useState(readMute);
  const [settingsWarning, setSettingsWarning] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [lastResultOpen, setLastResultOpen] = useState(false);
  const [localResult, setLastResult] = useState<LastResult | null>(() => {
    const result = readLastResult();
    return result ? { result, saved: true } : null;
  });
  const [captainId] = useState(playerId);
  const [menuTab, setMenuTab] = useState<HarborTab>('harbor');
  const { latest, pending, submit, statusFor } = useRegistration();
  const lastResult = latest && (!localResult || latest.completedAt >= localResult.result.completedAt)
    ? { result: latest, saved: true } : localResult;

  const receiveSnapshot = useCallback((next: BattleHudSnapshot) => {
    setSnapshot(next);
    if (next.phase === 'paused' || next.phase === 'preview') audio.current?.silence();
    if (next.result && recordingId.current !== next.result.matchId) {
      recordingId.current = next.result.matchId;
      setLastResult({ result: next.result, saved: saveLastResult(next.result) });
      submit(next.result);
    }
  }, [submit]);

  const playSound = useCallback((sound: BattleSound) => audio.current?.play(sound), []);

  useEffect(() => {
    const element = host.current;
    if (!element) {
      return;
    }

    let active = true;
    let dispose: (() => void) | undefined;

    void import('../../game/rendering/mount-arena')
      .then(({ mountArena }) => {
        if (active) {
          dispose = mountArena(element, setStatus, (next) => { controller.current = next; }, receiveSnapshot, playSound);
        }
      })
      .catch(() => {
        if (active) {
          setStatus('error');
        }
      });

    return () => {
      active = false;
      dispose?.();
      controller.current = null;
    };
  }, [attempt, receiveSnapshot, playSound]);

  useEffect(() => () => {
    audio.current?.dispose();
    audio.current = null;
  }, []);

  const setPointerAction = useCallback((action: BattleAction, pointerId: number, pressed: boolean) => {
    controller.current?.setPointerAction(action, pointerId, pressed);
  }, []);

  const phase = snapshot?.phase ?? 'preview';
  const result = phase === 'ended' ? snapshot?.result : lastResultOpen ? lastResult?.result : null;

  function focusArena() {
    requestAnimationFrame(() => arena.current?.focus({ preventScroll: true }));
  }

  function start() {
    if (!muted) {
      audio.current ??= createBattleAudio();
      audio.current.unlock();
      audio.current.silence();
      audio.current.playStart();
    }
    setLastResultOpen(false);
    controller.current?.start(settings, captainId);
    focusArena();
  }

  function resume() {
    if (!muted) {
      audio.current ??= createBattleAudio();
      audio.current.unlock();
    }
    controller.current?.resume();
    focusArena();
  }

  function mainMenu() {
    controller.current?.leave();
    setMenuTab('harbor');
    setLastResultOpen(false);
    requestAnimationFrame(() => playButton.current?.focus({ preventScroll: true }));
  }

  function retry() {
    setStatus('loading');
    setAttempt((current) => current + 1);
  }

  function updateSettings(next: MatchSettings, nextMuted: boolean) {
    setSettings(next);
    setMuted(nextMuted);
    const settingsSaved = saveSettings(next);
    const muteSaved = saveMute(nextMuted);
    setSettingsWarning(!settingsSaved || !muteSaved);
    if (nextMuted) {
      audio.current?.dispose();
      audio.current = null;
    }
    closeOptions();
  }

  function closeOptions() {
    setOptionsOpen(false);
    requestAnimationFrame(() => optionsButton.current?.focus({ preventScroll: true }));
  }

  function closeInstructions() {
    setInstructionsOpen(false);
    requestAnimationFrame(() => instructionsButton.current?.focus({ preventScroll: true }));
  }

  return (
    <div className="battle" data-phase={phase}>
      {phase === 'preview' && (
        <>
        <div className="harbor-navigation">
        <div className="battle-menu" aria-label="Main menu" role="group">
          <button ref={playButton} className="battle-button battle-button-primary" type="button" disabled={status !== 'ready'} onClick={start}>
            Play
          </button>
          <button ref={optionsButton} className="battle-button" type="button" onClick={() => setOptionsOpen(true)}>Options</button>
          <button ref={instructionsButton} className="battle-button" type="button" onClick={() => setInstructionsOpen(true)}>Instructions</button>
          {lastResult && (
            <button className="battle-button" type="button" onClick={() => setLastResultOpen(true)}>
              Last Result
            </button>
          )}
        </div>
        <div className="records-tabs" role="tablist" aria-label="Harbor views">
          {harborTabs.map(({ id, label }, index) => (
            <button
              key={id} id={`${id}-tab`} type="button" role="tab"
              aria-selected={menuTab === id} aria-controls={`${id}-panel`}
              tabIndex={menuTab === id ? 0 : -1}
              onClick={() => setMenuTab(id)}
              onKeyDown={(event) => {
                const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
                if (direction === 0 && event.key !== 'Home' && event.key !== 'End') return;
                event.preventDefault();
                const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? harborTabs.length - 1
                  : (index + direction + harborTabs.length) % harborTabs.length;
                const next = harborTabs[nextIndex].id;
                setMenuTab(next);
                document.getElementById(`${next}-tab`)?.focus();
              }}
            >
              {label}
            </button>
          ))}
        </div>
        </div>
        {(['ranking', 'history'] as const).map((tab) => (
          <div key={tab} hidden={menuTab !== tab} role="tabpanel" id={`${tab}-panel`}
            aria-labelledby={`${tab}-tab`} tabIndex={0}
          >
            {menuTab === tab && (
              <RecordsPanel
                key={tab === 'ranking' ? `${settings.sessionSeconds}:${settings.spawnIntervalSeconds}` : tab}
                tab={tab} playerId={captainId} settings={settings}
                pending={pending} retry={submit} statusFor={statusFor}
              />
            )}
          </div>
        ))}
        </>
      )}
      {settingsWarning && phase === 'preview' && <p role="status">Options apply for this visit.</p>}
      {snapshot && phase !== 'preview' && <BattleHud snapshot={snapshot} onPause={() => controller.current?.pause()} />}
      <div
        id="harbor-panel"
        hidden={phase === 'preview' && menuTab !== 'harbor'}
        role={phase === 'preview' ? 'tabpanel' : undefined}
        aria-labelledby={phase === 'preview' ? 'harbor-tab' : undefined}
      >
      <section
        ref={arena}
        className="arena-frame"
        aria-label="Naval arena"
        aria-describedby={phaseDescription}
        data-state={status}
        data-phase={phase}
        tabIndex={-1}
      >
        <span id={phaseDescription} className="battle-sr-only">
          {{ preview: 'Arena preview', playing: 'Match in progress', paused: 'Match paused', ended: 'Match complete' }[phase]}
        </span>
        <div className="arena-host" ref={host} />
        {status === 'loading' && (
          <div className="arena-message" role="status">
            <p>Loading arena…</p>
          </div>
        )}
        {status === 'error' && (
          <div className="arena-message">
            <p role="alert">The arena could not load.</p>
            <button className="arena-retry" type="button" onClick={retry}>
              Retry
            </button>
          </div>
        )}
      </section>
      </div>
      {phase === 'playing' && <BattleControls setAction={setPointerAction} />}
      {instructionsOpen && <InstructionsDialog onClose={closeInstructions} />}
      {optionsOpen && <OptionsDialog settings={settings} muted={muted} onSave={updateSettings} onClose={closeOptions} />}
      {phase === 'paused' && !optionsOpen && <PauseDialog onResume={resume} onOptions={() => setOptionsOpen(true)} onMainMenu={mainMenu} />}
      {result && (
        <ResultDialog result={result} saved={lastResult?.saved ?? false} registration={statusFor(result)}
          onRetry={() => submit(result)} onPlayAgain={start} onMainMenu={mainMenu}
        />
      )}
    </div>
  );
}
