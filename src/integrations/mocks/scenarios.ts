export const scenarios = [
  ['success', 'Success'],
  ['empty', 'Empty lists'],
  ['pagination', 'Multiple pages'],
  ['slow', 'Slow responses'],
  ['variable', 'Variable latency'],
  ['out-of-order', 'Out-of-order responses'],
  ['network', 'Connection failure'],
  ['timeout', 'Timeout'],
  ['http-400', 'HTTP 400'],
  ['http-500', 'HTTP 500'],
  ['ranking-error', 'Ranking unavailable'],
  ['history-error', 'Match history unavailable'],
  ['timeout-after-write', 'Timeout after registration'],
  ['write-unavailable', 'Registration unavailable'],
] as const;

export type NetworkScenario = (typeof scenarios)[number][0];
const key = 'pirate-battle.network-scenario.v1';
let scenario: NetworkScenario = 'success';
try {
  const saved = localStorage.getItem(key);
  scenario = scenarios.find(([id]) => id === saved)?.[0] ?? 'success';
} catch {
  // Storage restrictions leave the selector available for this visit.
}

let generation = 0;
export function mockScenario() {
  return scenario;
}
export function mockGeneration() {
  return generation;
}
export function changeMockScenario(next: NetworkScenario) {
  scenario = next;
  try {
    localStorage.setItem(key, next);
  } catch {
    // The current visit still uses the chosen scenario.
  }
}
export function resetMockScenario() {
  generation += 1;
  changeMockScenario('success');
}
