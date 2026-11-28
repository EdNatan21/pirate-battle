import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { arena, holdKeys, openArena, startBattle } from '../support/gameplay'

const desktopSizes = [[1920, 1080], [1366, 768], [1280, 720]] as const
const mobileSizes = [[768, 1024], [320, 568], [390, 844], [844, 390]] as const

async function expectNoHorizontalOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
}

test('keeps menu navigation, dialogs and all battle controls usable at the supported sizes', async ({ page, isMobile }, testInfo) => {
  test.setTimeout(60_000)
  for (const [width, height] of isMobile ? mobileSizes : desktopSizes) {
    await page.setViewportSize({ width, height })
    await openArena(page)
    const play = page.getByRole('button', { name: 'Play', exact: true })
    await page.keyboard.press('Tab')
    await expect(play).toBeFocused()
    expect(await play.evaluate((button) => getComputedStyle(button).outlineStyle)).toBe('solid')
    await expectNoHorizontalOverflow(page)

    await page.getByRole('button', { name: 'Instructions' }).click()
    const instructions = page.getByRole('dialog', { name: 'Instructions' })
    await expect(instructions.getByText('S / ↓')).toBeVisible()
    await expect(instructions.getByText('A / ← / Z')).toBeVisible()
    const done = instructions.getByRole('button', { name: 'Done' })
    await expect(done).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Instructions' })).toBeFocused()

    const harbor = page.getByRole('tab', { name: 'Harbor' })
    await harbor.focus()
    await page.keyboard.press('ArrowRight')
    const ranking = page.getByRole('tab', { name: 'Ranking' })
    await expect(ranking).toBeFocused()
    await expect(ranking).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('table')).toBeVisible()
    await expectNoHorizontalOverflow(page)
    await page.keyboard.press('ArrowRight')
    const history = page.getByRole('tab', { name: 'Match History' })
    await expect(history).toBeFocused()
    await expect(page.getByRole('tabpanel', { name: 'Match History' })).toBeVisible()
    await expectNoHorizontalOverflow(page)
    await page.keyboard.press('Home')
    await expect(harbor).toBeFocused()

    await startBattle(page)
    await expect(page.getByRole('group', { name: 'Match statistics' })).toBeInViewport({ ratio: 1 })
    const canvas = arena(page).locator('canvas')
    // Pixi rounds the CSS canvas to whole pixels, so the frame can clip a fractional edge.
    await expect(canvas).toBeInViewport({ ratio: 0.998 })
    const canvasBounds = await canvas.boundingBox()
    if (!canvasBounds) throw new Error('The battle canvas has no layout bounds')
    expect(canvasBounds.width / canvasBounds.height).toBeCloseTo(16 / 9, 1)
    const controls = page.getByRole('group', { name: 'Steering' }).getByRole('button')
    const weapons = page.getByRole('group', { name: 'Weapons' }).getByRole('button')
    await expect(controls).toHaveCount(4)
    await expect(weapons).toHaveCount(3)
    for (const control of await controls.or(weapons).all()) {
      await expect(control).toBeInViewport({ ratio: 1 })
      const bounds = await control.boundingBox()
      if (!bounds) throw new Error('The battle control has no layout bounds')
      expect(bounds.width).toBeGreaterThanOrEqual(44)
      expect(bounds.height).toBeGreaterThanOrEqual(44)
    }
    await expectNoHorizontalOverflow(page)
    await testInfo.attach(`combat-${width}x${height}`, { body: await page.screenshot(), contentType: 'image/png' })

    await page.getByRole('button', { name: 'Pause', exact: true }).click()
    const pause = page.getByRole('dialog', { name: 'Paused' })
    await expect(pause.getByRole('button', { name: 'Resume' })).toBeFocused()
    await pause.getByRole('button', { name: 'Options' }).click()
    const options = page.getByRole('dialog', { name: 'Options' })
    await expect(options.getByLabel('Mute sound effects')).toBeVisible()
    await expectNoHorizontalOverflow(page)
    await options.getByRole('button', { name: 'Cancel' }).click()
    await pause.getByRole('button', { name: 'Main Menu' }).click()
    await expect(play).toBeFocused()
  }
})

test('plays decoded cannon audio after interaction and persists the mute preference', async ({ page }) => {
  const audioRequests: string[] = []
  page.on('request', (request) => { if (request.url().endsWith('.wav')) audioRequests.push(request.url()) })
  await page.addInitScript(() => {
    const decode = AudioContext.prototype.decodeAudioData
    let decoded = 0
    AudioContext.prototype.decodeAudioData = async function (this: AudioContext, ...args: Parameters<typeof decode>) {
      const buffer = await decode.apply(this, args)
      document.documentElement.dataset.audioDecoded = String(++decoded)
      return buffer
    }
    const start = AudioBufferSourceNode.prototype.start
    let sounds = 0
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...args: Parameters<typeof start>) {
      if (this.buffer?.length) document.documentElement.dataset.soundStarted = String(++sounds)
      start.apply(this, args)
    }
  })
  await openArena(page)
  expect(audioRequests).toHaveLength(0)
  await startBattle(page)
  await expect.poll(() => audioRequests.length).toBe(5)
  await expect(page.locator('html')).toHaveAttribute('data-audio-decoded', '5')
  await expect(page.locator('html')).toHaveAttribute('data-sound-started', '1')
  await holdKeys(page, ['Space'], 1)
  await expect(page.locator('html')).toHaveAttribute('data-sound-started', '2')

  await page.keyboard.press('Escape')
  const pause = page.getByRole('dialog', { name: 'Paused' })
  await pause.getByRole('button', { name: 'Options' }).click()
  const options = page.getByRole('dialog', { name: 'Options' })
  await options.getByLabel('Mute sound effects').check()
  await options.getByRole('button', { name: 'Save Options' }).click()
  await pause.getByRole('button', { name: 'Main Menu' }).click()
  await openArena(page)
  await page.getByRole('button', { name: 'Options' }).click()
  await expect(options.getByLabel('Mute sound effects')).toBeChecked()
  await options.getByRole('button', { name: 'Cancel' }).click()
  await startBattle(page)
  expect((await holdKeys(page, ['Space'], 1)).projectiles).toHaveLength(1)
  expect(audioRequests).toHaveLength(5)
  await expect(page.locator('html')).not.toHaveAttribute('data-sound-started')
})

test('keeps battle controls available when the sound files fail to load', async ({ page }) => {
  await page.route('**/*.wav', (route) => route.abort())
  const audioFailure = page.waitForEvent('requestfailed', (request) => request.url().endsWith('.wav'))
  await openArena(page)
  const initial = await startBattle(page)
  await audioFailure
  const fired = await holdKeys(page, ['w', 'd', 'Space'], 12)
  expect(fired.player.y).toBeLessThan(initial.player.y)
  expect(fired.player.heading).toBeGreaterThan(initial.player.heading)
  expect(fired.projectiles).toHaveLength(1)
  await expect(arena(page)).toHaveAttribute('data-phase', 'playing')
})
