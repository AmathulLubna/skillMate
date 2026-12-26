import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { NeuralCore3D } from './NeuralCore3D'

interface EvaluatingOverlayProps {
  title?: string
  subtitle?: string
  steps?: string[]
}

const DEFAULT_STEPS = [
  'Grading responses against transparent rubrics',
  'Computing difficulty-weighted concept scores',
  'Detecting misconceptions and knowledge gaps',
  'Synthesizing prioritized improvement plan',
]

export const EvaluatingOverlay: React.FC<EvaluatingOverlayProps> = ({
  title = 'Generating Diagnostic Report',
  subtitle = 'LangGraph agent is evaluating your responses with Google Gemini',
  steps = DEFAULT_STEPS,
}) => {
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev < steps.length - 1 ? prev + 1 : prev))
    }, 1500)
    return () => window.clearInterval(id)
  }, [steps.length])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080F]/88 backdrop-blur-xl p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel w-full max-w-md rounded-3xl p-8 text-center"
      >
        <div className="relative mx-auto mb-3 flex h-36 w-36 items-center justify-center">
          <div className="absolute inset-4 rounded-full bg-indigo-500/20 blur-2xl animate-pulse" />
          <NeuralCore3D size={144} accent="brand" speed={1.5} showRings />
        </div>

        <h2 className="font-display text-xl font-bold text-white">{title}</h2>
        <p className="mt-1.5 text-sm text-slate-400">{subtitle}</p>

        <div className="mt-6 space-y-2.5 text-left">
          {steps.map((step, i) => {
            const done = i < activeIndex
            const current = i === activeIndex
            return (
              <div
                key={step}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition-all ${
                  current
                    ? 'border-indigo-500/35 bg-indigo-500/10 text-white'
                    : done
                      ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-200'
                      : 'border-white/[0.05] bg-white/[0.02] text-slate-500'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : current ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-cyan-400" />
                ) : (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-slate-600 ml-1 mr-1" />
                )}
                <span>{step}</span>
              </div>
            )
          })}
        </div>
      </motion.div>
    </div>
  )
}
