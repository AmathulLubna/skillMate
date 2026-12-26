import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Briefcase, Check, Code2, FileText, Sparkles } from 'lucide-react'
import { StatusBanner } from '../components/StatusBanner'
import { Tilt3DCard } from '../components/Tilt3DCard'
import { ModeEmblem3D } from '../components/ModeEmblem3D'
import type { HealthResponse } from '../lib/types'

interface SelectModePageProps {
  health: HealthResponse | null
}

const OPTIONS = [
  {
    id: 'skill',
    to: '/configure/skill',
    icon: Code2,
    tag: 'Mode A · Deep Dive',
    title: 'Skill-Based Assessment',
    subtitle: 'Evaluate actual understanding of any single technical subject.',
    examples: ['Python', 'Data Structures & Algorithms', 'SQL', 'Machine Learning', 'DBMS', 'React'],
    features: [
      'Breaks your chosen skill into 5–7 core concepts',
      'Scenario-based MCQs, multi-select, and short answers',
      'Adaptive difficulty tuned to your live performance',
    ],
    accentBorder: 'hover:border-indigo-400/50',
    iconBg: 'from-indigo-500/25 to-indigo-500/5 border-indigo-400/30 text-indigo-300',
    buttonClass: 'bg-indigo-500/15 text-indigo-200 border-indigo-400/30 group-hover:bg-indigo-500 group-hover:text-white',
  },
  {
    id: 'career',
    to: '/configure/career',
    icon: Briefcase,
    tag: 'Mode B · Role Benchmark',
    title: 'Career-Based Assessment',
    subtitle: 'Test the critical technical foundations expected for your target role.',
    examples: ['Python Developer', 'Full Stack Developer', 'Data Analyst', 'AI Engineer', 'Software Developer'],
    features: [
      'AI identifies essential technical skills for that role',
      'Balanced diagnostic across multiple engineering pillars',
      'Highlights exact role-readiness concept gaps',
    ],
    accentBorder: 'hover:border-cyan-400/50',
    iconBg: 'from-cyan-500/25 to-cyan-500/5 border-cyan-400/30 text-cyan-300',
    buttonClass: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/30 group-hover:bg-cyan-500 group-hover:text-slate-950',
  },
  {
    id: 'resume',
    to: '/configure/resume',
    icon: FileText,
    tag: 'Mode C · Skill Verification',
    title: 'Resume-Based Assessment',
    subtitle: 'Separate claimed resume keywords from demonstrated technical mastery.',
    examples: ['PDF Upload (PyMuPDF)', 'TXT / Markdown', 'Paste Resume Text'],
    features: [
      'Extracts claimed technical skills with evidence quotes',
      'You choose which skills to verify in the session',
      'Exposes blind spots before real technical exams',
    ],
    accentBorder: 'hover:border-emerald-400/50',
    iconBg: 'from-emerald-500/25 to-emerald-500/5 border-emerald-400/30 text-emerald-300',
    buttonClass: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30 group-hover:bg-emerald-500 group-hover:text-slate-950',
  },
]

export const SelectModePage: React.FC<SelectModePageProps> = ({ health }) => {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 lg:px-8 lg:pt-14">
      <StatusBanner health={health} />

      <div className="mx-auto max-w-2xl text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-medium text-slate-300">
          <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
          Step 1 of 3 · Choose Assessment Mode
        </div>
        <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">
          How would you like to be assessed?
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-slate-400 sm:text-base">
          Every mode launches a fresh LangGraph agent session with dynamically generated questions and a
          concept-level diagnostic report.
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {OPTIONS.map((opt, idx) => {
          const glow =
            opt.id === 'career'
              ? 'rgba(34, 211, 238, 0.25)'
              : opt.id === 'resume'
                ? 'rgba(16, 185, 129, 0.25)'
                : 'rgba(99, 102, 241, 0.28)'

          return (
            <motion.div
              key={opt.id}
              initial={{ opacity: 0, y: 20, rotateX: 8 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.5, delay: idx * 0.09, ease: [0.22, 1, 0.36, 1] }}
              className="perspective-1200 h-full"
            >
              <Tilt3DCard maxTilt={8} glowColor={glow} lift={6} className="h-full rounded-3xl">
                <Link
                  to={opt.to}
                  className={`glass-panel holo-border group flex h-full flex-col rounded-3xl p-7 transition-colors duration-300 ${opt.accentBorder}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/[0.08] bg-black/25">
                      <ModeEmblem3D mode={opt.id as 'skill' | 'career' | 'resume'} />
                    </div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                      {opt.tag}
                    </span>
                  </div>

                  <h2 className="mt-6 font-display text-xl font-bold text-white">
                    {opt.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    {opt.subtitle}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {opt.examples.map((ex) => (
                      <span
                        key={ex}
                        className="rounded-lg border border-white/[0.07] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-slate-300"
                      >
                        {ex}
                      </span>
                    ))}
                  </div>

                  <ul className="mt-6 flex-1 space-y-2.5 border-t border-white/[0.06] pt-5">
                    {opt.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-xs text-slate-300">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <div
                    className={`mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-all ${opt.buttonClass}`}
                  >
                    Select Mode
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              </Tilt3DCard>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
