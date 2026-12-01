export const providers = [
  'Netflix',
  'WATCHA',
  'TVING',
  'Wavve',
  'Disney+',
  'Coupang Play',
  'Apple TV+',
  'Amazon Prime Video',
  'MUBI',
]
export const genres = [
  'Drama',
  'Romance',
  'Comedy',
  'Thriller',
  'Mystery',
  'Action',
  'Adventure',
  'Science Fiction',
  'Fantasy',
  'Horror',
  'Crime',
  'Animation',
  'Documentary',
  'History',
  'Music',
  'War',
  'Family',
]
export const tags = [
  '독립영화',
  '예술영화',
  '고전영화',
  '프랑스 영화',
  '유럽 영화',
  '한국 영화',
  '일본 영화',
  '할리우드 영화',
  '영화제 수상작',
  '여성 감독 작품',
  '영상미가 뛰어난 영화',
  '서사 중심 영화',
  '잔잔한 영화',
  '여운이 남는 영화',
]
export const styles = ['Stay in my taste', 'A little exploration', 'Explore more']
export const ranks = [
  'Cinema Baby',
  'Cinema Kid',
  'Cinema Student',
  'Cinema Undergraduate',
  'Cinema Adult',
  'Cinephile',
  'Film Critic',
  'Film Director',
  'Master',
]
export const limits = [0, 50, 150, 300, 500, 800, 1200, 1800, 3000]
export type Pref = {
  goal: number
  providers: string[]
  genres: string[]
  tags: string[]
  style: number
  region: string
  notifications: boolean
  pushNotifications?: boolean
  background?: boolean
}
export type Movie = {
  id: number
  title: string
  original?: string
  year: number
  runtime: number
  genres: string[]
  countries: string[]
  director?: string
  cast?: string[]
  poster?: string
  backdrop?: string
  overview?: string
  vote?: number
  votes?: number
  popularity?: number
  keywords?: string[]
  providers: string[]
  offers?: Record<string, string[]>
  verifiedAt?: string
  url?: string
  reason?: string
  type?: string
  demo: boolean
}
export type Entry = {
  date: string
  rating?: number
  review?: string
  provider?: string
  tags?: string
  rewatch?: boolean
}
export type Plan = {
  key: string
  goal: number
  bonusGoal: number
  movies: Movie[]
  watched: Record<number, Entry>
  demo: boolean
}
export type State = {
  pref: Pref
  plans: Record<string, Plan>
  wish: Movie[]
  feedback: Record<number, string>
  pastWatches?: Record<number, { movie: Movie; entry: Entry }>
  started: boolean
  sample?: boolean
}
export function watchHistory(data: State): { movie: Movie; entry: Entry; key?: string }[] {
  const planned = Object.values(data.plans).flatMap((plan) =>
    plan.movies.flatMap((movie) =>
      plan.watched[movie.id] ? [{ movie, entry: plan.watched[movie.id], key: plan.key }] : [],
    ),
  )
  const plannedIds = new Set(planned.map(({ movie }) => movie.id))
  return [
    ...planned,
    ...Object.values(data.pastWatches ?? {}).filter(({ movie }) => !plannedIds.has(movie.id)),
  ]
}
export const defaults: Pref = {
  goal: 8,
  providers: ['Netflix', 'WATCHA', 'MUBI'],
  genres: ['Drama', 'Romance'],
  tags: [],
  style: 1,
  region: 'KR',
  notifications: false,
}
export function monthKey(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
  }).format(date)
}
export function dayKey(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}
export function previousMonth(key: string) {
  const [y, m] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7)
}
export function level(xp: number) {
  return limits.reduce((level, next, i) => (xp >= next ? i : level), 0)
}
export function ledger(plans: Record<string, Plan>, current = monthKey()) {
  const events: Record<string, { xp: number; month: string }> = {}
  const add = (id: string, xp: number, month: string) => {
    events[id] ??= { xp, month }
  }
  let streak = 0,
    achieved = 0,
    previous = ''
  const ordered = Object.values(plans).sort((a, b) => a.key.localeCompare(b.key))
  for (const plan of ordered) {
    const watched = plan.movies
      .filter((movie) => plan.watched[movie.id])
      .sort((a, b) => plan.watched[a.id].date.localeCompare(plan.watched[b.id].date) || a.id - b.id)
    for (const movie of watched) {
      const entry = plan.watched[movie.id]
      add('watch:' + movie.id, 10, plan.key)
      if (entry.rating && entry.review?.trim()) add('review:' + movie.id, 5, plan.key)
      for (const genre of movie.genres) add('genre:' + genre, 5, plan.key)
      for (const country of movie.countries) add('country:' + country, 5, plan.key)
    }
    if (watched.length >= Math.ceil(plan.bonusGoal / 2)) add('half:' + plan.key, 10, plan.key)
    if (watched.length >= plan.bonusGoal) add('full:' + plan.key, 30, plan.key)
    if (watched.length >= plan.goal) {
      achieved++
      streak = previous === previousMonth(plan.key) ? streak + 1 : 1
      if (
        streak % 3 === 0 &&
        [plan.key, previousMonth(plan.key), previousMonth(previousMonth(plan.key))].every(
          (key) => events['full:' + key],
        )
      )
        add('streak:' + plan.key, 50, plan.key)
      previous = plan.key
    } else if (plan.key !== current) streak = 0
  }
  if (previous !== current && previous !== previousMonth(current)) streak = 0
  return {
    events,
    xp: Object.values(events).reduce((sum, event) => sum + event.xp, 0),
    streak,
    achieved,
  }
}
export function quota(count: number, style: number) {
  const ratios = [
    [0.9, 0.1, 0],
    [0.6, 0.25, 0.15],
    [0.4, 0.3, 0.3],
  ][style] ?? [0.6, 0.25, 0.15]
  const exact = ratios.map((x) => x * count),
    result = exact.map(Math.floor)
  const order = [0, 1, 2].sort((a, b) => exact[b] - result[b] - (exact[a] - result[a]))
  const remaining = count - result.reduce((a, b) => a + b, 0)
  for (let i = 0; i < remaining; i++) result[order[i]]++
  return result
}
export const types = ['preferred', 'adjacent', 'discovery']
const tasteKeywords: Record<string, RegExp> = {
  독립영화: /independent|low budget/i,
  예술영화: /arthouse|art film|experimental/i,
  '영화제 수상작': /film festival|palme d'or|golden lion|academy award/i,
  '영상미가 뛰어난 영화': /cinematography|visual poetry|surrealism|landscape/i,
  '서사 중심 영화': /character study|coming of age|family relationships|nonlinear timeline/i,
  '잔잔한 영화': /slice of life|quiet|melancholy|everyday life/i,
  '여운이 남는 영화': /nostalgia|loss|melancholy|memory|contemplative/i,
}
export function recommend(
  pool: Movie[],
  pref: Pref,
  count: number,
  excluded: number[],
  wish: number[],
  feedback: Record<number, string> = {},
  history: { movie: Movie; rating?: number }[] = [],
) {
  const omit = new Set(excluded)
  const candidates = [
    ...new Map(
      pool
        .filter(
          (movie) =>
            !omit.has(movie.id) &&
            movie.providers.some((provider) => pref.providers.includes(provider)),
        )
        .map((movie) => [movie.id, movie]),
    ).values(),
  ]
  const total = Math.min(count, candidates.length),
    limits = quota(total, pref.style),
    result: Movie[] = []
  const overlap = (movie: Movie) => movie.genres.filter((g) => pref.genres.includes(g)).length
  const score = (movie: Movie, kind: number) => {
    const matches = overlap(movie)
    const tagScore = pref.tags.filter(
      (tag) =>
        movie.keywords?.some((keyword) => keyword === tag || tasteKeywords[tag]?.test(keyword)) ||
        (tag === '고전영화' && movie.year < 1985) ||
        (tag === '한국 영화' && movie.countries.includes('KR')) ||
        (tag === '일본 영화' && movie.countries.includes('JP')) ||
        (tag === '프랑스 영화' && movie.countries.includes('FR')) ||
        (tag === '할리우드 영화' && movie.countries.includes('US')) ||
        (tag === '유럽 영화' &&
          movie.countries.some((country) =>
            ['FR', 'DE', 'GB', 'IT', 'ES', 'SE', 'DK'].includes(country),
          )),
    ).length
    const rated = history.filter(
      (item) => item.rating && item.movie.genres.some((genre) => movie.genres.includes(genre)),
    )
    const ratingAffinity = rated.length
      ? rated.reduce((sum, item) => sum + (item.rating! - 3), 0) / rated.length
      : 0
    const repeats = result.reduce(
      (sum, prior) =>
        sum +
        Number(!!movie.director && prior.director === movie.director) * 3 +
        Number(prior.countries.some((country) => movie.countries.includes(country))) * 0.45 +
        Number(prior.genres[0] === movie.genres[0]) * 0.55,
      0,
    )
    const longPenalty = Object.values(feedback).includes('러닝타임이 너무 길어요.')
      ? Math.max(0, movie.runtime - 100) / 35
      : 0
    const taste =
      kind === 0
        ? matches * 4
        : kind === 1
          ? matches === 1
            ? 5
            : matches > 1
              ? 2
              : 0
          : matches === 0
            ? 5
            : 0
    return (
      taste +
      tagScore * 2 +
      ratingAffinity +
      (movie.vote ?? 7) / 2 +
      Math.log1p(movie.votes ?? 0) / 9 +
      Math.log1p(movie.popularity ?? 0) / 10 +
      Number(wish.includes(movie.id)) * 9 -
      repeats -
      longPenalty -
      Number(!!feedback[movie.id]) * 8
    )
  }
  limits.forEach((amount, kind) => {
    for (let i = 0; i < amount; i++) {
      candidates.sort((a, b) => score(b, kind) - score(a, kind) || a.id - b.id)
      const movie = candidates.shift()
      if (movie)
        result.push({
          ...movie,
          type: types[kind],
          reason:
            kind === 0 && overlap(movie)
              ? '선호하신 ' +
                movie.genres.filter((g) => pref.genres.includes(g)).join(', ') +
                ' 장르의 작품이에요.'
              : kind === 1
                ? '익숙한 장르와 새로운 이야기 사이에서 골랐어요.'
                : '평소 취향 밖의 작품도 한 편 만나보세요.',
        })
    }
  })
  return result
}
