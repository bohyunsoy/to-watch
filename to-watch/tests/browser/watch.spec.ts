import { test, expect, type Page } from '@playwright/test'

function navigation(page: Page, width: number, name: string) {
  return page
    .getByRole('navigation', { name: width <= 680 ? '하단 메뉴' : '주 메뉴' })
    .getByRole('button', { name, exact: true })
}
for (const width of [320, 375, 390, 430, 1366]) {
  test('no horizontal overflow in four screens at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto('/')
    for (const [tab, title] of [
      ['Watchlist', /This month’s watchlist/],
      ['Journey', 'Journey.'],
      ['Archive', 'My archive.'],
      ['Settings', 'Settings.'],
    ] as const) {
      await navigation(page, width, tab).click()
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      )
    }
    await navigation(page, width, 'Watchlist').click()
    await page.getByRole('button', { name: 'Perfect Days', exact: false }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(
      await page.getByRole('dialog').evaluate((element) => element.getBoundingClientRect().width),
    ).toBeLessThanOrEqual(width)
    expect(errors).toEqual([])
  })
}

test('demo onboarding, replacement, notes, XP, reload and offline undo', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByText('Demo mode')).toBeVisible()
  await page.getByRole('button', { name: 'Create my list' }).click()
  await page.getByRole('button', { name: 'Get started' }).click()
  await page.getByRole('button', { name: '8편', exact: true }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'OTT' })).toBeVisible()
  for (const provider of ['Netflix', 'WATCHA', 'MUBI'])
    await page.getByRole('button', { name: provider, exact: true }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Drama', exact: true }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Generate my watchlist' }).click()
  await expect(page.getByRole('checkbox')).toHaveCount(8)
  const original = await page.getByRole('checkbox').first().getAttribute('aria-label')
  await page.locator('.row-menu').first().click()
  await page.getByRole('button', { name: 'Replace movie' }).click()
  await page.getByRole('button', { name: '취향에 맞지 않아요.' }).click()
  await page.getByRole('button', { name: 'Find alternatives' }).click()
  await expect(page.locator('.alternates .row-main')).toHaveCount(3)
  await page.getByRole('button', { name: 'Choose for me' }).click()
  await expect(page.getByRole('checkbox')).toHaveCount(8)
  await expect(page.getByRole('checkbox', { name: original! })).toHaveCount(0)
  const checkbox = page.getByRole('checkbox').first()
  const checkedName = await checkbox.getAttribute('aria-label')
  await checkbox.click()
  await expect(page.getByRole('progressbar', { name: '월간 목표 진행률' })).toHaveAttribute(
    'aria-valuenow',
    '13',
  )
  await page.locator('.movie-row .row-main').first().click()
  await page.getByRole('combobox', { name: '별점', exact: true }).selectOption('4.5')
  await page.getByLabel('한 줄 감상평').fill('오래 기억하고 싶은 영화.')
  await page.getByRole('button', { name: 'Save notes' }).click()
  await expect(page.locator('.toast')).toContainText('저장')
  await page.getByRole('button', { name: '닫기' }).click()
  let promoted = false
  for (let i = 1; i < 4; i++) {
    await page.getByRole('checkbox').nth(i).click()
    if (await page.getByRole('dialog').isVisible()) {
      await expect(page.getByRole('dialog')).toContainText('LEVEL UP')
      promoted = true
      await page.getByRole('button', { name: '닫기' }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  }
  expect(promoted).toBe(true)
  await navigation(page, 390, 'Journey').click()
  await expect(page.getByRole('heading', { name: 'Cinema Kid', exact: true })).toBeVisible()
  await navigation(page, 390, 'Archive').click()
  await expect(page.locator('.poster-tile')).toHaveCount(4)
  await expect(page.getByText('4.5', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('checkbox', { name: checkedName! })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText(/오프라인 ·/)).toBeVisible()
  await page.getByRole('checkbox', { name: checkedName! }).click()
  await expect(page.getByRole('checkbox', { name: checkedName! })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  await navigation(page, 390, 'Archive').click()
  await expect(page.locator('.poster-tile')).toHaveCount(3)
})

test('API validates demo candidates, providers, and malformed requests', async ({ request }) => {
  const prefs = {
    goal: 8,
    providers: ['Netflix'],
    genres: ['Drama'],
    tags: [],
    style: 1,
    region: 'KR',
    notifications: false,
  }
  const response = await request.post('/api/recommend', {
    data: { count: 8, pref: prefs, excluded: [666277], wish: [] },
  })
  expect(response.ok()).toBe(true)
  const events = (await response.text())
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
  expect(events.filter((event) => 'stage' in event).map((event) => event.stage)).toEqual([0, 1, 2])
  const { movies, demo } = events.at(-1)
  expect(movies).toHaveLength(8)
  expect(demo).toBe(true)
  expect(
    movies.every(
      (movie: { demo: boolean; providers: string[]; id: number }) =>
        movie.demo && movie.providers.includes('Netflix') && movie.id !== 666277,
    ),
  ).toBe(true)
  expect((await request.post('/api/recommend', { data: { ...prefs, count: -1 } })).status()).toBe(
    400,
  )
  expect((await request.get('/api/cron')).status()).toBe(401)
  expect((await request.get('/api/providers?region=KR')).ok()).toBe(true)
  expect((await request.get('/manifest.webmanifest')).ok()).toBe(true)
})

test('a new Seoul month preserves the recap and requires a new list', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.clock.setFixedTime(new Date('2026-12-31T15:05:00Z'))
  const { initialState } = await import('../../lib/demo.ts')
  const sample = initialState()
  const samplePlan = Object.values(sample.plans)[0]
  const account = {
    ...sample,
    started: true,
    sample: false,
    plans: {
      '2026-12': {
        ...samplePlan,
        key: '2026-12',
        watched: { 76: { date: '2026-12-20', provider: 'WATCHA' } },
      },
    },
  }
  await page.addInitScript((state) => {
    if (!localStorage.getItem('to-watch-v1'))
      localStorage.setItem('to-watch-v1', JSON.stringify(state))
  }, account)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'January.' })).toBeVisible()
  await page.getByRole('button', { name: '2026-12 · Monthly recap' }).click()
  await expect(page.getByRole('heading', { name: 'Your month in films.' })).toBeVisible()
  await expect(page.getByRole('dialog')).toContainText('6편 / 1편')
  await page.getByRole('button', { name: '닫기' }).click()
  await page.getByRole('button', { name: 'Review & generate' }).click()
  await page.getByRole('button', { name: 'Generate my watchlist' }).click()
  await expect(page.getByRole('checkbox')).toHaveCount(8)
  for (const movie of samplePlan.movies) {
    await expect(
      page.getByRole('checkbox', { name: movie.title + ' 감상 완료', exact: true }),
    ).toHaveCount(0)
  }
  await navigation(page, 390, 'Archive').click()
  await expect(page.locator('.poster-tile')).toHaveCount(1)
})

test('이미 본 영화 replaces only that title and keeps it out of later picks', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await page.goto('/')
  const checks = page.getByRole('checkbox')
  const originalNames = await checks.evaluateAll((rows) =>
    rows.map((row) => row.getAttribute('aria-label')),
  )
  const watchedCount = await page.getByRole('checkbox', { checked: true }).count()
  const alreadySeen = page.getByRole('button', { name: 'Perfect Days · 이미 본 영화', exact: true })
  await page.route(
    '/api/recommend',
    (route) =>
      route.fulfill({
        contentType: 'application/x-ndjson',
        body: JSON.stringify({ demo: true, movies: [] }) + '\n',
      }),
    { times: 1 },
  )
  await alreadySeen.click()
  await expect(page.getByText('교체할 수 있는 영화가 없어요.')).toBeVisible()
  await expect(alreadySeen).toBeEnabled()
  await navigation(page, 320, 'Archive').click()
  await expect(page.locator('.poster-tile').filter({ hasText: 'Perfect Days' })).toHaveCount(1)
  await navigation(page, 320, 'Watchlist').click()

  await alreadySeen.click()
  await expect(alreadySeen).toHaveCount(0)
  const updatedNames = await checks.evaluateAll((rows) =>
    rows.map((row) => row.getAttribute('aria-label')),
  )
  expect(updatedNames).toHaveLength(originalNames.length)
  expect(updatedNames[2]).not.toBe(originalNames[2])
  expect(updatedNames.filter((_, index) => index !== 2)).toEqual(
    originalNames.filter((_, index) => index !== 2),
  )
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(watchedCount)

  await page.reload()
  await expect(alreadySeen).toHaveCount(0)
  const [nextRequest] = await Promise.all([
    page.waitForRequest((request) => request.url().endsWith('/api/recommend')),
    page.getByRole('button', { name: 'Amélie · 이미 본 영화', exact: true }).click(),
  ])
  expect(nextRequest.postDataJSON()).toMatchObject({
    count: 1,
    excluded: expect.arrayContaining([976893, 194]),
  })
  await expect(
    page.getByRole('button', { name: 'Amélie · 이미 본 영화', exact: true }),
  ).toHaveCount(0)
  await navigation(page, 320, 'Archive').click()
  const saved = page.locator('.poster-tile').filter({ hasText: 'Perfect Days' })
  await expect(saved).toHaveCount(1)
  await expect(page.locator('.poster-tile').filter({ hasText: 'Amélie' })).toHaveCount(1)
  await saved.click()
  await expect(page.getByRole('heading', { name: 'Watch notes' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo watched' })).toHaveCount(0)
})

test('applying settings replaces all pending films and preserves watched entries', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const { initialState } = await import('../../lib/demo.ts')
  const account = { ...initialState(), started: true, sample: false }
  const original = Object.values(account.plans)[0]
  await page.addInitScript((state) => {
    if (!localStorage.getItem('to-watch-v1'))
      localStorage.setItem('to-watch-v1', JSON.stringify(state))
  }, account)
  await page.goto('/')
  await navigation(page, 390, 'Settings').click()
  await page.getByText('Monthly goal', { exact: true }).click()
  await page.getByRole('button', { name: '4편', exact: true }).click()
  await page.getByText('Subscriptions', { exact: true }).click()
  await page.getByRole('button', { name: 'Netflix', exact: true }).click()
  await page.getByRole('button', { name: 'WATCHA', exact: true }).click()
  await page.getByText('Genres & tags', { exact: true }).click()
  for (const genre of ['Drama', 'Romance', 'Animation']) {
    await page.getByRole('button', { name: genre, exact: true }).click()
  }
  await page.getByRole('button', { name: 'Apply to this month' }).click()
  await page.route(
    '/api/recommend',
    (route) =>
      route.fulfill({
        contentType: 'application/x-ndjson',
        body: JSON.stringify({ demo: true, movies: [] }) + '\n',
      }),
    { times: 1 },
  )
  await page.getByRole('button', { name: 'Confirm change' }).click()
  await expect(page.getByText(/새 설정에 맞는 교체 후보가 없어요/)).toBeVisible()
  const snapshot = () => page.evaluate(() => JSON.parse(localStorage.getItem('to-watch-v1')!))
  expect((await snapshot()).plans[original.key]).toEqual(original)

  const [request] = await Promise.all([
    page.waitForRequest((r) => r.url().endsWith('/api/recommend')),
    page.getByRole('button', { name: 'Confirm change' }).click(),
  ])
  expect(request.postDataJSON()).toMatchObject({
    count: 2,
    pref: { providers: ['MUBI'], genres: ['Animation'], goal: 4 },
    excluded: expect.arrayContaining(original.movies.map((movie) => movie.id)),
  })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await navigation(page, 390, 'Watchlist').click()
  await expect(page.getByRole('checkbox')).toHaveCount(4)
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(2)
  const updated = (await snapshot()).plans[original.key] as typeof original
  expect(updated.watched).toEqual(original.watched)
  expect(updated.bonusGoal).toBe(original.bonusGoal)
  expect(updated.movies.slice(0, 2)).toEqual(original.movies.slice(0, 2))
  expect(
    updated.movies
      .slice(2)
      .every(
        (movie) =>
          movie.providers.includes('MUBI') && !original.movies.some((old) => old.id === movie.id),
      ),
  ).toBe(true)
})
