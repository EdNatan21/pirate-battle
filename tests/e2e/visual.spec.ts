import { expect, test } from '@playwright/test'
import { advance, arena, holdKeys, openArena, startBattle } from '../support/gameplay'

test('keeps the menu, seeded arena and registered result visually consistent', async ({ page, isMobile }) => {
  const screenshot = { maxDiffPixelRatio: 0.015, scale: 'css' as const }
  await openArena(page)
  await expect.soft(page.getByRole('main')).toHaveScreenshot('harbor.png', screenshot)

  await startBattle(page)
  await advance(page, 368)
  await holdKeys(page, ['Space', 'q', 'e'], 6)
  await expect.soft(arena(page)).toHaveScreenshot('arena.png', screenshot)
  if (isMobile) {
    const portrait = page.viewportSize()!
    await expect.soft(page).toHaveScreenshot('combat-portrait.png', screenshot)
    await page.setViewportSize({ width: 844, height: 390 })
    await expect.soft(page).toHaveScreenshot('combat-landscape.png', screenshot)
    await page.setViewportSize(portrait)
  }

  await advance(page, 3_000)
  const result = page.getByRole('dialog', { name: 'Match complete' })
  await expect(result.getByRole('status')).toHaveText('Match registered.')
  await expect(result).toHaveScreenshot('result.png', screenshot)
})
