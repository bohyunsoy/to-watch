'use client'
import { Film } from 'lucide-react'
import type { Movie } from '../lib/model'

export function Character({ level = 0, className = '' }: { level?: number; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 180 158" role="img" aria-label="흑백 영화 캐릭터">
      <g fill="none" stroke="#111" strokeWidth="2.35" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="88" cy="145" rx="39" ry="4" stroke="#dedede" strokeWidth="1.4" />
        <path d="M74 121 68 138m30-17 7 17M65 90 50 108m62-18 16 16" />
        <path fill="#fff" d="M68 84q18-5 37 0l10 35q-27 9-57 0Z" />
        {level === 0 && <path d="M63 105q24 20 47 0M81 27q-10-15-3-15 13 1 17 12m-13 3 13-3" />}
        <circle cx="87" cy="54" r="29" fill="#fff" />
        {level === 1 && <path d="m62 43 15-13 11 10 14-11 10 13" />}
        <circle cx="78" cy="53" r="2.3" fill="#111" />
        <circle cx="96" cy="53" r="2.3" fill="#111" />
        <path d="M81 64q6 6 12 0" />
        {(level === 2 || level === 6) && (
          <>
            <rect x="110" y="97" width="25" height="27" rx="1" fill="white" />
            <path d="M116 104h13m-13 6h13m-13 6h8" />
          </>
        )}
        {level === 3 && <path fill="#111" d="m44 29 43-19 44 19-44 17Zm84 2v22" />}
        {level === 4 && (
          <>
            <path fill="#111" d="m78 83 20 0-8 12 4 15-6 7-6-7 4-15Z" />
            <rect x="112" y="108" width="26" height="18" fill="#fff" />
          </>
        )}
        {level === 5 && (
          <>
            <circle cx="76" cy="53" r="11" />
            <circle cx="99" cy="53" r="11" />
            <path fill="white" d="M116 95h25l-5 29h-15Zm7 3 2 21m8-21-1 21" />
          </>
        )}
        {level >= 7 && (
          <>
            <path fill="#111" d="M61 38v-9q25-21 50 0v9h12Z" />
            <path fill="white" d="M112 101h32v24h-32Z" />
            <path fill="#111" d="m110 96 34-9 2 8-34 9Z" />
            {level === 8 && <path d="M38 56h12m-6-6v12m85-3h12m-6-6v12" />}
          </>
        )}
        {level === 0 && (
          <path d="M32 46h9m-4.5-4.5v9m98 21h12m-6-6v12M44 84h4m-2-2v4" strokeWidth="1.4" />
        )}
      </g>
    </svg>
  )
}
export function Poster({ movie }: { movie: Movie }) {
  return (
    <div className="poster">
      {movie.poster ? (
        <img
          src={movie.poster}
          alt=""
          onError={(e) => {
            e.currentTarget.hidden = true
          }}
        />
      ) : null}
      <Film size={17} strokeWidth={1.3} />
    </div>
  )
}
