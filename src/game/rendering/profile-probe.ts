export interface ArenaProfileProbe {
  seed?: number;
  beforeStep?(tick: number): void;
  frame?(tick: number, enemies: number, projectiles: number, effects: number): void;
  resources?: () => { tickerStarted: boolean; tickerListeners: number; stageChildren: number; textures: number; dynamicViews: number };
}

declare global {
  interface Window {
    __pirateBattleProfile?: ArenaProfileProbe;
  }
}
