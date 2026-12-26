import React from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, X } from 'lucide-react'

interface ConfirmModalProps {
  open: boolean
  title: string
  description: string
  answeredCount: number
  totalQuestions: number
  flaggedCount: number
  confirmLabel?: string
  onCancel: () => void
  onConfirm: () => void
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  answeredCount,
  totalQuestions,
  flaggedCount,
  confirmLabel = 'Submit Assessment',
  onCancel,
  onConfirm,
}) => {
  const unanswered = Math.max(0, totalQuestions - answeredCount)

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCancel}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="glass-panel relative z-10 w-full max-w-md rounded-2xl p-6"
          >
            <button
              type="button"
              onClick={onCancel}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white transition-colors"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-400/25 bg-indigo-500/15 text-indigo-300">
              <AlertTriangle className="h-5 w-5" />
            </div>

            <h3 className="font-display text-lg font-bold text-white">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{description}</p>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-center">
                <div className="font-mono text-lg font-semibold text-emerald-400">
                  {answeredCount}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">Answered</div>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-center">
                <div
                  className={`font-mono text-lg font-semibold ${
                    unanswered > 0 ? 'text-amber-400' : 'text-slate-300'
                  }`}
                >
                  {unanswered}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">Unanswered</div>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-center">
                <div className="font-mono text-lg font-semibold text-cyan-400">
                  {flaggedCount}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">Flagged</div>
              </div>
            </div>

            {unanswered > 0 && (
              <p className="mt-3 rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                Unanswered concepts will be transparently marked as{' '}
                <span className="font-mono font-medium">not_tested</span> rather than guessed.
              </p>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="btn-secondary rounded-xl px-4 py-2.5 text-sm font-medium text-slate-200"
              >
                Continue Review
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
