import type { BattleAction } from '../simulation/battle';

const keyboardActions: Readonly<Partial<Record<string, BattleAction>>> = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'reverse',
  ArrowDown: 'reverse',
  KeyA: 'turnLeft',
  KeyZ: 'turnLeft',
  ArrowLeft: 'turnLeft',
  KeyD: 'turnRight',
  ArrowRight: 'turnRight',
  Space: 'fireFront',
  KeyQ: 'fireLeft',
  KeyE: 'fireRight',
};

export function bindBattleInput(onSuspend: () => void) {
  const keys = new Map<string, BattleAction>();
  const pointers = new Map<number, BattleAction>();
  const actions = new Set<BattleAction>();

  function updateActions() {
    actions.clear();
    for (const action of keys.values()) actions.add(action);
    for (const action of pointers.values()) actions.add(action);
  }

  function clear() {
    keys.clear();
    pointers.clear();
    actions.clear();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    if (event.code === 'Escape' && !event.repeat) {
      event.preventDefault();
      onSuspend();
      return;
    }

    const target = event.target instanceof HTMLElement ? event.target : null;
    const action = keyboardActions[event.code];
    if (!action || target?.isContentEditable || target?.closest('input, select, textarea, [contenteditable="true"]')) {
      return;
    }
    if (event.code === 'Space' && target?.closest('button, a[href]')) {
      return;
    }

    event.preventDefault();
    // An already held key can repeat after focus returns. Require a fresh press.
    if (!event.repeat) {
      keys.set(event.code, action);
      updateActions();
    }
  }

  function onKeyUp(event: KeyboardEvent) {
    if (keys.delete(event.code)) {
      event.preventDefault();
      updateActions();
    }
  }

  function onVisibilityChange() {
    if (document.hidden) onSuspend();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onSuspend);
  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    actions: actions as ReadonlySet<BattleAction>,
    setPointerAction(action: BattleAction, pointerId: number, pressed: boolean) {
      if (pressed) {
        pointers.set(pointerId, action);
      } else if (pointers.get(pointerId) === action) {
        pointers.delete(pointerId);
      }
      updateActions();
    },
    dispose() {
      clear();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onSuspend);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    },
  };
}
