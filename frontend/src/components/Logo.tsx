import React from 'react'

interface LogoProps {
  compact?: boolean
}

export const Logo: React.FC<LogoProps> = ({ compact = false }) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/25 via-indigo-500/10 to-cyan-400/20 border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z"
            stroke="url(#sm-grad)"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M12 8L16 10.25V14.75L12 17L8 14.75V10.25L12 8Z"
            fill="url(#sm-fill)"
            fillOpacity="0.9"
          />
          <circle cx="12" cy="12.5" r="1.4" fill="#06080F" />
          <defs>
            <linearGradient id="sm-grad" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
              <stop stopColor="#A5B4FC" />
              <stop offset="1" stopColor="#22D3EE" />
            </linearGradient>
            <linearGradient id="sm-fill" x1="8" y1="8" x2="16" y2="17" gradientUnits="userSpaceOnUse">
              <stop stopColor="#6366F1" />
              <stop offset="1" stopColor="#22D3EE" />
            </linearGradient>
          </defs>
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-[15px] font-bold tracking-[-0.02em] text-white">
            SKILLMATE <span className="text-cyan-400">AI</span>
          </span>
          <span className="mt-0.5 text-[10px] font-medium tracking-[0.12em] uppercase text-slate-400">
            Skill Diagnostics
          </span>
        </div>
      )}
    </div>
  )
}
