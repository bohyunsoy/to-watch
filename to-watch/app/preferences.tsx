'use client'
import { Check } from 'lucide-react'
import { genres, providers, tags, styles, type Pref } from '../lib/model'

export const stepTitles = [
  'Welcome',
  'How many films?',
  'Where do you watch?',
  'What do you like?',
  'Stay or explore?',
  'Generate Watchlist',
]
export const stepHelp = [
  '',
  '한 달에 몇 편의 영화를 보고 싶나요?',
  '현재 구독 중인 OTT를 선택해주세요.',
  '좋아하는 영화 장르와 취향을 선택해주세요.',
  '기존 취향을 중심으로 볼지, 새로운 작품을 만날지 선택하세요.',
  '이번 달 감상 계획을 확인해주세요.',
]
export function PreferenceFields({
  step,
  pref,
  onChange,
  catalog,
}: {
  step: number
  pref: Pref
  onChange: (pref: Pref) => void
  catalog: Record<string, number> | null
}) {
  const options = (key: 'providers' | 'genres' | 'tags', values: string[]) =>
    values.map((value) => {
      const selected = pref[key].includes(value)
      return (
        <button
          key={value}
          type="button"
          className={key === 'providers' ? 'provider-option' : 'chip'}
          aria-pressed={selected}
          onClick={() =>
            onChange({
              ...pref,
              [key]: selected ? pref[key].filter((item) => item !== value) : [...pref[key], value],
            })
          }
        >
          <span>
            {value}
            {key === 'providers' && catalog && !catalog[value] && <small>지역 데이터 제한</small>}
          </span>
          {key === 'providers' && <span className="box">{selected && <Check size={15} />}</span>}
        </button>
      )
    })
  if (step === 1)
    return (
      <>
        <div className="goal-options">
          {[2, 4, 8, 12, 16, 20].map((n) => (
            <button
              className="chip"
              aria-pressed={pref.goal === n}
              key={n}
              onClick={() => onChange({ ...pref, goal: n })}
            >
              {n}편
            </button>
          ))}
        </div>
        <label className="form-field">
          직접 입력{' '}
          <input
            type="number"
            min={1}
            max={50}
            value={pref.goal || ''}
            onChange={(event) => onChange({ ...pref, goal: Number(event.target.value) })}
          />
        </label>
        <p className="muted">일주일에 약 {Math.round((pref.goal / 4) * 100) / 100}편</p>
      </>
    )
  if (step === 2) return <div className="providers">{options('providers', providers)}</div>
  if (step === 3)
    return (
      <>
        <div className="chips">{options('genres', genres)}</div>
        <h3>취향 태그</h3>
        <div className="chips">{options('tags', tags)}</div>
      </>
    )
  if (step === 4)
    return (
      <div className="style-options">
        {styles.map((style, index) => (
          <button
            key={style}
            className="provider-option"
            aria-pressed={pref.style === index}
            onClick={() => onChange({ ...pref, style: index })}
          >
            <span>
              <strong>{style}</strong>
              <small>
                {
                  [
                    '기존 취향 90% · 취향 확장 10%',
                    '기존 취향 60% · 인접 취향 25% · 새로운 발견 15%',
                    '기존 취향 40% · 인접 취향 30% · 새로운 발견 30%',
                  ][index]
                }
              </small>
            </span>
            <span className="box">{pref.style === index && <Check size={15} />}</span>
          </button>
        ))}
      </div>
    )
  return (
    <dl className="summary">
      <dt>월간 목표</dt>
      <dd>{pref.goal}편</dd>
      <dt>구독 서비스</dt>
      <dd>{pref.providers.join(', ')}</dd>
      <dt>선호 장르</dt>
      <dd>{pref.genres.join(', ') || '모든 장르'}</dd>
      <dt>추천 성향</dt>
      <dd>{styles[pref.style]}</dd>
    </dl>
  )
}
