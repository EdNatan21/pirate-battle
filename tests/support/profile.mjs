/* global window, document, performance, EventTarget, KeyboardEvent, console, process, URL */
import { chromium, expect } from '@playwright/test'
import { preview } from 'vite'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { cpus, release, totalmem, version } from 'node:os'
import { resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [rendererMode = 'hardware', output = 'test-results/profile'] = process.argv.slice(2)
if (rendererMode !== 'hardware' && rendererMode !== 'swiftshader') throw new Error('Expected hardware or swiftshader.')
const evidence = pathToFileURL(resolve(output, rendererMode) + sep)
const route = JSON.parse(await readFile(new URL('./profile-route.json', import.meta.url), 'utf8'))
const keyCodes = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'Space']
const viewport = { width: 1366, height: 768 }
await mkdir(evidence, { recursive: true })

const server = await preview({
  mode: 'profile', build: { outDir: 'node_modules/.cache/pirate-profile' },
  preview: { host: '127.0.0.1', port: 4186, strictPort: true },
})
const fullChromium = rendererMode === 'hardware'
const browser = await chromium.launch(fullChromium ? { channel: 'chromium', headless: true } : {})
try {
  const hardware = await (await browser.newBrowserCDPSession()).send('SystemInfo.getInfo')
  const renderer = hardware.gpu.auxAttributes?.glRenderer
  expect(typeof renderer).toBe('string')
  expect(/SwiftShader/i.test(renderer)).toBe(!fullChromium)
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  const errors = []
  const requests = []
  const failedResponses = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push({ message: message.text(), url: message.location().url })
  })
  page.on('response', (response) => {
    if (response.status() >= 400) failedResponses.push({ url: response.url(), status: response.status() })
    if (new URL(response.url()).pathname.startsWith('/api/')) {
      requests.push({
        path: new URL(response.url()).pathname, method: response.request().method(),
        id: response.request().headers()['idempotency-key'], status: response.status(), worker: response.fromServiceWorker(),
      })
    }
  })

  await page.addInitScript(({ route, keyCodes }) => {
    const samples = []
    let keys = 0
    let move = 0
    let nextChange = 0
    const metrics = { recording: false, frames: samples, commits: 0 }
    window.__pirateProfileMetrics = metrics
    const listenerTypes = new Set(['keydown', 'keyup', 'blur', 'visibilitychange'])
    const tracked = new Map()
    const add = EventTarget.prototype.addEventListener
    const remove = EventTarget.prototype.removeEventListener
    function listenerSet(target, type, options) {
      if ((target !== window && target !== document) || !listenerTypes.has(type)) return
      const key = [target === window ? 'window' : 'document', type, !!(typeof options === 'boolean' ? options : options?.capture)].join('.')
      if (!tracked.has(key)) tracked.set(key, new Set())
      return tracked.get(key)
    }
    EventTarget.prototype.addEventListener = function (type, listener, options) {
      if (listener) listenerSet(this, type, options)?.add(listener)
      return add.call(this, type, listener, options)
    }
    EventTarget.prototype.removeEventListener = function (type, listener, options) {
      listenerSet(this, type, options)?.delete(listener)
      return remove.call(this, type, listener, options)
    }
    metrics.listeners = () => Object.fromEntries([...tracked].map(([key, listeners]) => [key, listeners.size]))
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true,
      inject: () => 1,
      onCommitFiberRoot: () => { metrics.commits += 1 },
      onCommitFiberUnmount: () => {},
    }
    window.__pirateBattleProfile = {
      seed: route.seed,
      beforeStep(tick) {
        if (!metrics.recording || tick !== nextChange) return
        const [mask, length] = route.segments[move++] ?? [0, 0]
        for (const [index, code] of keyCodes.entries()) {
          const bit = 1 << index
          if ((keys & bit) !== (mask & bit)) {
            window.dispatchEvent(new KeyboardEvent(mask & bit ? 'keydown' : 'keyup', { code, cancelable: true }))
          }
        }
        keys = mask
        nextChange += length
      },
      frame(tick, enemies, projectiles, effects) {
        if (metrics.recording) samples.push([performance.now(), tick, enemies, projectiles, effects])
      },
    }
  }, { route, keyCodes })

  const base = 'http://127.0.0.1:4186/'
  const arena = page.getByRole('region', { name: 'Naval arena' })
  const result = page.getByRole('dialog', { name: 'Match complete' })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const capture = (name) => page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, evidence)), scale: 'css' })
  await page.goto(base)
  await expect(arena).toHaveAttribute('data-state', 'ready', { timeout: 20_000 })
  await expect.poll(() => page.evaluate(() => Boolean(window.__pirateBattleProfile?.resources))).toBe(true)
  await capture('harbor')
  await button('Instructions').click()
  await capture('instructions')
  await button('Done').click()
  await button('Options').click()
  await capture('options')
  await page.getByLabel('Game session time').fill('180')
  await expect(page.getByLabel('Enemy spawn time')).toHaveValue('3')
  await button('Save Options').click()

  async function resources(label) {
    await cdp.send('HeapProfiler.collectGarbage')
    const [heap, dom, app] = await Promise.all([
      cdp.send('Runtime.getHeapUsage'), cdp.send('Memory.getDOMCounters'), page.evaluate(() => ({
        phase: document.querySelector('.arena-frame')?.getAttribute('data-phase'),
        canvas: document.querySelectorAll('canvas').length,
        commits: window.__pirateProfileMetrics.commits,
        listeners: window.__pirateProfileMetrics.listeners(),
        ...window.__pirateBattleProfile.resources(),
      })),
    ])
    return { label, heapBytes: heap.usedSize, backingBytes: heap.backingStorageSize, ...dom, ...app }
  }

  const baseline = await resources('Initial harbor')
  await page.evaluate(() => { window.__pirateProfileMetrics.recording = true })
  await button('Play').click()
  await expect(arena).toHaveAttribute('data-phase', 'playing')
  console.log('Recording a 180-second real-clock match.')
  await expect(result).toBeVisible({ timeout: 235_000 })
  await expect(result.getByText('Time expired', { exact: true })).toBeVisible()
  await expect(result.getByText('03:00', { exact: true })).toBeVisible()
  await expect(result.getByRole('status')).toHaveText('Match registered.')
  const score = await result.getByText('Total score', { exact: true }).evaluate((node) => Number(node.nextElementSibling.textContent))
  const measured = await page.evaluate(() => {
    const probe = window.__pirateProfileMetrics
    probe.recording = false
    return { frames: probe.frames, commits: probe.commits }
  })
  const health = await page.getByText('Health', { exact: true }).evaluate((node) => node.nextElementSibling.textContent)
  await capture('result')

  const frames = measured.frames.map(([time, tick, enemies, projectiles, effects], index) => ({
    elapsedMs: time - measured.frames[0][0], intervalMs: index ? time - measured.frames[index - 1][0] : null,
    tick, enemies, projectiles, effects,
  }))
  const intervals = frames.slice(1).map(({ intervalMs }) => intervalMs)
  const sorted = [...intervals].sort((a, b) => a - b)
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length
  const p95 = (values) => values[Math.ceil(values.length * 0.95) - 1]
  const busy = frames.filter(({ projectiles, enemies }) => projectiles >= 7 || enemies >= 4).flatMap(({ intervalMs }) => intervalMs === null ? [] : [intervalMs])
  await writeFile(new URL('frames.csv', evidence), [
    'elapsed_ms,interval_ms,tick,enemy_ships,projectiles,transient_effects',
    ...frames.map(({ elapsedMs, intervalMs, tick, enemies, projectiles, effects }) =>
      [elapsedMs.toFixed(3), intervalMs?.toFixed(3), tick, enemies, projectiles, effects].join(',')),
  ].join('\n') + '\n')
  const performanceReport = {
    samples: frames.length, wallSeconds: frames.at(-1).elapsedMs / 1000, activeSeconds: 180, seed: route.seed, score, health,
    fps: 1000 / mean(intervals), meanFrameMs: mean(intervals), p95Ms: p95(sorted), maxFrameMs: sorted.at(-1),
    averageEnemies: mean(frames.map(({ enemies }) => enemies)), maxEnemies: Math.max(...frames.map(({ enemies }) => enemies)),
    averageProjectiles: mean(frames.map(({ projectiles }) => projectiles)), maxProjectiles: Math.max(...frames.map(({ projectiles }) => projectiles)),
    averageEntities: mean(frames.map(({ enemies, projectiles, effects }) => 1 + enemies + projectiles + effects)),
    maxEntities: Math.max(...frames.map(({ enemies, projectiles, effects }) => 1 + enemies + projectiles + effects)),
    busy: { samples: busy.length, meanFrameMs: mean(busy), fps: 1000 / mean(busy), p95Ms: p95(busy.sort((a, b) => a - b)) },
    rootCommitsFromStartThroughResult: measured.commits - baseline.commits,
  }
  await writeFile(new URL('performance.json', evidence), JSON.stringify(performanceReport, null, 2) + '\n')
  console.log(performanceReport)

  const idle = await resources('Warm result')
  const memory = [baseline, idle]
  const keys = ['window.keydown.false', 'window.keyup.false', 'window.blur.false', 'document.visibilitychange.false']
  function expectInputListeners(snapshot, delta) {
    for (const key of keys) expect(snapshot.listeners[key] ?? 0, key).toBe((idle.listeners[key] ?? 0) + delta)
  }
  for (let cycle = 1; cycle <= 5; cycle += 1) {
    await button('Play Again').click()
    await expect(arena).toHaveAttribute('data-phase', 'playing')
    const start = await resources(`Cycle ${cycle} start`)
    expect(start).toMatchObject({ canvas: 1, tickerStarted: true, tickerListeners: 2, textures: 44, dynamicViews: 0 })
    expectInputListeners(start, 1)
    memory.push(start)
    await page.keyboard.down('Space')
    await page.keyboard.down('q')
    await page.waitForTimeout(1600)
    await page.keyboard.up('Space')
    await page.keyboard.up('q')
    await expect(result).toBeVisible({ timeout: 80_000 })
    await expect(result.getByRole('status')).toHaveText('Match registered.')
    const end = await resources(`Cycle ${cycle} result`)
    expect(end).toMatchObject({ canvas: 1, tickerStarted: false, tickerListeners: 2, textures: 44 })
    expectInputListeners(end, 0)
    memory.push(end)
    console.log(`Cycle ${cycle} completed and registered.`)
  }

  await button('Main Menu').click()
  const menu = await resources('Return to harbor')
  expect(menu).toMatchObject({ canvas: 1, tickerStarted: false, dynamicViews: 0 })
  expectInputListeners(menu, 0)
  memory.push(menu)
  await page.getByRole('tab', { name: 'Ranking' }).click()
  await expect(page.getByRole('table')).toBeVisible()
  await capture('ranking')
  await page.getByRole('tab', { name: 'Match History' }).click()
  await expect(page.getByRole('table')).toBeVisible()
  await capture('history')
  await page.reload()
  await expect(arena).toHaveAttribute('data-state', 'ready', { timeout: 15_000 })
  await button('Last Result').click()
  await expect(result.getByRole('status')).toHaveText('Match registered.')
  const writes = requests.filter(({ method }) => method === 'POST')
  expect(writes).toHaveLength(6)
  expect(new Set(writes.map(({ id }) => id)).size).toBe(6)
  expect(requests.every(({ worker }) => worker)).toBe(true)

  await writeFile(new URL('resources.json', evidence), JSON.stringify({
    environment: {
      os: version(), release: release(), processor: cpus()[0]?.model, logicalProcessors: cpus().length,
      memoryBytes: totalmem(), browser: browser.version(), channel: fullChromium ? 'chromium' : 'chromium-headless-shell',
      node: process.version, headless: true, viewport, devicePixelRatio: 1, renderer,
      graphics: hardware.gpu.devices.map(({ vendorString, deviceString }) => ({ vendorString, deviceString })),
    },
    match: { sessionSeconds: 180, spawnIntervalSeconds: 3, seed: route.seed },
    requests, errors, failedResponses, memory,
  }, null, 2) + '\n')
  expect(errors).toEqual([])
} finally {
  await browser.close()
  await new Promise((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()))
}
