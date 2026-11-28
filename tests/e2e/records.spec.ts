import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { advance, openArena, setOptions, startBattle } from '../support/gameplay'
import type { NetworkScenario } from '../../src/integrations/mocks/scenarios'

async function tab(page: Page, name: 'Ranking' | 'Match History') {
  await page.getByRole('tab', { name, exact: true }).click()
  return page.getByRole('tabpanel', { name, exact: true })
}

async function scenario(page: Page, value: NetworkScenario) {
  await page.getByLabel('Network scenario').selectOption(value)
}

function matchDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Match complete' })
}

async function finishMatch(page: Page) {
  const state = await advance(page, 3_000)
  if (!state.result) throw new Error('The real seeded battle has not completed')
  await expect(matchDialog(page)).toBeVisible()
  return state.result
}

test('reactivates MSW after its process stops and retries a pending result once', async ({ context, page }) => {
  const session = await context.newCDPSession(page)
  const workers = new Map<string, { status: string; runningStatus: string; scriptURL: string }>()
  session.on('ServiceWorker.workerVersionUpdated', ({ versions }) => {
    for (const worker of versions) workers.set(worker.versionId, worker)
  })
  await session.send('ServiceWorker.enable')
  async function stopWorker() {
    const script = await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)
    const version = [...workers].find(([, worker]) => worker.scriptURL === script && worker.status === 'activated')
    if (!version) throw new Error('MSW must be activated before its process stops')
    const [versionId] = version
    await session.send('ServiceWorker.stopWorker', { versionId })
    await expect.poll(() => workers.get(versionId)?.runningStatus).toBe('stopped')
    expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toBe(script)
  }

  try {
    await openArena(page)
    await expect((await tab(page, 'Ranking')).getByRole('table')).toBeVisible()
    await stopWorker()
    const historyRead = page.waitForResponse(response => new URL(response.url()).pathname === '/api/matches'
      && response.request().method() === 'GET')
    const history = await tab(page, 'Match History')
    expect((await historyRead).status()).toBe(200)
    expect((await historyRead).fromServiceWorker()).toBe(true)
    await expect(history.getByText('No completed matches yet.')).toBeVisible()

    await scenario(page, 'timeout-after-write')
    await startBattle(page)
    const pending = await finishMatch(page)
    const dialog = matchDialog(page)
    await expect(dialog.getByRole('alert')).toContainText('timed out')
    await stopWorker()
    const retry = page.waitForResponse(response => new URL(response.url()).pathname === '/api/matches'
      && response.request().method() === 'POST')
    await dialog.getByRole('button', { name: 'Retry registration' }).click()
    const response = await retry
    expect(response.status()).toBe(200)
    expect(response.fromServiceWorker()).toBe(true)
    expect(response.request().headers()['idempotency-key']).toBe(pending.matchId)
    await expect(dialog.getByRole('status')).toHaveText('Match registered.')

    await openArena(page)
    const refreshed = await tab(page, 'Match History')
    await expect(refreshed.locator(`[data-match-id="${pending.matchId}"]`)).toHaveCount(1)
    await expect(refreshed.getByRole('row')).toHaveCount(2)
    await expect(refreshed.getByRole('region', { name: 'Pending registrations' })).toHaveCount(0)
  } finally {
    await session.detach()
  }
})

test('navigates accessible tabs, paginates, and keeps the latest out-of-order response', async ({ page }, testInfo) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await openArena(page)
  const instructions = page.getByRole('button', { name: 'Instructions' })
  await instructions.click()
  const controls = page.getByRole('dialog', { name: 'Instructions' })
  await expect(controls.getByText('Reverse', { exact: true })).toBeVisible()
  await controls.getByRole('button', { name: 'Done' }).click()
  await expect(instructions).toBeFocused()
  await page.getByRole('tab', { name: 'Harbor' }).focus()
  await page.keyboard.press('ArrowRight')
  const panel = page.getByRole('tabpanel', { name: 'Ranking' })
  await expect(panel.getByRole('table')).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Ranking' })).toHaveAttribute('aria-selected', 'true')
  await expect(panel.getByRole('row').nth(1)).toContainText('Captain Flint')
  await expect(panel.getByRole('row').nth(2)).toContainText('Red Sparrow')

  await scenario(page, 'pagination')
  await expect(panel.getByText('Page 1 of 3')).toBeVisible()
  await panel.getByRole('button', { name: 'Next' }).click()
  await expect(panel.getByRole('row').nth(1)).toContainText('Iron Marlow')
  await panel.getByRole('button', { name: 'Next' }).click()
  await expect(panel.getByText('Page 3 of 3')).toBeVisible()
  await expect(panel.getByRole('row').nth(1)).toContainText('Jack Rackham')

  await scenario(page, 'out-of-order')
  await expect(panel.getByRole('row').nth(1)).toContainText('Captain Flint')
  await panel.getByRole('button', { name: 'Next' }).click()
  await expect(panel.getByRole('row').nth(1)).toContainText('Iron Marlow')
  const slowRead = page.waitForRequest((request) => request.url().includes('/api/ranking?')
    && new URL(request.url()).searchParams.get('page') === '1')
  await panel.getByRole('button', { name: 'Previous' }).click()
  const earlier = await slowRead
  await panel.getByRole('button', { name: 'Next' }).click()
  await expect(panel.getByText('Page 2 of 3')).toBeVisible()
  await expect(panel.getByRole('row').nth(1)).toContainText('Iron Marlow')
  const earlierResponse = await earlier.response()
  if (earlierResponse) await earlierResponse.finished()
  await expect(panel.getByRole('row').nth(1)).toContainText('Iron Marlow')
  await testInfo.attach('ranking', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' })
  expect(errors).toEqual([])
})

test('shows empty, delayed and failed reads with an actionable retry', async ({ page }) => {
  await openArena(page)
  const ranking = await tab(page, 'Ranking')
  await expect(ranking.getByRole('table')).toBeVisible()
  await scenario(page, 'empty')
  await expect(ranking.getByText('No scores for these settings yet.')).toBeVisible()
  await scenario(page, 'slow')
  await expect(ranking.getByText(/(?:Loading|Updating) ranking/)).toBeVisible()
  await expect(ranking.getByRole('table')).toBeVisible()
  await scenario(page, 'variable')
  await expect(ranking.getByRole('table')).toBeVisible()

  for (const [failure, message] of [
    ['network', 'The connection failed.'],
    ['timeout', 'The request timed out.'],
    ['http-400', 'The mock service rejected this request.'],
    ['http-500', 'The mock service returned HTTP 500.'],
    ['ranking-error', 'The mock service is temporarily unavailable.'],
  ] as const) {
    await scenario(page, failure)
    await expect(ranking.getByRole('alert')).toContainText(message)
  }
  const retried = page.waitForRequest((request) => request.url().includes('/api/ranking?'))
  await ranking.getByRole('button', { name: 'Retry', exact: true }).click()
  await retried
  await expect(ranking.getByRole('alert')).toContainText('temporarily unavailable')
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeEnabled()

  const history = await tab(page, 'Match History')
  await expect(history.getByText('No completed matches yet.')).toBeVisible()
  await scenario(page, 'history-error')
  await expect(history.getByRole('alert')).toContainText('temporarily unavailable')
  await expect((await tab(page, 'Ranking')).getByRole('table')).toBeVisible()
  await scenario(page, 'success')
  await expect(ranking.getByRole('alert')).toHaveCount(0)
})

test('recovers a post-write timeout after refresh without duplication and compares settings', async ({ page }, testInfo) => {
  await openArena(page)
  const ranking = await tab(page, 'Ranking')
  await expect(ranking.getByRole('table')).toBeVisible()
  await scenario(page, 'timeout-after-write')
  const posts: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/matches')) {
      posts.push(request.headers()['idempotency-key'])
    }
  })
  await startBattle(page)
  const match = await finishMatch(page)
  await expect(matchDialog(page).getByRole('alert')).toContainText('timed out')

  await openArena(page)
  await page.getByRole('button', { name: 'Last Result' }).click()
  await expect(matchDialog(page).getByRole('status')).toHaveText('Registration pending.')
  const retry = matchDialog(page).getByRole('button', { name: 'Retry registration' })
  await retry.evaluate((button) => {
    if (!(button instanceof HTMLButtonElement)) throw new Error('Retry must be a button')
    button.click()
    button.click()
  })
  await expect(matchDialog(page).getByRole('status')).toHaveText('Match registered.')
  expect(posts).toEqual([match.matchId, match.matchId])
  await testInfo.attach('registered-result', { body: await page.screenshot(), contentType: 'image/png' })
  await matchDialog(page).getByRole('button', { name: 'Main Menu' }).click()
  const history = await tab(page, 'Match History')
  const row = `[data-match-id="${match.matchId}"]`
  await expect(history.locator(row)).toHaveCount(1)

  await tab(page, 'Ranking')
  await ranking.getByRole('button', { name: 'Next' }).click()
  await expect(ranking.locator(row)).toHaveCount(1)
  await expect(ranking.locator(row)).toContainText('You')
  await setOptions(page, 60, 10)
  await expect(ranking.getByText('60s battles · 10s spawn interval')).toBeVisible()
  await expect(ranking.getByRole('table')).toBeVisible()
  await expect(ranking.locator(row)).toHaveCount(0)
  await expect((await tab(page, 'Match History')).locator(row)).toHaveCount(1)
})

test('persists multiple pending results, allows play during failure and paginates recovered history', async ({ page }, testInfo) => {
  test.setTimeout(55_000)
  await openArena(page)
  const history = await tab(page, 'Match History')
  await scenario(page, 'write-unavailable')
  await startBattle(page)
  const first = await finishMatch(page)
  await expect(matchDialog(page).getByRole('alert')).toContainText('registration is temporarily unavailable')
  await matchDialog(page).getByRole('button', { name: 'Play Again' }).click()
  const second = await finishMatch(page)
  await expect(matchDialog(page).getByRole('alert')).toBeVisible()
  expect(second.matchId).not.toBe(first.matchId)
  await openArena(page)
  await tab(page, 'Match History')
  const pending = history.getByRole('region', { name: 'Pending registrations' })
  await expect(pending.getByRole('listitem')).toHaveCount(2)
  await scenario(page, 'success')
  for (let remaining = 2; remaining > 0; remaining -= 1) {
    await pending.getByRole('button', { name: 'Retry registration' }).first().click()
    await expect(pending.getByRole('listitem')).toHaveCount(remaining - 1)
  }
  await expect(history.getByRole('row')).toHaveCount(3)

  for (let index = 0; index < 4; index += 1) {
    if (index === 0) await startBattle(page)
    else await matchDialog(page).getByRole('button', { name: 'Play Again' }).click()
    await finishMatch(page)
    await expect(matchDialog(page).getByRole('status')).toHaveText('Match registered.')
  }
  await matchDialog(page).getByRole('button', { name: 'Main Menu' }).click()
  await tab(page, 'Match History')
  await expect(history.getByText('Page 1 of 2')).toBeVisible()
  await expect(history.getByRole('row')).toHaveCount(6)
  await testInfo.attach('match-history', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' })
  await history.getByRole('button', { name: 'Next' }).click()
  await expect(history.locator(`[data-match-id="${first.matchId}"]`)).toHaveCount(1)
  await expect(history.getByRole('row')).toHaveCount(2)

  await startBattle(page)
  await advance(page, 60)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Main Menu' }).click()
  await tab(page, 'Match History')
  await expect(history.getByText('Page 1 of 2')).toBeVisible()
  await history.getByRole('button', { name: 'Next' }).click()
  await expect(history.getByRole('row')).toHaveCount(2)
  await history.getByRole('button', { name: 'Reset mock data' }).click()
  await expect(history.getByText('No completed matches yet.')).toBeVisible()
  await expect(history.getByLabel('Network scenario')).toHaveValue('success')
})

test('recovers a confirmed registration when clearing the local outbox fails', async ({ page }) => {
  await openArena(page)
  const posts: number[] = []
  page.on('response', (response) => {
    if (response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/matches') {
      posts.push(response.status())
    }
  })
  await page.evaluate(() => {
    const remove = IDBObjectStore.prototype.delete
    IDBObjectStore.prototype.delete = function (this: IDBObjectStore, key) {
      if (this.name === 'outbox') {
        IDBObjectStore.prototype.delete = remove
        throw new DOMException('Injected outbox failure', 'UnknownError')
      }
      return remove.call(this, key)
    }
  })

  await startBattle(page)
  const match = await finishMatch(page)
  const dialog = matchDialog(page)
  await expect(dialog.getByRole('alert')).toHaveText('The match was registered, but this browser could not clear the pending entry.')
  await dialog.getByRole('button', { name: 'Retry registration' }).click()
  await expect(dialog.getByRole('status')).toHaveText('Match registered.')
  expect(posts).toEqual([201, 200])

  await dialog.getByRole('button', { name: 'Main Menu' }).click()
  const history = await tab(page, 'Match History')
  await expect(history.locator(`[data-match-id="${match.matchId}"]`)).toHaveCount(1)
  await expect(history.getByRole('region', { name: 'Pending registrations' })).toHaveCount(0)
})
