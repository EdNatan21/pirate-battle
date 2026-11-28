import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { advance, arena, buttonCenter, openArena, startBattle } from '../support/gameplay'

// The approved layout's CSS-pixel measurements before the size refinement.
const sizes = [
  { viewport: [320, 568], canvas: [310, 174], target: [44, 55.2] },
  { viewport: [360, 640], canvas: [350, 197], target: [46.8, 58] },
  { viewport: [390, 844], canvas: [380, 214], target: [50.7, 61.9] },
  { viewport: [412, 915], canvas: [402, 226], target: [53.55, 64.75] },
  { viewport: [844, 390], canvas: [546, 307], target: [44, 44] },
  { viewport: [915, 412], canvas: [617, 347], target: [44, 44] },
] as const
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test.describe('phone combat layout', () => {
  test.skip(({ isMobile }) => !isMobile, 'Phone layout uses the emulated coarse pointer')

  test('fits the full arena and gives both button formations separate touch targets', async ({ page }) => {
    test.setTimeout(45_000)
    for (const { viewport: [width, height], canvas: [arenaWidth, arenaHeight], target: [buttonWidth, buttonHeight] } of sizes) {
      await page.setViewportSize({ width, height })
      await openArena(page)
      await startBattle(page)

      const canvas = arena(page).locator('canvas')
      const hud = page.getByRole('group', { name: 'Match statistics' })
      await expect(canvas).toBeInViewport({ ratio: 0.998 })
      await expect(hud).toBeInViewport({ ratio: 1 })
      await expect(button(page, 'Pause')).toBeInViewport({ ratio: 1 })
      const bounds = (await canvas.boundingBox())!
      expect(bounds.width / bounds.height).toBeCloseTo(16 / 9, 1)
      expect(bounds.width).toBeGreaterThanOrEqual(arenaWidth)
      expect(bounds.height).toBeGreaterThanOrEqual(arenaHeight)

      const hitTargets = await Promise.all(
        ['Forward', 'Turn left', 'Turn right', 'Reverse', 'Fire front', 'Fire left', 'Fire right'].map(async name => {
          const target = button(page, name)
          await expect(target).toBeInViewport({ ratio: 1 })
          const box = (await target.boundingBox())!
          expect(box.width).toBeCloseTo(buttonWidth * 1.15, 0)
          expect(box.height).toBeCloseTo(buttonHeight * 1.15, 0)
          const icon = (await target.locator('.battle-control-icon').boundingBox())!
          expect(icon.width).toBeCloseTo(box.width, 1)
          expect(icon.height).toBeCloseTo(box.width, 1)
          if (width < height) expect(box.y + 1).toBeGreaterThanOrEqual(bounds.y + bounds.height)
          else if (['Fire front', 'Fire left', 'Fire right'].includes(name)) {
            expect(box.x).toBeGreaterThanOrEqual(bounds.x + bounds.width)
          } else {
            expect(box.x + box.width).toBeLessThanOrEqual(bounds.x)
          }
          return box
        }),
      )
      for (const [index, a] of hitTargets.entries()) {
        for (const b of hitTargets.slice(index + 1)) {
          const horizontalGap = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width))
          const verticalGap = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height))
          expect(Math.max(horizontalGap, verticalGap)).toBeGreaterThanOrEqual(4)
        }
      }
      const [forward, left, right, reverse, front, port, starboard] = hitTargets.map(box => ({
        x: Math.round(box.x + box.width / 2),
        y: Math.round(box.y + box.height / 2),
      }))
      expect(forward.x).toBe(reverse.x)
      expect(left.y).toBe(right.y)
      expect(left.x).toBeLessThan(forward.x)
      expect(right.x).toBeGreaterThan(forward.x)
      expect(forward.y).toBeLessThan(left.y)
      expect(reverse.y).toBeGreaterThan(left.y)
      expect(port.y).toBe(starboard.y)
      expect(port.x).toBeLessThan(front.x)
      expect(starboard.x).toBeGreaterThan(front.x)
      expect(front.y).toBeLessThan(port.y)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
    }
  })

  test('combines steering and weapons, then clears touches on cancel, rotation and pause', async ({ context, page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openArena(page)
    const initial = await startBattle(page)
    const canvas = await arena(page).locator('canvas').elementHandle()
    const session = await context.newCDPSession(page)

    async function touch(...names: string[]) {
      const points = []
      for (const [index, name] of names.entries()) {
        points.push({ ...await buttonCenter(button(page, name)), id: index + 1 })
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points })
      }
      for (const name of names) await expect(button(page, name)).toHaveAttribute('data-held', 'true')
    }

    try {
      await touch('Forward', 'Turn left', 'Fire front')
      const portTurn = await advance(page, 12)
      expect(portTurn.player.y).toBeLessThan(initial.player.y - 15)
      expect(portTurn.player.heading).toBeLessThan(initial.player.heading)
      expect(portTurn.projectiles.filter(shot => shot.owner === 'player')).toHaveLength(1)

      await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
      await expect(page.locator('.battle-control[data-held="true"]')).toHaveCount(0)
      expect((await advance(page, 12)).player).toEqual(portTurn.player)

      await touch('Reverse', 'Turn right', 'Fire left', 'Fire right')
      const starboardTurn = await advance(page, 12)
      expect(starboardTurn.player.y).toBeGreaterThan(portTurn.player.y + 8)
      expect(starboardTurn.player.heading).toBeGreaterThan(portTurn.player.heading)
      const newShots = starboardTurn.projectiles.filter(shot => !portTurn.projectiles.some(previous => previous.id === shot.id))
      expect(newShots).toHaveLength(6)
      expect(new Set(newShots.map(shot => shot.heading)).size).toBe(2)

      await page.setViewportSize({ width: 844, height: 390 })
      await expect(page.locator('.battle-control[data-held="true"]')).toHaveCount(0)
      expect((await advance(page, 12)).player).toEqual(starboardTurn.player)
      expect(await arena(page).locator('canvas').evaluate((node, original) => node === original, canvas)).toBe(true)
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })

      await touch('Forward', 'Turn right')
      const beforePause = await advance(page, 12)
      expect(beforePause.player.heading).toBeGreaterThan(starboardTurn.player.heading)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible()
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await button(page, 'Resume').tap()
      await expect(page.locator('.battle-control[data-held="true"]')).toHaveCount(0)
      expect((await advance(page, 12)).player).toEqual(beforePause.player)

      await touch('Forward')
      expect((await advance(page, 12)).player.y).toBeLessThan(beforePause.player.y)
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await expect(button(page, 'Forward')).toHaveAttribute('data-held', 'false')
    } finally {
      await session.detach()
    }
  })
})
