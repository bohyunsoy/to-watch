'use client'

import { appFetch } from '../lib/transport'
import { useState } from 'react'
import { Film, Search, Plus, Star, X } from 'lucide-react'
import { ledger, level, ranks, type Movie, type Entry, type Plan, type State } from '../lib/model'
import { Poster } from './visuals'

export function Archive({
  data,
  open,
  remove,
  add,
  online,
}: {
  data: State
  open: (movie: Movie, key?: string) => void
  remove: (id: number) => void
  add: (movie: Movie) => void
  online: boolean
}) {
  const [tab, setTab] = useState('Watched'),
    [filter, setFilter] = useState({ field: '', value: '' }),
    [query, setQuery] = useState(''),
    [results, setResults] = useState<Movie[]>([]),
    [message, setMessage] = useState('')
  const history = Object.values(data.plans)
    .flatMap((plan) =>
      plan.movies.flatMap((movie) =>
        plan.watched[movie.id] ? [{ movie, entry: plan.watched[movie.id], key: plan.key }] : [],
      ),
    )
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date))
  const fields = ['연도', '월', '장르', '제작 국가', '감독', 'OTT', '별점']
  function values(movie: Movie, entry: Entry) {
    return [
      [entry.date.slice(0, 4)],
      [entry.date.slice(0, 7)],
      movie.genres,
      movie.countries,
      [movie.director || ''],
      [entry.provider || ''],
      [entry.rating ? String(entry.rating) : ''],
    ]
  }
  const valuesForFilter = [
    ...new Set(
      history
        .flatMap(({ movie, entry }) => values(movie, entry)[fields.indexOf(filter.field)] ?? [])
        .filter(Boolean),
    ),
  ].sort()
  const visible = history.filter(
    ({ movie, entry }) =>
      !filter.value || values(movie, entry)[fields.indexOf(filter.field)]?.includes(filter.value),
  )
  async function search(event: React.FormEvent) {
    event.preventDefault()
    if (!query.trim()) return
    setMessage('검색 중…')
    try {
      const response = await appFetch(
        '/api/search?' + new URLSearchParams({ q: query, region: data.pref.region }),
      )
      const result = await response.json()
      if (!response.ok) throw Error(result.error)
      setResults(result.movies)
      setMessage(result.movies.length ? '' : '검색 결과가 없어요.')
    } catch (error) {
      setResults([])
      setMessage(error instanceof Error ? error.message : '검색할 수 없어요.')
    }
  }
  return (
    <section className="content-page">
      <div className="eyebrow">
        <Film size={15} /> FILM JOURNAL
      </div>
      <h1>
        My archive<span>.</span>
      </h1>
      <p className="subtitle">All the stories you’ve met.</p>
      <div className="archive-stats">
        {[
          ['FILMS', history.length],
          ['MINUTES', history.reduce((n, h) => n + h.movie.runtime, 0)],
          ['GENRES', new Set(history.flatMap((h) => h.movie.genres)).size],
          ['COUNTRIES', new Set(history.flatMap((h) => h.movie.countries)).size],
        ].map(([label, value]) => (
          <div key={label}>
            <strong>{value}</strong>
            <small>{label}</small>
          </div>
        ))}
      </div>
      <div className="segmented">
        {['Watched', 'Wishlist'].map((value) => (
          <button key={value} aria-pressed={tab === value} onClick={() => setTab(value)}>
            {value}
          </button>
        ))}
      </div>
      {tab === 'Watched' ? (
        <>
          <div className="archive-filters">
            <select
              aria-label="기록 필터"
              value={filter.field}
              onChange={(e) => setFilter({ field: e.target.value, value: '' })}
            >
              <option value="">모든 기록</option>
              {fields.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
            {filter.field && (
              <select
                aria-label="필터 값"
                value={filter.value}
                onChange={(e) => setFilter({ ...filter, value: e.target.value })}
              >
                <option value="">전체</option>
                {valuesForFilter.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            )}
          </div>
          {visible.length ? (
            <div className="poster-grid">
              {visible.map(({ movie, entry, key }) => (
                <button
                  className="poster-tile"
                  key={key + movie.id}
                  onClick={() => open(movie, key)}
                >
                  <Poster movie={movie} />
                  <strong>{movie.title}</strong>
                  <small>
                    {entry.rating ? (
                      <>
                        <Star size={12} fill="currentColor" /> {entry.rating}
                      </>
                    ) : (
                      entry.date
                    )}
                  </small>
                </button>
              ))}
            </div>
          ) : (
            <div className="empty">
              <Film size={26} />
              <strong>감상 기록이 비어 있어요.</strong>
              <span>Watchlist에서 영화를 체크하면 여기에 저장돼요.</span>
            </div>
          )}
        </>
      ) : (
        <>
          <form className="search-form" onSubmit={search}>
            <input
              aria-label="영화 제목"
              placeholder="영화 제목 검색"
              value={query}
              maxLength={100}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className="icon-button" aria-label="검색" disabled={!online}>
              <Search size={19} />
            </button>
          </form>
          {message && (
            <p className="muted" role="status">
              {message}
            </p>
          )}
          {results.map((movie) => (
            <div className="search-row" key={movie.id}>
              <button className="row-main" onClick={() => open(movie)}>
                <Poster movie={movie} />
                <span>
                  <strong>{movie.title}</strong>
                  <small>{movie.year || '연도 정보 없음'}</small>
                </span>
              </button>
              <button
                className="icon-button"
                aria-label={movie.title + ' 위시리스트에 추가'}
                disabled={data.wish.some((m) => m.id === movie.id)}
                onClick={() => add(movie)}
              >
                <Plus size={20} />
              </button>
            </div>
          ))}
          {data.wish.length ? (
            <div className="poster-grid wishlist-grid">
              {data.wish.map((movie) => (
                <div key={movie.id} className="wish-tile">
                  <button className="poster-tile" onClick={() => open(movie)}>
                    <Poster movie={movie} />
                    <strong>{movie.title}</strong>
                  </button>
                  <button
                    className="remove-wish icon-button"
                    aria-label={movie.title + ' 위시리스트에서 삭제'}
                    onClick={() => remove(movie.id)}
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty">
              <Film size={26} />
              <strong>위시리스트가 비어 있어요.</strong>
              <span>다음에 보고 싶은 영화를 저장하세요.</span>
            </div>
          )}
        </>
      )}
    </section>
  )
}

export function Report({
  plan,
  plans,
  wish,
  toggleWish,
}: {
  plan: Plan
  plans: State['plans']
  wish: Movie[]
  toggleWish: (movie: Movie) => void
}) {
  const watched = plan.movies.filter((movie) => plan.watched[movie.id])
  const unfinished = plan.movies.filter((movie) => !plan.watched[movie.id])
  const history = Object.values(plans)
    .filter((p) => p.key < plan.key)
    .flatMap((p) => p.movies.filter((m) => p.watched[m.id]))
  const fresh = (field: 'genres' | 'countries') =>
    [...new Set(watched.flatMap((m) => m[field]))].filter(
      (x) => !history.some((m) => m[field].includes(x)),
    )
  const top = (items: string[]) =>
    [...new Set(items)].sort(
      (a, b) => items.filter((i) => i === b).length - items.filter((i) => i === a).length,
    )[0] || '—'
  const highest = watched
    .filter((m) => plan.watched[m.id].rating)
    .sort((a, b) => (plan.watched[b.id].rating || 0) - (plan.watched[a.id].rating || 0))[0]
  const preceding = Object.fromEntries(Object.entries(plans).filter(([key]) => key < plan.key))
  const start = ledger(preceding).xp,
    end = ledger({ ...preceding, [plan.key]: plan }).xp
  const promotions = ranks.slice(level(start) + 1, level(end) + 1)
  return (
    <>
      <div className="eyebrow">{plan.key} · MONTHLY RECAP</div>
      <h2>Your month in films.</h2>
      <p>
        {watched.length >= plan.goal
          ? '이번 달의 감상 목표를 달성했어요!'
          : watched.length
            ? '이번 달에 만난 이야기들을 돌아보세요.'
            : '이번 달에 체크한 영화가 아직 없어요.'}
      </p>
      <dl className="summary">
        {[
          ['목표 / 감상', plan.goal + '편 / ' + watched.length + '편'],
          ['달성률', Math.round((watched.length / plan.goal) * 100) + '%'],
          ['총 감상 시간', watched.reduce((n, m) => n + m.runtime, 0) + '분'],
          ['가장 많이 본 장르', top(watched.flatMap((m) => m.genres))],
          ['가장 많이 이용한 OTT', top(watched.flatMap((m) => plan.watched[m.id].provider || []))],
          ['최고 별점', highest ? highest.title + ' · ' + plan.watched[highest.id].rating : '—'],
          ['새로운 장르', fresh('genres').join(', ') || '—'],
          ['새로운 제작 국가', fresh('countries').join(', ') || '—'],
          ['획득 경험치', end - start + ' XP'],
          ['승진', promotions.join(' → ') || '—'],
        ].map(([title, value]) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="poster-grid">
        {watched.map((movie) => (
          <Poster key={movie.id} movie={movie} />
        ))}
      </div>
      {unfinished.length > 0 && (
        <details className="recap-unfinished">
          <summary>아직 보지 않은 영화 {unfinished.length}편</summary>
          {unfinished.map((movie) => (
            <div className="recap-wish" key={movie.id}>
              <span>{movie.title}</span>
              <button className="button secondary" onClick={() => toggleWish(movie)}>
                {wish.some((w) => w.id === movie.id) ? 'Remove' : 'Save to wishlist'}
              </button>
            </div>
          ))}
        </details>
      )}
    </>
  )
}
