export const arenaIslands = [
  { x: 100, y: 56, width: 260, height: 260, cornerRadius: 59 },
  { x: 682, y: 328, width: 189, height: 189, cornerRadius: 49 },
] as const;

export const enemySpawnPoints = [
  { x: 55, y: 101 },
  { x: 62, y: 271 },
  { x: 68, y: 478 },
  { x: 237, y: 471 },
  { x: 454, y: 484 },
  { x: 582, y: 482 },
  { x: 903, y: 237 },
  { x: 902, y: 94 },
  { x: 791, y: 62 },
  { x: 622, y: 62 },
  { x: 487, y: 60 },
] as const;

// Water positions around the two islands used by obstructed enemies.
export const enemyWaypoints = [
  { x: 51, y: 80 },
  { x: 75, y: 30 },
  { x: 384, y: 30 },
  { x: 50, y: 335 },
  { x: 108, y: 360 },
  { x: 396, y: 355 },
  { x: 396, y: 90 },
  { x: 628, y: 302 },
  { x: 913, y: 282 },
] as const;
