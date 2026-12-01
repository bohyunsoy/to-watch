import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dayKey,
  defaults,
  ledger,
  level,
  monthKey,
  previousMonth,
  quota,
  recommend,
  type Plan,
} from '../lib/model.ts'
import { demoMovies } from '../lib/demo.ts'

test('all quotas sum to the requested count', () => {
  for (let count = 1; count <= 50; count++)
    for (let style = 0; style < 3; style++)
      assert.equal(
        quota(count, style).reduce((a, b) => a + b, 0),
        count,
      )
  assert.deepEqual(quota(8, 1), [5, 2, 1])
})
test('demo has 50+ distinct TMDB titles and produces eight eligible picks', () => {
  assert.ok(demoMovies.length >= 50)
  assert.equal(new Set(demoMovies.map((m) => m.id)).size, demoMovies.length)
  const recs = recommend(demoMovies, defaults, 8, [], [])
  assert.equal(recs.length, 8)
  assert.ok(recs.every((m) => m.demo && m.providers.some((p) => defaults.providers.includes(p))))
})
test('OTT, taste, history and shortfalls affect selection', () => {
  const netflix = recommend(demoMovies, { ...defaults, providers: ['Netflix'] }, 8, [76], [])
  const mubi = recommend(demoMovies, { ...defaults, providers: ['MUBI'] }, 8, [], [])
  assert.ok(netflix.every((m) => m.providers.includes('Netflix') && m.id !== 76))
  assert.ok(mubi.every((m) => m.providers.includes('MUBI')))
  assert.notDeepEqual(
    netflix.map((m) => m.id),
    mubi.map((m) => m.id),
  )
  const drama = recommend(demoMovies, { ...defaults, genres: ['Drama'] }, 8, [], []),
    animation = recommend(demoMovies, { ...defaults, genres: ['Animation'] }, 8, [], [])
  assert.notDeepEqual(
    drama.map((m) => m.id),
    animation.map((m) => m.id),
  )
  assert.equal(recommend(demoMovies, { ...defaults, providers: [] }, 8, [], []).length, 0)
  const seen = new Set(drama.map((m) => m.id))
  assert.ok(recommend(demoMovies, defaults, 3, [...seen], []).every((m) => !seen.has(m.id)))
})
test('watch, review, firsts, milestones, level and undo share a deterministic XP ledger', () => {
  const movie = demoMovies[0],
    key = '2026-12'
  const entry = { date: '2026-12-01', rating: 4, review: '좋아요' }
  const plan: Plan = {
    key,
    goal: 1,
    bonusGoal: 1,
    movies: [movie],
    watched: { [movie.id]: entry },
    demo: true,
  }
  const first = ledger({ [key]: plan })
  assert.equal(first.xp, 75)
  assert.equal(level(first.xp), 1)
  assert.deepEqual(
    ledger({ [key]: { ...plan, watched: { [movie.id]: { ...entry, rating: 5 } } } }),
    first,
  )
  assert.equal(ledger({ [key]: { ...plan, watched: {} } }).xp, 0)
  assert.deepEqual(ledger({ [key]: plan }), first)
  assert.equal(ledger({ [key]: { ...plan, bonusGoal: 4 } }).xp, 35)
})
test('sequential months award one three-month streak event', () => {
  const plans = Object.fromEntries(
    ['2026-10', '2026-11', '2026-12'].map((key, i) => {
      const movie = demoMovies[i]
      return [
        key,
        {
          key,
          goal: 1,
          bonusGoal: 1,
          movies: [movie],
          watched: { [movie.id]: { date: key + '-01' } },
          demo: true,
        },
      ]
    }),
  )
  assert.equal(ledger(plans, '2026-12').streak, 3)
  assert.equal(ledger(plans).events['streak:2026-12'].xp, 50)
  assert.equal(
    ledger({ ...plans, '2026-11': { ...plans['2026-11'], watched: {} } }).events['streak:2026-12'],
    undefined,
  )
})
test('Asia/Seoul rollover and January boundary are deterministic', () => {
  const instant = new Date('2026-11-30T15:00:00Z')
  assert.equal(monthKey(instant), '2026-12')
  assert.equal(dayKey(instant), '2026-12-01')
  assert.equal(previousMonth('2027-01'), '2026-12')
})
