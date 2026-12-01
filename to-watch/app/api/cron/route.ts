import { timingSafeEqual } from 'node:crypto'
import { adapter, candidates, live, select, validInput } from '../../../lib/server'
import { adminClient, push, pushConfig } from '../../../lib/push'
import { dayKey, monthKey, previousMonth, type Movie, type State } from '../../../lib/model'
export const maxDuration = 60
export const dynamic = 'force-dynamic'
const same = (a: string, b: string) =>
  Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const weekday = (date: string) => new Date(date + 'T12:00:00Z').getUTCDay()

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || !same(request.headers.get('authorization') ?? '', 'Bearer ' + secret))
    return new Response(null, { status: 401 })
  const db = adminClient()
  if (!db) return Response.json({ error: 'Supabase not configured' }, { status: 503 })
  const options = new URL(request.url).searchParams
  const offset = Number(options.get('offset'))
  const start = Number.isSafeInteger(offset) && offset >= 0 ? Math.min(offset, 1000000) : 0
  const { data: rows, error } = await db
    .from('user_state')
    .select('user_id,state,revision')
    .or('state->pref->>background.eq.true,state->pref->>pushNotifications.eq.true')
    .order('user_id')
    .range(start, start + 7)
  if (error) return Response.json({ error: 'Unable to load opted-in accounts' }, { status: 502 })
  const today = dayKey(),
    key = monthKey(),
    [year, month, day] = today.split('-').map(Number)
  const finalDays = new Date(Date.UTC(year, month, 0)).getUTCDate() - day
  async function processAccount(row: { user_id: string; state: State; revision: number }) {
    const { user_id, state, revision } = row
    if (!state.started || !state.pref.providers.length) return
    let current = state.plans[key]
    let generated = false
    const original = current
    if (!current && state.pref.background && live()) {
      const history = Object.values(state.plans).flatMap((plan) =>
        plan.movies.flatMap((movie) =>
          plan.watched[movie.id] ? [{ movie, rating: plan.watched[movie.id].rating }] : [],
        ),
      )
      const prior = state.plans[previousMonth(key)]
      const skipPrior =
        prior?.movies
          .filter(
            (movie) => !prior.watched[movie.id] && !state.wish.some((wish) => wish.id === movie.id),
          )
          .map((movie) => movie.id) ?? []
      const excluded = [
        ...history.map((item) => item.movie.id),
        ...skipPrior,
        ...Object.keys(state.feedback)
          .filter((id) => state.feedback[Number(id)] === '이미 본 영화예요.')
          .map(Number),
      ]
      const input = {
        pref: state.pref,
        count: state.pref.goal,
        excluded,
        wish: state.wish.map((movie) => movie.id),
        feedback: state.feedback,
        history: history.slice(-80),
      }
      if (!validInput(input)) throw new Error('Invalid account preferences')
      const pool = await candidates(input)
      const movies = await select(pool, input, request.signal)
      current = {
        key,
        goal: state.pref.goal,
        bonusGoal: state.pref.goal,
        movies,
        watched: {},
        demo: false,
      }
      generated = true
    }
    let changes: Movie[] = []
    if (current && !current.demo && !generated && live() && weekday(today) === 1) {
      const pending = current.movies.filter((movie) => !current.watched[movie.id] && !movie.demo)
      for (let i = 0; i < pending.length; i += 12) {
        const refreshed = await Promise.allSettled(
          pending.slice(i, i + 12).map((movie) => adapter.details(movie.id, state.pref.region)),
        )
        changes.push(
          ...refreshed.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : [])),
        )
      }
      const refresh = new Map(changes.map((movie) => [movie.id, movie]))
      current = {
        ...current,
        movies: current.movies.map((movie) =>
          refresh.has(movie.id) ? { ...movie, ...refresh.get(movie.id) } : movie,
        ),
      }
    }
    if (current && (generated || changes.length)) {
      const updated = { ...state, plans: { ...state.plans, [key]: current } }
      const { data, error } = await db!
        .from('user_state')
        .update({ state: updated, revision: revision + 1 })
        .eq('user_id', user_id)
        .eq('revision', revision)
        .select('revision')
        .maybeSingle()
      if (error || !data) return
    }
    if (!state.pref.pushNotifications || !pushConfig()) return
    const left = current
      ? Math.max(0, current.goal - Object.keys(current.watched).length)
      : state.pref.goal
    const lost = changes.filter(
      (movie) =>
        original?.movies
          .find((old) => old.id === movie.id)
          ?.providers.some((p) => state.pref.providers.includes(p)) &&
        !movie.providers.some((p) => state.pref.providers.includes(p)),
    ).length
    let reminder: { body: string; tag: string } | undefined
    if (generated || day === 1)
      reminder = {
        body: generated
          ? '이번 달 영화 목록이 준비됐어요.'
          : state.plans[previousMonth(key)]
            ? '지난달 결산을 보고 이번 달 계획을 시작하세요.'
            : '이번 달 영화 목록을 만들어 보세요.',
        tag: 'new-' + key,
      }
    else if (lost)
      reminder = { body: lost + '편의 OTT 제공 상태가 변경됐어요.', tag: 'ott-' + today }
    else if (left && finalDays === 0)
      reminder = {
        body: '이번 달 마지막 날이에요. 목표까지 ' + left + '편 남았어요.',
        tag: 'end-' + key,
      }
    else if (left && weekday(today) === 1)
      reminder = {
        body:
          '목표까지 ' +
          left +
          '편 · 이번 주 추천 ' +
          Math.ceil((left * 7) / (finalDays + 1)) +
          '편',
        tag: 'week-' + today,
      }
    if (!reminder) return
    const { data: subscriptions, error: readError } = await db!
      .from('push_subscriptions')
      .select('id,subscription')
      .eq('user_id', user_id)
    if (readError) throw readError
    for (const receiver of subscriptions ?? []) {
      const { error: receiptError } = await db!
        .from('push_receipts')
        .insert({ subscription_id: receiver.id, event: reminder.tag })
      if (receiptError) continue
      try {
        await push(receiver.subscription, reminder.body, reminder.tag)
      } catch (e) {
        if ([404, 410].includes((e as { statusCode: number })?.statusCode))
          await db!.from('push_subscriptions').delete().eq('id', receiver.id)
        else
          await db!
            .from('push_receipts')
            .delete()
            .eq('subscription_id', receiver.id)
            .eq('event', reminder.tag)
      }
    }
  }
  const results = await Promise.allSettled(rows.map(processAccount))
  return Response.json({
    evaluated: rows.length,
    failed: results.filter((result) => result.status === 'rejected').length,
    nextOffset: rows.length === 8 ? start + 8 : null,
  })
}
