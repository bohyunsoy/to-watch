'use client'

import { appFetch } from '../lib/transport'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowDownUp,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock3,
  Film,
  Info,
  ListChecks,
  MoreHorizontal,
  Plus,
  Settings2,
  SlidersHorizontal,
  Target,
  TrendingUp,
  WifiOff,
  X,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  dayKey,
  ledger,
  level,
  limits,
  monthKey,
  previousMonth,
  ranks,
  watchHistory,
  type Entry,
  type Movie,
  type Plan,
  type State,
} from '../lib/model'
import { Character, Poster } from './visuals'
import { PreferenceFields, stepHelp, stepTitles } from './preferences'
import { Archive, Report } from './archive'
import { loadRemote, readState, saveState, supabase, syncRemote } from '../lib/persistence'

const tabs = [
  ['Watchlist', ListChecks],
  ['Journey', TrendingUp],
  ['Archive', Film],
  ['Settings', SlidersHorizontal],
] as const
type Tab = (typeof tabs)[number][0]
type Sheet =
  | { kind: 'detail' | 'menu' | 'replace'; movie: Movie; key?: string }
  | { kind: 'promotion'; from: number; to: number }
  | { kind: 'report'; key: string }
  | { kind: 'goal' }
  | { kind: 'live' }
  | { kind: 'delete'; cloud: boolean }
const alreadySeenReason = '이미 본 영화예요.'
const reasons = [
  alreadySeenReason,
  '취향에 맞지 않아요.',
  '지금 보고 싶지 않아요.',
  '러닝타임이 너무 길어요.',
  '해당 OTT에서 찾을 수 없어요.',
  '기타',
]
const stages = [
  'Finding films on your platforms...',
  'Understanding your taste...',
  'Curating your monthly watchlist...',
]
const krRanks = [
  '영화 아기',
  '영화 어린이',
  '영화 학생',
  '영화 대학생',
  '영화 직장인',
  '시네필',
  '영화 평론가',
  '영화 감독',
  '영화 거장',
]
const fmt = (n: number) => n.toLocaleString('en-US')
const active = (count: number, total: number) => Math.min(100, (count / Math.max(1, total)) * 100)
const num = (n: number) => String(n).padStart(2, '0')

function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value)}
    >
      <span style={{ width: value + '%' }} />
    </div>
  )
}
function Modal({ children, close }: { children: ReactNode; close: () => void }) {
  const panel = useRef<HTMLDialogElement>(null)
  const reduced = useReducedMotion()
  useEffect(() => {
    const dialog = panel.current
    const last = document.activeElement as HTMLElement | null
    dialog?.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      dialog?.close()
      last?.focus()
    }
  }, [])
  return (
    <motion.dialog
      ref={panel}
      className="sheet"
      aria-label="영화 및 감상 정보"
      initial={reduced ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? undefined : { opacity: 0, y: 18 }}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="sheet-inner">
        <div className="sheet-handle" />
        <button className="icon-button sheet-close" aria-label="닫기" onClick={close}>
          <X size={21} />
        </button>
        {children}
      </div>
    </motion.dialog>
  )
}
function savePastWatch(data: State, movie: Movie): State {
  if (watchHistory(data).some((record) => record.movie.id === movie.id)) return data
  return {
    ...data,
    pastWatches: { ...data.pastWatches, [movie.id]: { movie, entry: { date: '' } } },
  }
}
function ReviewForm({
  entry,
  movie,
  save,
  dateOptional = false,
}: {
  dateOptional?: boolean
  entry: Entry
  movie: Movie
  save: (entry: Entry) => void
}) {
  const [draft, setDraft] = useState(entry)
  const options = [...new Set([...(entry.provider ? [entry.provider] : []), ...movie.providers])]
  return (
    <form
      className="review-form"
      onSubmit={(e) => {
        e.preventDefault()
        save(draft)
      }}
    >
      <h3>Watch notes</h3>
      <div className="review-fields">
        <label className="form-field">
          별점{' '}
          <select
            value={draft.rating ?? ''}
            onChange={(e) => setDraft({ ...draft, rating: Number(e.target.value) || undefined })}
          >
            <option value="">별점 없음</option>
            {Array.from({ length: 10 }, (_, i) => (
              <option key={i}>{(i + 1) / 2}</option>
            ))}
          </select>
        </label>
        <label className="form-field">
          감상 날짜{' '}
          <input
            type="date"
            required={!dateOptional}
            value={draft.date}
            max={dayKey()}
            onChange={(e) => setDraft({ ...draft, date: e.target.value })}
          />
        </label>
      </div>
      <label className="form-field">
        감상한 OTT{' '}
        <select
          value={draft.provider ?? ''}
          onChange={(e) => setDraft({ ...draft, provider: e.target.value || undefined })}
        >
          <option value="">선택 안 함</option>
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </label>
      <label className="form-field">
        한 줄 감상평{' '}
        <textarea
          maxLength={280}
          value={draft.review ?? ''}
          onChange={(e) => setDraft({ ...draft, review: e.target.value })}
        />
      </label>
      <label className="form-field">
        나만의 태그{' '}
        <input
          maxLength={100}
          value={draft.tags ?? ''}
          onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
        />
      </label>
      <label className="toggle-line">
        <input
          type="checkbox"
          checked={Boolean(draft.rewatch)}
          onChange={(e) => setDraft({ ...draft, rewatch: e.target.checked })}
        />{' '}
        다시 보고 싶어요
      </label>
      <button className="button secondary">Save notes</button>
    </form>
  )
}
export default function WatchApp({ seed }: { seed: State }) {
  const [data, setData] = useState(seed),
    [ready, setReady] = useState(false),
    [key, setKey] = useState(Object.keys(seed.plans)[0]),
    [online, setOnline] = useState(true),
    [tab, setTab] = useState<Tab>('Watchlist')
  const [onboard, setOnboard] = useState<number | null>(null),
    [pref, setPref] = useState(seed.pref),
    [catalog, setCatalog] = useState<Record<string, number> | null>(null)
  const [serverDemo, setServerDemo] = useState<boolean | null>(null),
    [sheet, setSheet] = useState<Sheet | null>(null),
    [reason, setReason] = useState(''),
    [alternates, setAlternates] = useState<Movie[]>([])
  const [filter, setFilter] = useState('All'),
    [sort, setSort] = useState('recommended'),
    [showSort, setShowSort] = useState(false),
    [notice, setNotice] = useState(''),
    [error, setError] = useState(''),
    [stage, setStage] = useState<number | null>(null)
  const [email, setEmail] = useState(''),
    [user, setUser] = useState(''),
    [revision, setRevision] = useState<number | null>(null),
    [conflict, setConflict] = useState<{ state: State; revision: number } | null>(null),
    [syncing, setSyncing] = useState(false)
  const [pushKey, setPushKey] = useState<string | null>(null),
    [pushBusy, setPushBusy] = useState(false)
  const [unavailable, setUnavailable] = useState<number[]>([])
  const busy = useRef(false)
  const [replacingMovieId, setReplacingMovieId] = useState<number | null>(null)
  const reduced = useReducedMotion()
  const plan = data.plans[key],
    oldKey = previousMonth(key),
    previous = data.plans[oldKey]
  const count = plan ? Object.keys(plan.watched).length : 0,
    target = plan?.goal ?? data.pref.goal,
    left = Math.max(0, target - count),
    percentage = Math.round(active(count, target) * 10) / 10
  const today = dayKey(),
    [year, month, date] = today.split('-').map(Number)
  const days = Math.max(1, new Date(Date.UTC(year, month, 0)).getUTCDate() - date + 1)
  const label = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(
    new Date(key + '-01T00:00:00Z'),
  )
  const { xp, achieved, streak } = ledger(data.plans),
    rank = level(xp),
    next = limits[rank + 1],
    remaining = next === undefined ? 0 : next - xp
  const xpPercent = next === undefined ? 100 : active(xp - limits[rank], next - limits[rank])
  const history = watchHistory(data).map(({ movie, entry }) => ({ movie, rating: entry.rating }))
  const minutes =
    plan?.movies.reduce((sum, movie) => sum + (plan.watched[movie.id] ? 0 : movie.runtime), 0) ?? 0
  const demo = plan?.demo ?? serverDemo !== false
  const displayed = (plan?.movies ?? [])
    .filter(
      (movie) => filter === 'All' || (filter === 'Watched') === Boolean(plan?.watched[movie.id]),
    )
    .slice()
  if (sort !== 'recommended')
    displayed.sort((a, b) =>
      sort === 'runtime'
        ? (a.runtime || Infinity) - (b.runtime || Infinity)
        : sort === 'title'
          ? a.title.localeCompare(b.title)
          : sort === 'provider'
            ? (a.providers[0] || '').localeCompare(b.providers[0] || '')
            : Number(!!plan?.watched[a.id]) - Number(!!plan?.watched[b.id]),
    )

  useEffect(() => {
    const local = readState()
    if (local) {
      setData(local)
      setPref(local.pref)
    }
    setKey(monthKey())
    setOnline(navigator.onLine)
    setReady(true)
    const update = () => {
      setOnline(navigator.onLine)
      setKey(monthKey())
    }
    const cross = (event: StorageEvent) => {
      if (event.key === 'to-watch-v1') {
        const other = readState()
        if (other) {
          setData(other)
          setPref(other.pref)
        }
      }
    }
    addEventListener('online', update)
    addEventListener('offline', update)
    addEventListener('focus', update)
    addEventListener('storage', cross)
    const timer = setInterval(update, 60000)
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production')
      void navigator.serviceWorker.register('/sw.js').catch(() => {})
    const auth = supabase?.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user.id ?? '')
    })
    return () => {
      removeEventListener('online', update)
      removeEventListener('offline', update)
      removeEventListener('focus', update)
      removeEventListener('storage', cross)
      clearInterval(timer)
      auth?.data.subscription.unsubscribe()
    }
  }, [])
  useEffect(() => {
    if (!ready) return
    try {
      saveState(data)
    } catch {
      setNotice('브라우저 저장 공간에 기록을 저장하지 못했어요.')
    }
  }, [data, ready])
  useEffect(() => {
    if (!online) return
    const controller = new AbortController()
    appFetch('/api/providers?region=' + encodeURIComponent(pref.region), {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((result) => {
        if (result) {
          setServerDemo(result.demo)
          setCatalog(result.catalog)
        }
      })
      .catch(() => {})
    return () => controller.abort()
  }, [pref.region, online])
  useEffect(() => {
    if (!notice) return
    const timeout = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timeout)
  }, [notice])
  useEffect(() => {
    let active = true
    setRevision(null)
    setConflict(null)
    if (user && online)
      loadRemote(user)
        .then((remote) => {
          if (active && remote) setConflict(remote)
        })
        .catch(() => {
          if (active) setNotice('서버 기록을 가져오지 못했어요.')
        })
    return () => {
      active = false
    }
  }, [user, online])

  useEffect(() => {
    if (tab !== 'Settings' || !user || !online) return
    const controller = new AbortController()
    appFetch('/api/push', { signal: controller.signal })
      .then((response) => response.json())
      .then((value) => setPushKey(value.key ?? null))
      .catch(() => {})
    return () => controller.abort()
  }, [tab, user, online])

  async function togglePush() {
    if (!pushKey || !supabase || pushBusy) return
    setPushBusy(true)
    try {
      if (
        !('serviceWorker' in navigator) ||
        !('PushManager' in window) ||
        !('Notification' in window)
      ) {
        throw Error(
          '이 브라우저에서는 앱 내부 알림을 사용할 수 있어요. iPhone에서는 홈 화면에 앱을 추가한 뒤 열어주세요.',
        )
      }
      let subscriptionAllowed = true
      if (!pref.pushNotifications && Notification.permission !== 'granted')
        subscriptionAllowed = (await Notification.requestPermission()) === 'granted'
      if (!subscriptionAllowed)
        throw Error('알림 권한이 필요해요. 앱 내부 알림을 사용할 수 있어요.')
      const registration = await navigator.serviceWorker.getRegistration()
      if (!registration?.active) throw Error('PWA가 준비된 뒤 다시 시도해주세요.')
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session) throw Error('로그인이 필요해요.')
      let subscription = await registration.pushManager.getSubscription()
      if (!pref.pushNotifications && !subscription) {
        const bytes = Uint8Array.from(atob(pushKey.replace(/-/g, '+').replace(/_/g, '/')), (char) =>
          char.charCodeAt(0),
        )
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: bytes,
        })
      }
      if (subscription) {
        const response = await appFetch('/api/push', {
          method: pref.pushNotifications ? 'DELETE' : 'POST',
          headers: {
            Authorization: 'Bearer ' + session.access_token,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(subscription),
        })
        if (!response.ok) throw Error('알림 구독 설정을 저장하지 못했어요.')
        if (pref.pushNotifications) await subscription.unsubscribe()
      }
      const pushNotifications = !pref.pushNotifications
      setPref((current) => ({ ...current, pushNotifications }))
      setData((current) => ({ ...current, pref: { ...current.pref, pushNotifications } }))
      setNotice(
        (pushNotifications ? '이 기기의 푸시를 켰어요.' : '이 기기의 푸시를 껐어요.') +
          ' 서버에 설정을 반영하려면 동기화하세요.',
      )
    } catch (error) {
      setNotice(error instanceof Error ? error.message : '알림 설정을 변경하지 못했어요.')
    } finally {
      setPushBusy(false)
    }
  }
  function changeTab(value: Tab) {
    setTab(value)
    setSheet(null)
    setError('')
    setOnboard(null)
    if (value === 'Settings') setPref(data.pref)
    window.scrollTo(0, 0)
  }
  function start() {
    setPref({ ...data.pref, providers: [], genres: [], tags: [] })
    setOnboard(0)
    setError('')
    window.scrollTo(0, 0)
  }
  function setWatched(movie: Movie, planKey: string) {
    const base = data.plans[planKey]
    if (!base || planKey !== key || busy.current) return
    const watched = { ...base.watched },
      undo = !!watched[movie.id]
    if (undo) delete watched[movie.id]
    else
      watched[movie.id] = {
        date: dayKey(),
        provider: movie.providers.find((p) => data.pref.providers.includes(p)),
      }
    const plans = { ...data.plans, [planKey]: { ...base, watched } }
    const newXP = ledger(plans).xp,
      newRank = level(newXP)
    setData({ ...data, plans })
    setNotice(undo ? '감상 완료를 취소했어요.' : '감상 완료 · +' + (newXP - xp) + ' XP')
    if (newRank > rank) setSheet({ kind: 'promotion', from: rank, to: newRank })
  }
  function updateReview(movie: Movie, planKey: string | undefined, entry: Entry) {
    if (!planKey) {
      setData((current) => {
        const saved = current.pastWatches?.[movie.id]
        if (!saved) return current
        return {
          ...current,
          pastWatches: { ...current.pastWatches, [movie.id]: { ...saved, entry } },
        }
      })
      setNotice('감상 기록을 저장했어요.')
      return
    }
    const base = data.plans[planKey]
    if (!base?.watched[movie.id]) return
    const plans = {
      ...data.plans,
      [planKey]: { ...base, watched: { ...base.watched, [movie.id]: entry } },
    }
    setData({ ...data, plans })
    setNotice('감상 기록을 저장했어요.')
    const nextRank = level(ledger(plans).xp)
    if (nextRank > rank) setSheet({ kind: 'promotion', from: rank, to: nextRank })
  }
  function toggleWish(movie: Movie) {
    const exists = data.wish.some((item) => item.id === movie.id)
    setData({
      ...data,
      wish: exists ? data.wish.filter((item) => item.id !== movie.id) : [...data.wish, movie],
    })
    setNotice(exists ? '위시리스트에서 삭제했어요.' : '위시리스트에 추가했어요.')
  }
  async function request(
    count: number,
    excluded: number[],
    forPref = data.pref,
    feedback = data.feedback,
  ) {
    if (!online) throw new Error('오프라인 상태예요. 연결 후 다시 시도해주세요.')
    const response = await appFetch('/api/recommend', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(65000),
      body: JSON.stringify({
        pref: forPref,
        count,
        excluded: [
          ...new Set([
            ...excluded,
            ...Object.keys(feedback)
              .filter((id) => feedback[Number(id)] === alreadySeenReason)
              .map(Number),
          ]),
        ],
        wish: data.wish.map((m) => m.id),
        feedback,
        history: history.slice(-80),
      }),
    })
    if (!response.ok || !response.body) throw new Error('감상 목표와 OTT를 확인해주세요.')
    const reader = response.body.getReader(),
      decoder = new TextDecoder()
    let buffer = ''
    let result: { movies: Movie[]; demo: boolean } | undefined
    for (;;) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        if (!line) continue
        const parsed = JSON.parse(line)
        if (parsed.error) throw new Error(parsed.error)
        if (typeof parsed.stage === 'number') setStage(parsed.stage)
        if (parsed.movies) result = parsed
      }
      if (done) break
    }
    if (!result) throw new Error('추천 결과를 받지 못했어요. 다시 시도해주세요.')
    return result
  }
  function validate() {
    if (!Number.isInteger(pref.goal) || pref.goal < 1 || pref.goal > 50)
      return '목표는 1~50편 사이로 설정해주세요.'
    if (!pref.providers.length) return '구독 중인 OTT를 한 개 이상 선택해주세요.'
    if (!/^[A-Z]{2}$/.test(pref.region)) return '지역 코드 두 글자를 입력해주세요.'
    return ''
  }
  async function generate() {
    const issue = validate()
    if (issue) {
      setError(issue)
      return
    }
    if (busy.current) return
    busy.current = true
    setError('')
    setStage(0)
    try {
      const key = monthKey(),
        latest = readState() ?? data
      if (latest.started && latest.plans[key]) {
        setData(latest)
        setOnboard(null)
        return
      }
      const previous = latest.plans[previousMonth(key)]
      const skipPrior =
        previous?.movies
          .filter(
            (movie) =>
              !previous.watched[movie.id] && !latest.wish.some((wish) => wish.id === movie.id),
          )
          .map((movie) => movie.id) ?? []
      const excluded = latest.sample
        ? Object.keys(latest.pastWatches ?? {}).map(Number)
        : [...watchHistory(latest).map(({ movie }) => movie.id), ...skipPrior]
      const result = await request(pref.goal, excluded, pref, latest.feedback)
      const persistPlan = () => {
        const stored = readState() ?? latest
        if (stored.started && stored.plans[key]) return stored
        const created: Plan = {
          key,
          goal: pref.goal,
          bonusGoal: pref.goal,
          movies: result.movies,
          watched: {},
          demo: result.demo,
        }
        const updated = {
          ...stored,
          pref,
          plans: { ...(stored.sample ? {} : stored.plans), [key]: created },
          started: true,
          sample: false,
        }
        try {
          saveState(updated)
        } catch {
          /* The state effect reports storage errors. */
        }
        return updated
      }
      const updated = navigator.locks
        ? await navigator.locks.request('to-watch-plan:' + key, persistPlan)
        : persistPlan()
      setData(updated)
      setPref(updated.pref)
      setKey(key)
      setOnboard(null)
      setTab('Watchlist')
      setUnavailable([])
      if (updated.plans[key].movies.length < updated.plans[key].goal)
        setNotice('확인 가능한 영화 ' + updated.plans[key].movies.length + '편을 담았어요.')
    } catch (e) {
      setError(e instanceof Error ? e.message : '목록을 생성하지 못했어요.')
    } finally {
      busy.current = false
      setStage(null)
    }
  }
  async function replacement(movie: Movie, planKey: string, immediate = false) {
    const replacementReason = immediate ? alreadySeenReason : reason
    if (busy.current || !replacementReason) return
    const base = data.plans[planKey]
    if (!base || planKey !== key || base.watched[movie.id]) return
    busy.current = true
    if (immediate) {
      setReplacingMovieId(movie.id)
      setData((current) => savePastWatch(current, movie))
    }
    setError('')
    setStage(0)
    try {
      const result = await request(
        immediate ? 1 : 3,
        [...history.map((h) => h.movie.id), ...base.movies.map((m) => m.id)],
        data.pref,
        { ...data.feedback, [movie.id]: replacementReason },
      )
      if (result.demo !== base.demo)
        throw Error('목록과 추천의 데이터 모드가 달라요. 설정에서 새 목록을 시작해주세요.')
      if (!result.movies.length) throw Error('교체할 수 있는 영화가 없어요.')
      if (immediate) replace(movie, result.movies[0], planKey, replacementReason)
      else setAlternates(result.movies)
    } catch (e) {
      const failure = e instanceof Error ? e.message : '교체 후보를 불러오지 못했어요.'
      setError(immediate ? 'Archive에 감상 기록을 저장했어요. ' + failure : failure)
    } finally {
      busy.current = false
      setReplacingMovieId(null)
      setStage(null)
    }
  }
  function replace(movie: Movie, choice: Movie, planKey: string, replacementReason = reason) {
    if (planKey !== monthKey()) return
    setData((current) => {
      const base = current.plans[planKey]
      if (
        !base ||
        base.watched[movie.id] ||
        !base.movies.some((m) => m.id === movie.id) ||
        base.movies.some((m) => m.id === choice.id)
      )
        return current
      const updated =
        replacementReason === alreadySeenReason ? savePastWatch(current, movie) : current
      return {
        ...updated,
        feedback: { ...updated.feedback, [movie.id]: replacementReason },
        plans: {
          ...current.plans,
          [planKey]: { ...base, movies: base.movies.map((m) => (m.id === movie.id ? choice : m)) },
        },
      }
    })
    setUnavailable((ids) => ids.filter((id) => id !== movie.id))
    setSheet(null)
    setNotice(
      replacementReason === alreadySeenReason
        ? '감상 기록을 저장하고 새 영화로 바꿨어요.'
        : '이번 달 목록을 업데이트했어요.',
    )
  }
  function beginReplace(movie: Movie, planKey: string) {
    setSheet({ kind: 'replace', movie, key: planKey })
    setReason('')
    setAlternates([])
    setError('')
  }
  async function saveSettings(apply: boolean) {
    if (busy.current) return
    const issue = validate()
    if (issue) {
      setError(issue)
      return
    }
    setError('')
    try {
      if (apply && plan) {
        const complete = plan.movies.filter((movie) => plan.watched[movie.id])
        const remaining = pref.goal - complete.length
        if (remaining < 0)
          throw Error('현재 감상한 ' + complete.length + '편보다 낮게 설정할 수 없어요.')
        busy.current = true
        let pending: Movie[] = []
        if (remaining > 0) {
          setStage(0)
          const result = await request(
            remaining,
            [...history.map(({ movie }) => movie.id), ...plan.movies.map(({ id }) => id)],
            pref,
          )
          if (result.demo !== plan.demo)
            throw Error(
              '현재 목록과 추천의 데이터 모드가 달라요. 설정에서 데이터 모드를 먼저 전환해주세요.',
            )
          if (!result.movies.length)
            throw Error(
              '새 설정에 맞는 교체 후보가 없어요. OTT나 취향 설정을 조정해 다시 시도해주세요.',
            )
          pending = result.movies
        }

        const stored = readState() ?? data
        const currentPlan = stored.plans[key]
        if (key !== monthKey() || JSON.stringify(currentPlan) !== JSON.stringify(plan))
          throw Error('이번 달 목록이 변경됐어요. 최신 목록에서 다시 시도해주세요.')
        const updated = {
          ...plan,
          goal: pref.goal,
          bonusGoal: Math.max(plan.bonusGoal, pref.goal),
          movies: [...complete, ...pending],
        }
        setData({ ...stored, pref, plans: { ...stored.plans, [key]: updated } })
        setUnavailable([])
        setSheet(null)
        setNotice(
          pending.length < remaining
            ? '미감상 목록을 갱신했어요. 확인 가능한 영화가 목표보다 ' +
                (remaining - pending.length) +
                '편 적어요.'
            : '이번 달 목록을 새 설정으로 갱신했어요.',
        )
        return
      }
      setData((current) => ({ ...current, pref }))
      setSheet(null)
      if (plan && online && !plan.demo) {
        const pending = plan.movies.filter((m) => !plan.watched[m.id])
        const response = await appFetch('/api/availability', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: pending.map((m) => m.id), region: pref.region }),
        })
        if (!response.ok)
          throw Error('설정을 저장했어요. OTT 변경 사항은 연결 후 다시 확인해주세요.')
        const payload = (await response.json()) as { movies: Movie[] }
        const fresh = new Map(payload.movies.map((m) => [m.id, m]))
        setData((current) => {
          const currentPlan = current.plans[key]
          return currentPlan
            ? {
                ...current,
                plans: {
                  ...current.plans,
                  [key]: {
                    ...currentPlan,
                    movies: currentPlan.movies.map((m) =>
                      fresh.get(m.id) ? { ...m, ...fresh.get(m.id) } : m,
                    ),
                  },
                },
              }
            : current
        })
        setUnavailable(
          payload.movies
            .filter((m) => !m.providers.some((p) => pref.providers.includes(p)))
            .map((m) => m.id),
        )
      }
      setNotice('설정을 저장했어요.')
    } catch (e) {
      setError(e instanceof Error ? e.message : '변경을 저장하지 못했어요.')
    } finally {
      busy.current = false
      setStage(null)
    }
  }
  async function switchToLive() {
    if (!plan?.demo || serverDemo !== false || busy.current) return
    busy.current = true
    setStage(0)
    setError('')
    try {
      const completed = plan.movies.filter((movie) => plan.watched[movie.id])
      const result =
        left > 0
          ? await request(
              left,
              history.map((item) => item.movie.id),
            )
          : { movies: [], demo: false }
      if (result.demo) throw Error('실제 데이터 설정을 확인해주세요.')
      setData((current) => ({
        ...current,
        plans: {
          ...current.plans,
          [key]: { ...plan, movies: [...completed, ...result.movies], demo: false },
        },
      }))
      setUnavailable([])
      setSheet(null)
      setNotice('실제 OTT 정보로 목록을 업데이트했어요.')
    } catch (error) {
      setError(error instanceof Error ? error.message : '실제 데이터 모드로 전환하지 못했어요.')
    } finally {
      busy.current = false
      setStage(null)
    }
  }
  async function login(e: React.FormEvent) {
    e.preventDefault()
    if (!supabase || !email) return
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    })
    setNotice(error ? error.message : '로그인 링크를 이메일로 보냈어요.')
  }
  async function sync(version = revision) {
    if (!user || syncing) return
    setSyncing(true)
    try {
      const result = await syncRemote(user, data, version)
      if (typeof result === 'number') {
        setRevision(result)
        setConflict(null)
        setNotice('이 기기의 기록을 서버에 저장했어요.')
      } else {
        setConflict(await loadRemote(user))
        setNotice('다른 기기에서 변경했어요. 저장할 기록을 선택해주세요.')
      }
    } catch {
      setNotice('동기화에 실패했어요.')
    } finally {
      setSyncing(false)
    }
  }
  async function deleteData(cloud: boolean) {
    if (busy.current) return
    setError('')
    if (cloud && supabase && user) {
      busy.current = true
      try {
        const { error: failure } = await supabase.from('user_state').delete().eq('user_id', user)
        if (failure) throw failure
        setRevision(null)
        setConflict(null)
        setSheet(null)
        setNotice('이 계정의 동기화 기록을 삭제했어요.')
      } catch {
        setError('서버 기록을 삭제하지 못했어요.')
      } finally {
        busy.current = false
      }
      return
    }
    setData(seed)
    setPref(seed.pref)
    setOnboard(null)
    setSheet(null)
    setUnavailable([])
    setNotice('이 기기의 개인 기록을 삭제했어요.')
  }
  function exportData() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = 'to-watch-' + today + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const loading = stage !== null && (
    <div className="loading" role="status">
      <span className="spinner" />
      {stages[stage]}
    </div>
  )
  const sheetError = error && (
    <p role="alert" className="error">
      {error}
    </p>
  )
  const visibleReports = Object.values(data.plans)
    .filter((p) => p.key < key || (p.key === key && days === 1))
    .sort((a, b) => b.key.localeCompare(a.key))

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <button
            className="wordmark"
            aria-label="Too Watch 홈"
            onClick={() => changeTab('Watchlist')}
          >
            <span className="brand-icon">
              <Clapperboard size={17} strokeWidth={2} />
            </span>
            Too Watch<span>.</span>
          </button>
          <nav className="desktop-nav" aria-label="주 메뉴">
            {tabs.map(([name]) => (
              <button
                key={name}
                aria-current={tab === name && onboard === null ? 'page' : undefined}
                onClick={() => changeTab(name)}
              >
                {name}
              </button>
            ))}
          </nav>
          <button
            className="icon-button header-settings"
            aria-label="설정 열기"
            onClick={() => changeTab('Settings')}
          >
            <Settings2 size={20} />
          </button>
        </div>
      </header>
      {!online && (
        <div className="offline" role="status">
          <WifiOff size={15} /> 오프라인 · 저장된 감상 목록을 이용할 수 있어요.
        </div>
      )}
      <main className="main">
        {onboard !== null ? (
          <section className="onboard">
            <div className="onboard-top">
              <button
                className="icon-button"
                aria-label="이전 단계"
                onClick={() => {
                  setError('')
                  setOnboard(onboard === 0 ? null : onboard - 1)
                }}
              >
                <ChevronLeft size={22} />
              </button>
              <div>
                <span className="eyebrow">STEP {num(onboard + 1)} / 06</span>
                <Progress value={((onboard + 1) / 6) * 100} label="온보딩 진행률" />
              </div>
            </div>
            {onboard === 0 ? (
              <div className="welcome">
                <Character />
                <h1>Too Watch.</h1>
                <h3>Make watching a habit.</h3>
                <p>매달 새로운 영화를 만나고, 한 편씩 감상하며 성장하세요.</p>
              </div>
            ) : (
              <>
                <h1>{stepTitles[onboard]}</h1>
                <p className="subtitle">{stepHelp[onboard]}</p>
                <PreferenceFields step={onboard} pref={pref} onChange={setPref} catalog={catalog} />
                {onboard === 3 && !pref.genres.length && (
                  <p className="muted">선택하지 않으면 모든 장르에서 추천해요.</p>
                )}
              </>
            )}
            {loading}
            {sheetError}
            <button
              className="button primary wide"
              disabled={stage !== null || (onboard === 5 && !online)}
              onClick={() => {
                if (onboard === 5) {
                  void generate()
                  return
                }
                if (
                  onboard === 1 &&
                  (!Number.isInteger(pref.goal) || pref.goal < 1 || pref.goal > 50)
                ) {
                  setError('목표는 1~50편 사이로 설정해주세요.')
                  return
                }
                if (onboard === 2 && !pref.providers.length) {
                  setError('구독 중인 OTT를 한 개 이상 선택해주세요.')
                  return
                }
                setError('')
                setOnboard(onboard + 1)
                window.scrollTo(0, 0)
              }}
            >
              {onboard === 0 ? 'Get started' : onboard === 5 ? 'Generate my watchlist' : 'Continue'}
            </button>
          </section>
        ) : tab === 'Watchlist' ? (
          <>
            <section className="month-header">
              <div className="month-heading">
                <div className="eyebrow">
                  <span className="eyebrow-line" /> YOUR MONTHLY CINEMA
                </div>
                <h1>
                  {label}
                  <span>.</span>
                </h1>
                <p>
                  {key.slice(0, 4)} <span className="month-divider" /> 나만의 월간 영화 감상 계획
                </p>
              </div>
              <div className="month-actions">
                {demo && (
                  <span
                    className="demo-badge"
                    title="데모 OTT 정보는 실제 시청 가능 여부를 나타내지 않아요."
                  >
                    <span /> Demo mode
                  </span>
                )}
                {data.sample && (
                  <button className="button secondary setup-button" onClick={start}>
                    Create my list <ArrowUpRight size={16} />
                  </button>
                )}
              </div>
            </section>
            <div className="dashboard">
              <div className="list-column">
                <section className="progress-card">
                  <div className="eyebrow">MONTHLY PROGRESS</div>
                  <div className="progress-count">
                    <div>
                      <strong>{count}</strong>
                      <span> / {target} films</span>
                    </div>
                    <strong className="percent">{percentage}%</strong>
                  </div>
                  <Progress value={percentage} label="월간 목표 진행률" />
                  <div className="progress-meta">
                    <span>
                      <Target size={15} />
                      {left} films left
                    </span>
                    <span>
                      <CalendarDays size={15} />
                      {days} days left
                    </span>
                    <span>
                      <Clock3 size={15} />
                      {minutes} min left
                    </span>
                  </div>
                </section>
                <button className="mobile-journey" onClick={() => changeTab('Journey')}>
                  <Character level={rank} />
                  <span>
                    <small>LEVEL {num(rank + 1)}</small>
                    <strong>{ranks[rank]}</strong>
                    <small>
                      {next === undefined ? '최고 레벨 달성' : '다음 레벨까지 ' + remaining + ' XP'}
                    </small>
                  </span>
                  <ChevronRight size={18} />
                </button>
                <section className="watchlist">
                  <div className="section-heading">
                    <div>
                      <h2>This month’s watchlist</h2>
                      <p>한 편씩 체크하며 이번 달의 영화 습관을 만들어보세요.</p>
                    </div>
                    <span className="count-label">{plan?.movies.length ?? 0} films</span>
                  </div>
                  <div className="toolbar">
                    <div className="segmented" aria-label="감상 상태 필터">
                      {['All', 'To watch', 'Watched'].map((value) => (
                        <button
                          key={value}
                          aria-pressed={filter === value}
                          onClick={() => setFilter(value)}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                    <div className="sort-wrap">
                      <button
                        className="sort-button icon-button"
                        aria-label="정렬"
                        aria-expanded={showSort}
                        onClick={() => setShowSort(!showSort)}
                      >
                        <ArrowDownUp size={15} />
                        <span>Sort</span>
                      </button>
                      {showSort && (
                        <div className="sort-menu">
                          {[
                            ['recommended', '추천 순서'],
                            ['runtime', '짧은 러닝타임'],
                            ['title', '제목순'],
                            ['provider', 'OTT별'],
                            ['watched', '감상 상태'],
                          ].map(([id, label]) => (
                            <button
                              key={id}
                              onClick={() => {
                                setSort(id)
                                setShowSort(false)
                              }}
                            >
                              {label}
                              {sort === id && <Check size={14} />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  {!plan ? (
                    <div className="empty">
                      <Film size={26} />
                      <strong>이번 달의 목록이 비어 있어요.</strong>
                      <span>목표와 구독 서비스를 확인하고 새로 시작하세요.</span>
                      <button
                        className="button primary"
                        onClick={() => {
                          setPref(data.pref)
                          setOnboard(5)
                        }}
                      >
                        Review & generate
                      </button>
                    </div>
                  ) : displayed.length === 0 ? (
                    <div className="empty">
                      <Film size={26} />
                      <strong>이 조건에 맞는 영화가 없어요.</strong>
                      {plan.movies.length < target && (
                        <span>
                          목표보다 {target - plan.movies.length}편 부족해요. 선택한 OTT에서 확인
                          가능한 영화만 담았어요.
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="movie-list">
                      {displayed.map((movie) => {
                        const watched = Boolean(plan.watched[movie.id])
                        const noProvider =
                          unavailable.includes(movie.id) ||
                          (!data.sample &&
                            !movie.providers.some((p) => data.pref.providers.includes(p)))
                        return (
                          <motion.div
                            layout={reduced ? false : 'position'}
                            className={'movie-row' + (watched ? ' watched' : ' has-seen-action')}
                            key={movie.id}
                          >
                            <button
                              className="row-main"
                              onClick={() => {
                                setError('')
                                setSheet({ kind: 'detail', movie, key })
                              }}
                            >
                              <Poster movie={movie} />
                              <span className="row-copy">
                                <strong>{movie.title}</strong>
                                <small>
                                  {movie.year || '개봉 연도 미상'} <span>·</span>{' '}
                                  {movie.runtime ? movie.runtime + ' min' : '러닝타임 미상'}
                                </small>
                                <span className="provider-tags">
                                  {noProvider && !watched ? (
                                    <em>시청 가능 여부 확인 필요</em>
                                  ) : (
                                    movie.providers.slice(0, 3).map((p) => <em key={p}>{p}</em>)
                                  )}
                                </span>
                              </span>
                            </button>
                            <button
                              className="icon-button row-menu"
                              aria-label={movie.title + ' 메뉴'}
                              onClick={() => setSheet({ kind: 'menu', movie, key })}
                            >
                              <MoreHorizontal size={20} />
                            </button>
                            <button
                              className="check-button"
                              role="checkbox"
                              aria-label={movie.title + ' 감상 완료'}
                              aria-checked={watched}
                              onClick={() => setWatched(movie, key)}
                            >
                              <motion.span
                                initial={false}
                                animate={reduced ? {} : { scale: watched ? [0.84, 1.09, 1] : 1 }}
                                className="box"
                              >
                                {watched && <Check size={16} strokeWidth={2.4} />}
                              </motion.span>
                            </button>
                            {!watched && (
                              <button
                                className="already-seen"
                                aria-label={movie.title + ' · 이미 본 영화'}
                                disabled={stage !== null}
                                onClick={() => void replacement(movie, key, true)}
                              >
                                {replacingMovieId === movie.id ? '교체 중…' : '이미 본 영화'}
                              </button>
                            )}
                          </motion.div>
                        )
                      })}
                    </div>
                  )}
                  {!sheet && sheetError}
                  {plan && plan.movies.length > 0 && plan.movies.length < target && (
                    <p className="notice-inline">
                      <Info size={15} /> 목표보다 {target - plan.movies.length}편 부족해요. 확인
                      가능한 영화만 목록에 담았어요.
                    </p>
                  )}
                </section>
              </div>
              <aside className="sidebar">
                <section className="journey-card">
                  <div className="eyebrow">
                    <TrendingUp size={15} /> YOUR JOURNEY
                  </div>
                  <div className="character-stage">
                    <span className="character-frame" />
                    <Character level={rank} />
                  </div>
                  <div className="level-tag">LEVEL {num(rank + 1)}</div>
                  <h2>{ranks[rank]}</h2>
                  <p>{krRanks[rank]}</p>
                  <div className="journey-xp">
                    <strong>{fmt(xp)} XP</strong>
                    <span>{next === undefined ? '최고 레벨' : fmt(next) + ' XP'}</span>
                  </div>
                  <Progress value={xpPercent} label="경험치 진행률" />
                  <small>
                    {next === undefined
                      ? '모든 단계를 달성했어요.'
                      : '다음 레벨까지 ' + remaining + ' XP'}
                  </small>
                  <button className="journey-link" onClick={() => changeTab('Journey')}>
                    View journey <ChevronRight size={17} />
                  </button>
                </section>
                <section className="rhythm-card">
                  <div className="eyebrow">
                    <CalendarDays size={15} /> YOUR WATCHING RHYTHM
                  </div>
                  <strong>
                    {Math.ceil((left * 7) / days)} films <span>/ week</span>
                  </strong>
                  <p>남은 기간과 목표를 기준으로 계산한 주간 권장 감상 편수예요.</p>
                </section>
                {demo && (
                  <p className="demo-note">
                    <Info size={16} /> 데모용 OTT 정보는 실제 시청 가능 여부와 다를 수 있어요.
                  </p>
                )}
              </aside>
            </div>
            {(visibleReports.length > 0 || previous) && !data.sample && (
              <div className="recap-links">
                {visibleReports.map((p) => (
                  <button
                    className="button secondary"
                    key={p.key}
                    onClick={() => setSheet({ kind: 'report', key: p.key })}
                  >
                    {p.key} · Monthly recap <ChevronRight size={16} />
                  </button>
                ))}
              </div>
            )}
          </>
        ) : tab === 'Journey' ? (
          <section className="content-page">
            <div className="eyebrow">
              <TrendingUp size={16} /> YOUR JOURNEY
            </div>
            <h1>
              Journey<span>.</span>
            </h1>
            <p className="subtitle">Every film makes you grow.</p>
            <div className="journey-overview">
              <div className="character-stage">
                <span className="character-frame" />
                <Character level={rank} />
              </div>
              <div>
                <div className="level-tag">LEVEL {num(rank + 1)}</div>
                <h2>{ranks[rank]}</h2>
                <p className="muted">
                  {krRanks[rank]} · {fmt(xp)} XP
                </p>
                <Progress value={xpPercent} label="경험치 진행률" />
                <p className="muted">
                  {next === undefined ? '모든 직급 달성' : '다음 직급까지 ' + remaining + ' XP'}
                </p>
              </div>
            </div>
            <div className="archive-stats three">
              {[
                ['WATCHED', history.length],
                ['GOALS MET', achieved],
                ['STREAK', streak],
              ].map(([label, value]) => (
                <div key={label}>
                  <strong>{value}</strong>
                  <small>{label}</small>
                </div>
              ))}
            </div>
            <h2>Growth timeline</h2>
            <ol className="timeline">
              {ranks.map((name, i) => (
                <li
                  key={name}
                  className={i <= rank ? 'earned' : ''}
                  aria-current={i === rank ? 'step' : undefined}
                >
                  <Character level={i} />
                  <div>
                    <small>
                      LEVEL {num(i)} · {fmt(limits[i])} XP
                    </small>
                    <strong>{name}</strong>
                  </div>
                  {i < rank ? (
                    <Check size={19} />
                  ) : i === rank ? (
                    <span className="level-tag">Current</span>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        ) : tab === 'Archive' ? (
          <Archive
            data={data}
            online={online}
            open={(movie, planKey) => {
              setError('')
              setSheet({ kind: 'detail', movie, key: planKey })
            }}
            add={toggleWish}
            remove={(id) => {
              setData({ ...data, wish: data.wish.filter((movie) => movie.id !== id) })
            }}
          />
        ) : (
          <section className="content-page settings-page">
            <div className="eyebrow">
              <SlidersHorizontal size={15} /> PREFERENCES
            </div>
            <h1>
              Settings<span>.</span>
            </h1>
            <p className="subtitle">나만의 영화 감상 계획을 조정하세요.</p>
            {[1, 2, 3, 4].map((step) => (
              <details key={step} className="setting-group">
                <summary>
                  {
                    ['', 'Monthly goal', 'Subscriptions', 'Genres & tags', 'Recommendation style'][
                      step
                    ]
                  }
                  <ChevronRight size={18} />
                </summary>
                <div>
                  <PreferenceFields step={step} pref={pref} onChange={setPref} catalog={catalog} />
                </div>
              </details>
            ))}
            <label className="form-field setting-region">
              기본 지역{' '}
              <input
                aria-label="지역 코드"
                maxLength={2}
                value={pref.region}
                onChange={(e) => setPref({ ...pref, region: e.target.value.toUpperCase() })}
              />
            </label>
            <label className="toggle-line">
              <input
                type="checkbox"
                checked={pref.notifications}
                onChange={(e) => setPref({ ...pref, notifications: e.target.checked })}
              />{' '}
              앱 내부 알림
            </label>
            {user && (
              <label className="toggle-line">
                <input
                  type="checkbox"
                  checked={Boolean(pref.background)}
                  onChange={(e) => setPref({ ...pref, background: e.target.checked })}
                />{' '}
                서버 월간 자동 갱신
              </label>
            )}
            {user && pushKey && (
              <button
                className="button secondary"
                disabled={pushBusy || !online}
                onClick={() => void togglePush()}
              >
                {pref.pushNotifications ? 'Turn off web push' : 'Enable web push'}
              </button>
            )}
            {loading}
            {!sheet && sheetError}
            <div className="button-group">
              <button className="button primary" onClick={() => void saveSettings(false)}>
                Save settings
              </button>
              {data.started && plan && (
                <button
                  className="button secondary"
                  onClick={() => {
                    setError('')
                    setSheet({ kind: 'goal' })
                  }}
                >
                  Apply to this month
                </button>
              )}
            </div>
            {data.started && plan?.demo && serverDemo === false && (
              <div className="button-group">
                <button
                  className="button secondary"
                  onClick={() => {
                    setError('')
                    setSheet({ kind: 'live' })
                  }}
                >
                  Switch to live data
                </button>
              </div>
            )}
            <h2>Account & data</h2>
            <div className="button-group">
              <button className="button secondary" onClick={exportData}>
                Export my data
              </button>
              {data.sample && (
                <button className="button secondary" onClick={start}>
                  Start a personal list
                </button>
              )}
            </div>
            {supabase ? (
              user ? (
                <>
                  <p className="muted">로그인됨 · 이 기기의 기록을 직접 동기화할 수 있어요.</p>
                  {conflict ? (
                    <div className="button-group">
                      <button
                        className="button secondary"
                        onClick={() => {
                          setData(conflict.state)
                          setPref(conflict.state.pref)
                          setRevision(conflict.revision)
                          setConflict(null)
                          setNotice('서버 기록을 불러왔어요.')
                        }}
                      >
                        Use cloud data
                      </button>
                      <button
                        className="button secondary"
                        disabled={syncing}
                        onClick={() => void sync(conflict.revision)}
                      >
                        Keep device data
                      </button>
                    </div>
                  ) : (
                    <button
                      className="button secondary"
                      disabled={syncing || !online}
                      onClick={() => void sync()}
                    >
                      Sync to cloud
                    </button>
                  )}
                  <button className="text-button" onClick={() => void supabase?.auth.signOut()}>
                    Log out
                  </button>
                </>
              ) : (
                <form className="search-form" onSubmit={login}>
                  <input
                    type="email"
                    required
                    placeholder="이메일"
                    aria-label="이메일"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <button className="button secondary">Send sign-in link</button>
                </form>
              )
            ) : (
              <p className="muted">현재 기기에 설정과 기록을 저장하고 있어요.</p>
            )}
            {data.started && (
              <div className="button-group">
                <button
                  className="text-button"
                  onClick={() => {
                    setError('')
                    setSheet({ kind: 'delete', cloud: false })
                  }}
                >
                  Delete device data
                </button>
                {user && (
                  <button
                    className="text-button"
                    onClick={() => {
                      setError('')
                      setSheet({ kind: 'delete', cloud: true })
                    }}
                  >
                    Delete cloud data
                  </button>
                )}
              </div>
            )}
            <p className="legal">
              This product uses the TMDB API but is not endorsed or certified by TMDB. 스트리밍
              데이터 제공 JustWatch.
            </p>
          </section>
        )}
      </main>
      <footer className="footer">
        <span>
          Too Watch. <span>Make watching a habit.</span>
        </span>
        <span>
          Movie data by{' '}
          <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">
            TMDB
          </a>{' '}
          ·{' '}
          <a href="https://www.justwatch.com/kr" target="_blank" rel="noreferrer">
            JustWatch
          </a>
        </span>
      </footer>
      {onboard === null && (
        <nav className="bottom-nav" aria-label="하단 메뉴">
          {tabs.map(([name, Icon]) => (
            <button
              key={name}
              aria-current={tab === name ? 'page' : undefined}
              onClick={() => changeTab(name)}
            >
              <Icon size={21} strokeWidth={1.8} />
              <span>{name}</span>
            </button>
          ))}
        </nav>
      )}
      {notice && (
        <div className="toast" role="status">
          <Check size={16} />
          {notice}
        </div>
      )}
      <AnimatePresence>
        {sheet && (
          <Modal
            key={sheet.kind}
            close={() => {
              if (!busy.current) {
                setSheet(null)
                setError('')
              }
            }}
          >
            {sheet.kind === 'promotion' ? (
              <div className="promotion">
                <div className="eyebrow">LEVEL UP</div>
                <motion.div
                  key={sheet.to}
                  initial={reduced ? false : { opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <Character level={sheet.to} />
                </motion.div>
                <h2>You are now a {ranks[sheet.to]}.</h2>
                <p>Every film makes you grow.</p>
                <button className="button primary" onClick={() => changeTab('Journey')}>
                  View journey
                </button>
              </div>
            ) : sheet.kind === 'report' ? (
              <Report
                plan={data.plans[sheet.key]}
                plans={data.plans}
                wish={data.wish}
                toggleWish={toggleWish}
              />
            ) : sheet.kind === 'delete' ? (
              <>
                <h2>{sheet.cloud ? 'Delete cloud data?' : 'Delete device data?'}</h2>
                <p>
                  {sheet.cloud
                    ? '이 계정에 동기화한 설정과 감상 기록을 삭제해요.'
                    : '이 기기에 저장한 설정과 감상 기록을 삭제해요.'}{' '}
                  삭제한 기록은 복구할 수 없어요.
                </p>
                {sheetError}
                <button className="button primary" onClick={() => void deleteData(sheet.cloud)}>
                  Delete data
                </button>
              </>
            ) : sheet.kind === 'live' ? (
              <>
                <h2>Switch to live data?</h2>
                <p>
                  구독 중인 OTT에서 확인된 영화로 미감상 목록을 갱신해요. 기존 감상 기록은
                  Archive에서 볼 수 있어요.
                </p>
                {loading}
                {sheetError}
                <button
                  className="button primary"
                  disabled={!online || stage !== null}
                  onClick={() => void switchToLive()}
                >
                  Refresh availability
                </button>
              </>
            ) : sheet.kind === 'goal' ? (
              <>
                <h2>Update this month?</h2>
                <p>
                  이번 달 목표를 {pref.goal}편으로 설정해요. 감상 체크한 영화는 유지하고, 미감상
                  목록 전체를 새 OTT와 취향 설정으로 다시 추천받아요.
                </p>
                {loading}
                {sheetError}
                <button
                  className="button primary"
                  disabled={stage !== null}
                  onClick={() => void saveSettings(true)}
                >
                  Confirm change
                </button>
              </>
            ) : (
              (() => {
                const { movie } = sheet,
                  planKey = sheet.key,
                  source = planKey ? data.plans[planKey] : undefined,
                  entry = planKey ? source?.watched[movie.id] : data.pastWatches?.[movie.id]?.entry
                if (sheet.kind === 'menu')
                  return (
                    <>
                      <div className="eyebrow">WATCHLIST</div>
                      <h2>{movie.title}</h2>
                      <div className="sheet-actions">
                        <button
                          className="button secondary"
                          onClick={() => setSheet({ kind: 'detail', movie, key: planKey })}
                        >
                          View details
                        </button>
                        {!entry && planKey === key && (
                          <button
                            className="button secondary"
                            onClick={() => beginReplace(movie, planKey)}
                          >
                            Replace movie
                          </button>
                        )}
                        <button
                          className="button secondary"
                          onClick={() => {
                            toggleWish(movie)
                            setSheet(null)
                          }}
                        >
                          <Bookmark size={16} />
                          {data.wish.some((m) => m.id === movie.id)
                            ? 'Remove from wishlist'
                            : 'Add to wishlist'}
                        </button>
                      </div>
                    </>
                  )
                if (sheet.kind === 'replace' && planKey)
                  return (
                    <>
                      <div className="eyebrow">REPLACE MOVIE</div>
                      <h2>{movie.title}</h2>
                      <p>교체 이유를 선택해주세요.</p>
                      <div className="chips">
                        {reasons.map((value) => (
                          <button
                            className="chip"
                            key={value}
                            aria-pressed={reason === value}
                            onClick={() => {
                              setReason(value)
                              setAlternates([])
                            }}
                          >
                            {value}
                          </button>
                        ))}
                      </div>
                      {loading}
                      {sheetError}
                      <button
                        className="button primary replace-search"
                        disabled={!reason || !online || stage !== null}
                        onClick={() => void replacement(movie, planKey)}
                      >
                        Find alternatives
                      </button>
                      {alternates.length > 0 && (
                        <div className="alternates">
                          {alternates.map((choice) => (
                            <button
                              key={choice.id}
                              className="row-main"
                              onClick={() => replace(movie, choice, planKey)}
                            >
                              <Poster movie={choice} />
                              <span>
                                <strong>{choice.title}</strong>
                                <small>
                                  {choice.year} · {choice.runtime || '—'} min ·{' '}
                                  {choice.providers.join(', ')}
                                </small>
                              </span>
                              <Plus size={18} />
                            </button>
                          ))}
                          <button
                            className="button secondary"
                            onClick={() => replace(movie, alternates[0], planKey)}
                          >
                            Choose for me
                          </button>
                        </div>
                      )}
                    </>
                  )
                return (
                  <>
                    <div className="detail-top">
                      <Poster movie={movie} />
                      <div>
                        <div className="eyebrow">FILM DETAILS</div>
                        <h2>{movie.title}</h2>
                        {movie.original && movie.original !== movie.title && (
                          <p>{movie.original}</p>
                        )}
                        <p>
                          {movie.year || '연도 미상'} ·{' '}
                          {movie.runtime ? movie.runtime + ' min' : '러닝타임 미상'}
                        </p>
                        {movie.vote !== undefined && <small>TMDB {movie.vote.toFixed(1)}</small>}
                      </div>
                    </div>
                    <dl className="summary">
                      <dt>감독</dt>
                      <dd>{movie.director || '정보 없음'}</dd>
                      <dt>장르</dt>
                      <dd>{movie.genres.join(', ') || '정보 없음'}</dd>
                      <dt>제작 국가</dt>
                      <dd>{movie.countries.join(', ') || '정보 없음'}</dd>
                      {movie.cast?.length ? (
                        <>
                          <dt>주요 배우</dt>
                          <dd>{movie.cast.join(', ')}</dd>
                        </>
                      ) : null}
                      <dt>구독형 OTT</dt>
                      <dd>{movie.providers.join(', ') || '정보 없음'}</dd>
                      {movie.offers &&
                        Object.entries(movie.offers)
                          .filter(([type, names]) => type !== 'flatrate' && names.length)
                          .map(([type, names]) => (
                            <div key={type}>
                              <dt>
                                {{ rent: '대여', buy: '구매', free: '무료', ads: '광고 기반' }[
                                  type
                                ] ?? type}
                              </dt>
                              <dd>{names.join(', ')}</dd>
                            </div>
                          ))}
                    </dl>
                    {movie.overview && <p>{movie.overview}</p>}
                    {movie.reason && <p className="recommend-reason">{movie.reason}</p>}
                    <p className="muted">
                      {movie.demo
                        ? '데모용 OTT 정보 · 실제 시청 가능 여부 미확인'
                        : movie.verifiedAt
                          ? '확인 시점 ' +
                            new Intl.DateTimeFormat('ko-KR', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                              timeZone: 'Asia/Seoul',
                            }).format(new Date(movie.verifiedAt)) +
                            ' · OTT 제공 정보는 변경될 수 있어요.'
                          : 'OTT 확인 시점 정보 없음'}
                    </p>
                    <div className="button-group">
                      {movie.url && !movie.demo && (
                        <a
                          className="button primary"
                          href={movie.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Watch now <ArrowUpRight size={16} />
                        </a>
                      )}
                      {planKey === key && (
                        <button
                          className={'button ' + (movie.url ? 'secondary' : 'primary')}
                          onClick={() => setWatched(movie, planKey)}
                        >
                          {entry ? 'Undo watched' : 'Mark as watched'}
                        </button>
                      )}
                      {!entry && planKey === key && (
                        <button
                          className="button secondary"
                          onClick={() => beginReplace(movie, planKey)}
                        >
                          Replace movie
                        </button>
                      )}
                      <button className="button secondary" onClick={() => toggleWish(movie)}>
                        <Bookmark size={16} />
                        {data.wish.some((m) => m.id === movie.id)
                          ? 'Remove from wishlist'
                          : 'Add to wishlist'}
                      </button>
                    </div>
                    {entry && (
                      <ReviewForm
                        key={(planKey ?? 'past') + movie.id}
                        dateOptional={!planKey}
                        entry={entry}
                        movie={movie}
                        save={(entry) => updateReview(movie, planKey, entry)}
                      />
                    )}
                  </>
                )
              })()
            )}
          </Modal>
        )}
      </AnimatePresence>
      {ready &&
        data.started &&
        data.pref.notifications &&
        tab === 'Watchlist' &&
        onboard === null &&
        !notice && (
          <div className="in-app-notice" role="status">
            {!plan
              ? '새로운 달이에요. 이번 달 목록을 준비하세요.'
              : unavailable.length
                ? '시청 가능 여부를 재확인할 영화가 ' + unavailable.length + '편 있어요.'
                : left === 0
                  ? '이번 달 영화 감상 목표를 달성했어요.'
                  : days <= 3
                    ? '월말까지 ' + days + '일 · 목표까지 ' + left + '편'
                    : '목표까지 ' + left + '편 · 주간 권장 ' + Math.ceil((left * 7) / days) + '편'}
          </div>
        )}
    </div>
  )
}
