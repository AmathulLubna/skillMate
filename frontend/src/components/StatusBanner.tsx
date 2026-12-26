import React from 'react'
import { AlertCircle, KeyRound } from 'lucide-react'
import type { HealthResponse } from '../lib/types'

interface StatusBannerProps {
  health: HealthResponse | null
  error?: string | null
}

export const StatusBanner: React.FC<StatusBannerProps> = ({ health, error }) => {
  if (error) {
    return (
      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3.5 text-sm text-rose-200">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
        <div className="leading-relaxed">{error}</div>
      </div>
    )
  }

  if (health && !health.ai_configured) {
    return (
      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3.5 text-sm text-amber-100">
        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <div className="leading-relaxed">
          <span className="font-semibold text-amber-200">Gemini API key required for live assessments.</span>{' '}
          Add <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-xs text-amber-300">GEMINI_API_KEY</code>{' '}
          to <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-xs text-amber-300">backend/.env</code>{' '}
          (free tier from Google AI Studio). SKILLMATE AI never generates fake or hardcoded results.
        </div>
      </div>
    )
  }

  return null
}
