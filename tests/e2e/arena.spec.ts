import { expect, test } from '@playwright/test'

test('renders the naval arena and player from the supplied assets', async ({ page }, testInfo) => {
  const browserErrors: string[] = []
  const arenaImages: string[] = []
  page.on('pageerror', (error) => browserErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(message.text())
  })
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname
    if (response.ok() && path.startsWith('/assets/arena/') && path.endsWith('.png')) {
      arenaImages.push(path)
    }
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Pirate Battle' })).toBeVisible()
  const arena = page.getByRole('region', { name: 'Naval arena' })
  await expect(arena).toHaveAttribute('data-state', 'ready', { timeout: 12_000 })
  const canvas = arena.locator('canvas')
  await expect(canvas).toHaveCount(1)
  await expect(canvas).toBeVisible()
  expect(arenaImages).toContain('/assets/arena/water.png')
  expect(arenaImages).toContain('/assets/arena/player-ship.png')
  expect(arenaImages.some((path) => path.startsWith('/assets/arena/island-'))).toBe(true)

  const screenshot = await canvas.screenshot({ scale: 'css' })
  const distinctColors = await page.evaluate(async (base64) => {
    const response = await fetch(`data:image/png;base64,${base64}`)
    const image = await createImageBitmap(await response.blob())
    const sample = new OffscreenCanvas(64, 64)
    const context = sample.getContext('2d')
    if (!context) throw new Error('Could not sample the rendered arena')

    context.drawImage(image, 0, 0, sample.width, sample.height)
    image.close()
    const pixels = context.getImageData(0, 0, sample.width, sample.height).data
    const samples = new DataView(pixels.buffer, pixels.byteOffset, pixels.byteLength)
    const colors = new Set<number>()
    for (let offset = 0; offset < samples.byteLength; offset += 4) {
      const pixel = samples.getUint32(offset)
      if ((pixel & 0xff) === 0xff) colors.add(pixel & 0xe0e0e000)
    }
    return colors.size
  }, screenshot.toString('base64'))
  expect(distinctColors).toBeGreaterThan(8)
  await testInfo.attach('rendered-arena', { body: screenshot, contentType: 'image/png' })
  expect(browserErrors).toEqual([])
})

test('preserves the arena aspect ratio after resizing', async ({ page }) => {
  await page.goto('/')
  const arena = page.getByRole('region', { name: 'Naval arena' })
  await expect(arena).toHaveAttribute('data-state', 'ready', { timeout: 12_000 })
  const canvas = arena.locator('canvas')
  const original = await canvas.boundingBox()
  if (!original) throw new Error('The arena canvas has no layout bounds')

  const width = 320
  await page.setViewportSize({ width, height: 640 })
  await expect(async () => {
    const resized = await canvas.boundingBox()
    if (!resized) throw new Error('The arena canvas disappeared after resizing')
    expect(resized.width).toBeLessThanOrEqual(width)
    expect(resized.width).toBeLessThan(original.width)
    expect(resized.width / resized.height).toBeCloseTo(original.width / original.height, 1)
  }).toPass({ timeout: 5_000 })
  await expect(canvas).toHaveCount(1)
})

test('shows an asset load error and lets the player retry', async ({ page }) => {
  const browserErrors: string[] = []
  page.on('pageerror', (error) => browserErrors.push(error.message))
  const waterImage = '**/assets/arena/water.png'
  let failRequest = () => {}
  const release = new Promise<void>((resolve) => {
    failRequest = resolve
  })
  await page.route(waterImage, async (route) => {
    await release
    await route.fulfill({ status: 503, body: 'Temporarily unavailable' })
  }, { times: 1 })

  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    const arena = page.getByRole('region', { name: 'Naval arena' })
    await expect(arena).toHaveAttribute('data-state', 'loading')
    await expect(arena.getByRole('status')).toBeVisible()
  } finally {
    failRequest()
  }

  const arena = page.getByRole('region', { name: 'Naval arena' })
  const retry = arena.getByRole('button', { name: 'Retry' })
  await expect(arena.getByRole('alert')).toBeVisible()
  await expect(retry).toBeVisible()
  const [waterResponse] = await Promise.all([page.waitForResponse(waterImage), retry.click()])
  expect(waterResponse.ok()).toBe(true)
  await expect(arena).toHaveAttribute('data-state', 'ready')
  await expect(arena.locator('canvas')).toHaveCount(1)
  await expect(arena.locator('canvas')).toBeVisible()
  expect(browserErrors).toEqual([])
})
