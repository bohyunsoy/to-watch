import test from 'node:test'
import assert from 'node:assert/strict'
import { adapter, candidates, select, type Input } from '../lib/server.ts'
import { defaults } from '../lib/model.ts'

const input: Input = {
  pref: { ...defaults, providers: ['Netflix'] },
  count: 1,
  excluded: [14],
  wish: [],
}
const netflix = { provider_id: 91377, provider_name: 'Netflix' }
const watcha = { provider_id: 200, provider_name: 'Watcha' }
const makeFilm = (id: number) => ({
  id,
  title: '영화 ' + id,
  original_title: 'Movie ' + id,
  runtime: 112,
  release_date: '2023-06-01',
  overview: '줄거리',
  genres: [{ id: 18, name: '드라마' }],
  production_countries: [{ iso_3166_1: 'KR' }],
  credits: {
    crew: [{ job: 'Director', name: '감독 이름', gender: 2 }],
    cast: [{ name: '배우 이름' }],
  },
  keywords: { keywords: [{ name: 'coming of age' }] },
  poster_path: '/poster.jpg',
  backdrop_path: '/backdrop.jpg',
  vote_average: 8,
  vote_count: 30,
  popularity: 20,
  'watch/providers': {
    results: {
      KR: {
        link: 'https://www.themoviedb.org/movie/' + id + '/watch?locale=KR',
        flatrate: id === 12 ? [] : [netflix, watcha],
        rent: [netflix],
        buy: [watcha],
      },
    },
  },
})

test('live providers use catalog IDs, exclude rental-only and watched films, and preserve verified offers', async (t) => {
  const keys = { tmdb: process.env.TMDB_READ_TOKEN, openAI: process.env.OPENAI_API_KEY }
  process.env.TMDB_READ_TOKEN = 'test-placeholder'
  delete process.env.OPENAI_API_KEY
  t.after(() => {
    if (keys.tmdb) process.env.TMDB_READ_TOKEN = keys.tmdb
    else delete process.env.TMDB_READ_TOKEN
    if (keys.openAI) process.env.OPENAI_API_KEY = keys.openAI
    else delete process.env.OPENAI_API_KEY
  })
  const checked: string[] = []
  let aiMode: 'invalid' | 'valid' = 'invalid'
  t.mock.method(globalThis, 'fetch', async (value: URL | string) => {
    const url = new URL(value),
      headers = { date: 'Tue, 01 Dec 2026 00:00:00 GMT' }
    if (url.hostname === 'api.openai.com') {
      return Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                movies: [
                  {
                    tmdbId: aiMode === 'invalid' ? 9999 : 13,
                    recommendationType: 'preferred',
                    reason: 'AI가 설명한 이유',
                    priority: 1,
                  },
                ],
              }),
            },
          },
        ],
      })
    }
    if (url.pathname.endsWith('/watch/providers/movie')) {
      assert.equal(url.searchParams.get('watch_region'), 'KR')
      return Response.json({ results: [netflix, watcha] })
    }
    if (url.pathname.endsWith('/discover/movie')) {
      assert.equal(url.searchParams.get('with_watch_providers'), '91377')
      assert.equal(url.searchParams.get('with_watch_monetization_types'), 'flatrate')
      return Response.json({ results: [{ id: 12 }, { id: 13 }, { id: 14 }] })
    }
    checked.push(url.pathname)
    return Response.json(makeFilm(Number(url.pathname.split('/').at(-1))), { headers })
  })
  assert.deepEqual(await adapter.catalog('KR'), { Netflix: 91377, WATCHA: 200 })
  const pool = await candidates(input)
  assert.deepEqual(
    pool.map((movie) => movie.id),
    [13],
  )
  assert.ok(!checked.includes('/3/movie/14'))
  assert.equal(pool[0].verifiedAt, '2026-12-01T00:00:00.000Z')
  assert.equal(pool[0].demo, false)
  assert.deepEqual(pool[0].providers, ['Netflix', 'WATCHA'])
  assert.deepEqual(pool[0].offers?.rent, ['Netflix'])
  assert.equal(pool[0].director, '감독 이름')
  const rule = await select(pool, input)
  process.env.OPENAI_API_KEY = 'test-placeholder'
  assert.deepEqual(await select(pool, input), rule)
  aiMode = 'valid'
  const selected = await select(pool, input)
  assert.equal(selected[0].title, '영화 13')
  assert.equal(selected[0].reason, 'AI가 설명한 이유')
})
