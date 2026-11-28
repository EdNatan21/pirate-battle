import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import { advance, openArena, startBattle } from '../support/gameplay'

const desktopSizes = [[1920, 1080], [1366, 768], [1280, 720]] as const
const phoneSizes = [[320, 568], [360, 640], [390, 844], [412, 915], [844, 390], [915, 412]] as const
const button = (root: Page | Locator, name: string) => root.getByRole('button', { name, exact: true })

async function expectWithinFrame(content: Locator, frameSelector: string) {
  const clearance = await content.evaluate((node, selector) => {
    const frame = node.closest(selector)!
    const bounds = frame.getBoundingClientRect()
    const style = getComputedStyle(frame)
    const range = document.createRange()
    range.selectNodeContents(node)
    const ink = node instanceof HTMLImageElement ? node.getBoundingClientRect() : range.getBoundingClientRect()
    let top = ink.top
    let bottom = ink.bottom
    const singleLine = Array.from(range.getClientRects()).every(rect => Math.abs(rect.top - ink.top) < 0.5)
    if (!(node instanceof HTMLImageElement) && singleLine) {
      // A range includes unpainted font ascent and descent. Measure the glyphs on this line.
      const textStyle = getComputedStyle(node)
      const canvas = document.createElement('canvas').getContext('2d')!
      canvas.font = `${textStyle.fontWeight} ${textStyle.fontSize} ${textStyle.fontFamily}`
      const metrics = canvas.measureText(node.textContent ?? '')
      const baseline = ink.top + metrics.fontBoundingBoxAscent
      top = baseline - metrics.actualBoundingBoxAscent
      bottom = baseline + metrics.actualBoundingBoxDescent
    }
    return Math.min(
      ink.left - bounds.left - parseFloat(style.borderLeftWidth),
      bounds.right - parseFloat(style.borderRightWidth) - ink.right,
      top - bounds.top - parseFloat(style.borderTopWidth),
      bounds.bottom - parseFloat(style.borderBottomWidth) - bottom,
    )
  }, frameSelector)
  expect(clearance).toBeGreaterThanOrEqual(0.5)
}

test('keeps HUD labels, icons and numeric values inside the ornaments at the supported sizes', async ({ page, isMobile }) => {
  test.setTimeout(45_000)
  for (const [width, height] of isMobile ? phoneSizes : desktopSizes) {
    await page.setViewportSize({ width, height })
    await openArena(page)
    await startBattle(page)
    const hud = page.getByRole('group', { name: 'Match statistics' })
    await expect(hud).toBeInViewport({ ratio: 1 })
    for (const content of await hud.locator('.battle-stat :is(img, dt, dd)').all()) {
      await expectWithinFrame(content, '.battle-stat')
    }

    // Exercise longer display values without changing simulation inputs or results.
    await hud.locator('dd').evaluateAll((values) => {
      values.forEach((value, index) => { value.textContent = ['9 / 100', '9999', '03:00'][index] })
    })
    for (const content of await hud.locator('dd').all()) {
      await expectWithinFrame(content, '.battle-stat')
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  }
})

test('fits long records labels and keeps short-screen dialog actions inside the frame', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'This regression exercises narrow phones and short landscape dialogs')
  await page.setViewportSize({ width: 320, height: 568 })
  await openArena(page)
  await page.getByRole('tab', { name: 'Ranking' }).click()
  const scenario = page.getByLabel('Network scenario')
  await scenario.selectOption('write-unavailable')
  expect(await scenario.evaluate((select: HTMLSelectElement) => {
    const style = getComputedStyle(select)
    const canvas = document.createElement('canvas').getContext('2d')!
    canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    const label = select.selectedOptions[0].text
    return select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      - 16 - canvas.measureText(label).width
  })).toBeGreaterThanOrEqual(0)
  await expectWithinFrame(button(page, 'Reset mock data'), 'button')
  await page.getByRole('tab', { name: 'Harbor' }).click()

  await page.setViewportSize({ width: 844, height: 390 })
  await button(page, 'Options').click()
  const options = page.getByRole('dialog', { name: 'Options' })
  await expect(button(options, 'Save Options')).toBeInViewport({ ratio: 1 })
  await button(options, 'Cancel').click()

  await startBattle(page)
  await button(page, 'Pause').click()
  const pause = page.getByRole('dialog', { name: 'Paused' })
  await expect(button(pause, 'Resume')).toBeInViewport({ ratio: 1 })
  await button(pause, 'Resume').click()
  await advance(page, 3_000)
  const result = page.getByRole('dialog', { name: 'Match complete' })
  await expect(result.getByRole('alert')).toContainText('registration is temporarily unavailable')
  for (const name of ['Retry registration', 'Play Again', 'Main Menu']) {
    const action = button(result, name)
    await expect(action).toBeInViewport({ ratio: 1 })
    await expectWithinFrame(action, 'button')
  }
})

test('keeps the primary button geometry fixed through disabled, focus, hover and press', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Pointer hover and keyboard focus are checked with the desktop profile')
  let releaseAsset: () => void = () => {}
  const asset = new Promise<void>(resolve => { releaseAsset = resolve })
  await page.route('**/assets/arena/water.png', async (route) => {
    await asset
    await route.continue()
  }, { times: 1 })
  const play = button(page, 'Play')
  try {
    await page.goto('/?test=1&seed=1', { waitUntil: 'domcontentloaded' })
    await expect(play).toBeDisabled()
    const expectedBounds = await play.boundingBox()
    releaseAsset()
    await expect(play).toBeEnabled()
    await page.keyboard.press('Tab')
    await expect(play).toBeFocused()
    expect(await play.boundingBox()).toEqual(expectedBounds)
    await play.hover()
    await expect(play).toHaveCSS('border-image-source', /button_primary_hover/)
    expect(await play.boundingBox()).toEqual(expectedBounds)
    await page.mouse.down()
    await expect(play).toHaveCSS('border-image-source', /button_primary_pressed/)
    expect(await play.boundingBox()).toEqual(expectedBounds)
    await expectWithinFrame(play, 'button')
    await page.mouse.move(0, 0)
    await page.mouse.up()
  } finally {
    releaseAsset()
  }
})
