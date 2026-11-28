/* global window, document, navigator, innerWidth, console, process, URL */
import { chromium, devices, expect } from '@playwright/test'
import { preview } from 'vite'
import { createHash, X509Certificate } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const [base = '/', evidence = 'test-results/production-smoke'] = process.argv.slice(2)
const tlsDirectory = process.env.PIRATE_SMOKE_TLS_DIRECTORY
const https = tlsDirectory ? {
  cert: await readFile(join(tlsDirectory, 'cert.pem')),
  key: await readFile(join(tlsDirectory, 'key.pem')),
} : undefined
const root = `${https ? 'https' : 'http'}://127.0.0.1:4184${base}`
const args = []
if (https) {
  const spki = new X509Certificate(https.cert).publicKey.export({ type: 'spki', format: 'der' })
  args.push(`--ignore-certificate-errors-spki-list=${createHash('sha256').update(spki).digest('base64')}`)
}
await mkdir(evidence, { recursive: true })
const server = await preview({ base, preview: { host: '127.0.0.1', port: 4184, strictPort: true, https } })
const browser = await chromium.launch({ channel: 'chromium', headless: true, args })

const arena = (page) => page.getByRole('region', { name: 'Naval arena' })
const button = (page, name) => page.getByRole('button', { name, exact: true })
const tab = (page, name) => page.getByRole('tab', { name, exact: true })
const result = (page) => page.getByRole('dialog', { name: 'Match complete' })
const capture = (page, name) => page.screenshot({ path: join(evidence, `production-${name}.png`), scale: 'css' })

try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.setDefaultNavigationTimeout(15_000)
  const consoleErrors = []
  const api = []
  const audio = []
  page.on('pageerror', (error) => consoleErrors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname
    if (path.startsWith(`${base}api/`)) api.push({ path, method: response.request().method(), status: response.status(), worker: response.fromServiceWorker() })
    if (path.endsWith('.wav')) audio.push(response.status())
  })

  await page.goto(root + '?test=1&seed=1')
  await expect(arena(page)).toHaveAttribute('data-state', 'ready', { timeout: 15_000 })
  const productionHooksAbsent = await page.evaluate(() => !window.__pirateBattleTest && !window.__pirateBattleProfile)
  expect(productionHooksAbsent).toBe(true)
  await capture(page, 'harbor')
  await button(page, 'Instructions').click()
  await expect(page.getByText('S / ↓', { exact: true })).toBeVisible()
  await capture(page, 'instructions')
  await page.keyboard.press('Escape')
  await button(page, 'Options').click()
  await capture(page, 'options')
  await page.getByLabel('Game session time').fill('60')
  await button(page, 'Save Options').click()
  await button(page, 'Play').click()
  for (const key of ['s', 'a', 'Space']) await page.keyboard.down(key)
  await page.waitForTimeout(450)
  for (const key of ['s', 'a', 'Space']) await page.keyboard.up(key)
  await button(page, 'Pause').click()
  await capture(page, 'pause')
  await button(page, 'Resume').click()
  await expect(result(page)).toBeVisible({ timeout: 75_000 })
  await expect(result(page).getByRole('status')).toHaveText('Match registered.')
  await capture(page, 'result')

  await button(page, 'Main Menu').click()
  await tab(page, 'Ranking').click()
  await expect(page.getByRole('table')).toBeVisible()
  await capture(page, 'ranking')
  await tab(page, 'Match History').click()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(2)
  await capture(page, 'history')
  const readWorker = () => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration()
    return { scope: registration?.scope, script: registration?.active?.scriptURL, secure: window.isSecureContext }
  })
  const expectedWorker = { scope: root, script: root + 'mockServiceWorker.js', secure: true }
  await expect.poll(readWorker).toEqual(expectedWorker)
  const worker = await readWorker()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(arena(page)).toHaveAttribute('data-state', 'ready')
  await button(page, 'Last Result').click()
  await expect(result(page).getByRole('status')).toHaveText('Match registered.')
  expect(api).toEqual([
    { path: `${base}api/matches`, method: 'POST', status: 201, worker: true },
    { path: `${base}api/ranking`, method: 'GET', status: 200, worker: true },
    { path: `${base}api/matches`, method: 'GET', status: 200, worker: true },
  ])
  await button(page, 'Main Menu').click()
  await tab(page, 'Match History').click()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(2)
  await expect.poll(readWorker).toEqual(expectedWorker)
  expect(api.at(-1)).toEqual({ path: `${base}api/matches`, method: 'GET', status: 200, worker: true })
  expect(audio).toHaveLength(5)
  expect(audio.every((code) => code === 200 || code === 304)).toBe(true)
  expect(consoleErrors).toEqual([])

  const mobile = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 844, height: 390 } })
  const phone = await mobile.newPage()
  phone.setDefaultTimeout(15_000)
  phone.setDefaultNavigationTimeout(15_000)
  const { promise: assetGate, resolve: releaseAsset } = Promise.withResolvers()
  await phone.route('**/assets/arena/water.png', async (route) => {
    await assetGate
    await route.fulfill({ status: 503, body: 'Simulated asset failure' })
  }, { times: 1 })
  try {
    await phone.goto(root, { waitUntil: 'domcontentloaded' })
    await expect(phone.getByText('Loading arena…')).toBeVisible()
    await capture(phone, 'loading')
  } finally {
    releaseAsset()
  }
  await expect(phone.getByRole('alert')).toHaveText('The arena could not load.')
  await capture(phone, 'asset-error')
  await button(phone, 'Retry').tap()
  await expect(arena(phone)).toHaveAttribute('data-state', 'ready')
  await tab(phone, 'Ranking').tap()
  await expect(phone.getByRole('table')).toBeVisible()
  await phone.getByLabel('Network scenario').selectOption('ranking-error')
  await expect(phone.getByRole('alert')).toBeVisible()
  await expect(button(phone, 'Retry')).toBeInViewport({ ratio: 1 })
  await capture(phone, 'api-error')
  await tab(phone, 'Harbor').tap()
  await button(phone, 'Play').tap()
  await expect(phone.getByRole('group', { name: 'Match statistics' })).toBeInViewport({ ratio: 1 })
  await expect(button(phone, 'Reverse')).toBeInViewport({ ratio: 1 })
  expect(await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1)
  await capture(phone, 'landscape')

  const report = {
    browser: browser.version(), viewport: '1366x768', mobileViewport: '844x390', base, https: Boolean(https), worker, api, audio, consoleErrors,
    restored: true, assetRecovery: true, rankingErrorUsable: true, productionHooksAbsent,
  }
  await writeFile(join(evidence, 'production-smoke.json'), JSON.stringify(report, null, 2) + '\n')
  console.log(report)
} finally {
  await browser.close()
  await new Promise((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()))
}
