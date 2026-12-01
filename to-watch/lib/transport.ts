import { demoMovies } from './demo'
import { recommend, type Pref } from './model'

export async function appFetch(path: string, init?: RequestInit): Promise<Response> {
  if (process.env.TO_WATCH_HOSTED_DEMO !== 'true') return fetch(path, init)

  const url = new URL(path, location.origin)
  if (url.pathname === '/api/providers') return Response.json({ demo: true, catalog: null })
  if (url.pathname === '/api/push') return Response.json({ key: null })
  if (url.pathname === '/api/search') {
    const query = url.searchParams.get('q')?.trim().toLowerCase()
    const movies = query
      ? demoMovies.filter(movie => movie.title.toLowerCase().includes(query)).slice(0, 18)
      : []
    return Response.json({ movies })
  }
  if (url.pathname === '/api/recommend' && typeof init?.body === 'string') {
    const { pref, count, excluded, wish, feedback, history } = JSON.parse(init.body) as {
      pref: Pref
      count: number
      excluded: number[]
      wish: number[]
      feedback?: Parameters<typeof recommend>[5]
      history?: Parameters<typeof recommend>[6]
    }
    const movies = recommend(demoMovies, pref, count, excluded, wish, feedback, history)
    const lines = [0, 1, 2].map(stage => JSON.stringify({ stage }))
    return new Response([...lines, JSON.stringify({ movies, demo: true }), ''].join('\n'), {
      headers: { 'Content-Type': 'application/x-ndjson' },
    })
  }

  return Response.json({ error: '데모 모드에서 지원하지 않는 기능이에요.' }, { status: 404 })
}
