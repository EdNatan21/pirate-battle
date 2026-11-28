import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { gameConfig } from '../../src/game/config/game-config'
import type { BattleState } from '../../src/game/simulation/battle'

interface Point {
  x: number
  y: number
}

interface Ship extends Point {
  heading: number
  health: number
  maxHealth: number
}

export type BattleSnapshot = BattleState

export function arena(page: Page) {
  return page.getByRole('region', { name: 'Naval arena' })
}

export async function openArena(page: Page, seed = 1) {
  await page.goto(`/?test=1&seed=${seed}`)
  await expect(arena(page)).toHaveAttribute('data-state', 'ready', { timeout: 12_000 })
  await page.waitForFunction(() => Boolean(window.__pirateBattleTest))
}

export async function startBattle(page: Page) {
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect(arena(page)).toHaveAttribute('data-phase', 'playing')
  return battleSnapshot(page)
}

export async function battleSnapshot(page: Page): Promise<BattleSnapshot> {
  return page.evaluate(() => {
    const snapshot = window.__pirateBattleTest?.snapshot()
    if (!snapshot) throw new Error('The arena has no active or completed battle')
    return snapshot
  })
}

export async function advance(page: Page, ticks: number): Promise<BattleSnapshot> {
  return page.evaluate(async (steps) => {
    const api = window.__pirateBattleTest
    if (!api) throw new Error('The deterministic battle clock is unavailable')
    await api.advance(steps)
    const snapshot = api.snapshot()
    if (!snapshot) throw new Error('The arena has no active or completed battle')
    return snapshot
  }, ticks)
}

export async function holdKeys(page: Page, keys: string[], ticks: number) {
  for (const key of keys) {
    await page.keyboard.down(key)
  }
  try {
    return await advance(page, ticks)
  } finally {
    for (const key of keys) {
      await page.keyboard.up(key)
    }
  }
}

export async function advanceUntil(
  page: Page,
  predicate: (snapshot: BattleSnapshot) => boolean,
  maxTicks: number,
  interval = 6,
) {
  let state = await battleSnapshot(page)
  for (let elapsed = 0; elapsed < maxTicks && !predicate(state) && state.phase === 'playing'; elapsed += interval) {
    state = await advance(page, Math.min(interval, maxTicks - elapsed))
  }
  return state
}

export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export async function turnToward(page: Page, player: Ship, target: Point) {
  const heading = Math.atan2(target.x - player.x, player.y - target.y)
  const delta = Math.atan2(Math.sin(heading - player.heading), Math.cos(heading - player.heading))
  const ticks = Math.round(Math.abs(delta) * 60 / gameConfig.player.turnRadiansPerSecond)
  if (ticks > 0) {
    return holdKeys(page, [delta < 0 ? 'z' : 'd'], ticks)
  }
  return battleSnapshot(page)
}

export async function setOptions(page: Page, sessionSeconds: number, spawnSeconds: number) {
  await page.getByRole('button', { name: 'Options', exact: true }).click()
  const options = page.getByRole('dialog', { name: 'Options' })
  await options.getByLabel('Game session time').fill(String(sessionSeconds))
  await options.getByLabel('Enemy spawn time').fill(String(spawnSeconds))
  await options.getByRole('button', { name: 'Save Options' }).click()
  await expect(options).not.toBeVisible()
}

export async function buttonCenter(button: Locator) {
  const box = await button.boundingBox()
  if (!box) throw new Error('Touch control has no layout bounds')
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
}
