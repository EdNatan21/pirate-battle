import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { BattleAction } from '../../game/simulation/battle';

import turnLeftIcon from '../../../reference/assets/png/default/ui/controls/icon_turn_left.png';
import forwardIcon from '../../../reference/assets/png/default/ui/controls/icon_forward.png';
import turnRightIcon from '../../../reference/assets/png/default/ui/controls/icon_turn_right.png';
import fireLeftIcon from '../../../reference/assets/png/default/ui/controls/icon_fire_left.png';
import fireFrontIcon from '../../../reference/assets/png/default/ui/controls/icon_fire_front.png';
import fireRightIcon from '../../../reference/assets/png/default/ui/controls/icon_fire_right.png';

type SetAction = (action: BattleAction, pointerId: number, pressed: boolean) => void;

const touchLandscapeQuery = '(pointer: coarse) and (orientation: landscape)';

const controls = [
  { action: 'turnLeft', label: 'Turn left', keys: 'A / ← / Z', icon: turnLeftIcon, keyboardId: -1 },
  { action: 'forward', label: 'Forward', keys: 'W / ↑', icon: forwardIcon, keyboardId: -2 },
  { action: 'turnRight', label: 'Turn right', keys: 'D / →', icon: turnRightIcon, keyboardId: -3 },
  { action: 'reverse', label: 'Reverse', keys: 'S / ↓', icon: forwardIcon, keyboardId: -7 },
  { action: 'fireLeft', label: 'Fire left', keys: 'Q', icon: fireLeftIcon, keyboardId: -4 },
  { action: 'fireFront', label: 'Fire front', keys: 'Space', icon: fireFrontIcon, keyboardId: -5 },
  { action: 'fireRight', label: 'Fire right', keys: 'E', icon: fireRightIcon, keyboardId: -6 },
] as const;

type Control = (typeof controls)[number];

function HoldButton({ control, setAction }: { control: Control; setAction: SetAction }) {
  const held = useRef(new Set<number>());
  const [pressed, setPressed] = useState(false);
  const { action, keyboardId, label, icon, keys } = control;

  useEffect(() => {
    const sources = held.current;
    return () => {
      for (const source of sources) {
        setAction(action, source, false);
      }

      sources.clear();
    };
  }, [action, setAction]);

  function press(source: number) {
    held.current.add(source);
    setPressed(true);
    setAction(action, source, true);
  }

  function release(source: number) {
    if (held.current.delete(source)) {
      setAction(action, source, false);
      setPressed(held.current.size > 0);
    }
  }

  function pointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    press(event.pointerId);
  }

  function key(event: KeyboardEvent<HTMLButtonElement>, down: boolean) {
    if (event.key !== ' ' && event.key !== 'Enter') {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (down) {
      if (!event.repeat) {
        press(keyboardId);
      }
    } else {
      release(keyboardId);
    }
  }

  return (
    <button
      className="battle-control"
      type="button"
      aria-label={label}
      data-action={action}
      data-held={pressed}
      onPointerDown={pointerDown}
      onPointerUp={(event) => release(event.pointerId)}
      onPointerCancel={(event) => release(event.pointerId)}
      onLostPointerCapture={(event) => release(event.pointerId)}
      onKeyDown={(event) => key(event, true)}
      onKeyUp={(event) => key(event, false)}
      onBlur={() => release(keyboardId)}
    >
      <span className="battle-control-icon"><img src={icon} alt="" /></span>
      <span className="battle-control-label">{label}</span>
      <kbd>{keys}</kbd>
    </button>
  );
}

export function BattleControls({ setAction }: { setAction: SetAction }) {
  const [landscape, setLandscape] = useState(() => window.matchMedia(touchLandscapeQuery).matches);

  useEffect(() => {
    const orientation = window.matchMedia(touchLandscapeQuery);
    const update = () => setLandscape(orientation.matches);
    orientation.addEventListener('change', update);
    update();
    return () => orientation.removeEventListener('change', update);
  }, []);

  // Remount the buttons on rotation so their cleanup releases held inputs.
  return (
    <div className="battle-controls" aria-label="Battle controls" key={landscape ? 'landscape' : 'portrait'}>
      <div className="battle-control-group" aria-label="Steering" role="group">
        {controls.slice(0, 4).map((control) => <HoldButton key={control.action} control={control} setAction={setAction} />)}
      </div>
      <div className="battle-control-group" aria-label="Weapons" role="group">
        {controls.slice(4).map((control) => <HoldButton key={control.action} control={control} setAction={setAction} />)}
      </div>
    </div>
  );
}

export function BattleInstructions() {
  return (
    <div className="battle-instructions">
      <dl>
        {controls.map((control) => (
          <div key={control.action}>
            <dt>{control.label}</dt>
            <dd><kbd>{control.keys}</kbd></dd>
          </div>
        ))}
        <div><dt>Pause</dt><dd><kbd>Esc</kbd></dd></div>
      </dl>
      <p>On touch screens, hold steering and fire together.</p>
    </div>
  );
}
