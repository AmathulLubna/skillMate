import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Code2,
  FileText,
  GitBranch,
  Layers,
  ShieldCheck,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react'
import { StatusBanner } from '../components/StatusBanner'
import { Tilt3DCard } from '../components/Tilt3DCard'
import { NeuralCore3D } from '../components/NeuralCore3D'
import { ModeEmblem3D } from '../components/ModeEmblem3D'
import type { HealthResponse } from '../lib/types'

interface LandingPageProps {
  health: HealthResponse | null
}

const SAMPLE_CONCEPTS = [
  { name: 'Variables & Data Model', score: 95, tone: 'emerald', tag: 'Strong' },
  { name: 'Loops & Iteration', score: 85, tone: 'emerald', tag: 'Strong' },
  { name: 'Functions & Scope', score: 70, tone: 'amber', tag: 'Partial' },
  { name: 'File Handling', score: 45, tone: 'rose', tag: 'Gap' },
  { name: 'OOP & Design', score: 35, tone: 'rose', tag: 'Gap' },
  { name: 'Exception Handling', score: 20, tone: 'rose', tag: 'Critical' },
] as const

const WORKFLOW_STEPS = [
  {
    node: 'input_understanding_agent',
    title: 'Input & Plan',
    desc: 'Understands your skill, role, or resume and maps difficulty-calibrated concepts & prerequisites.',
  },
  {
    node: 'adaptive_assessment_agent',
    title: 'Adaptive Control',
    desc: 'Probes weak concepts, checks prerequisites, and shifts difficulty gradually with streaks.',
  },
  {
    node: 'verify_question_quality',
    title: 'Quality & Freshness',
    desc: 'Generates short, crisp 4-option questions and retries if wordy, duplicate, or off-level.',
  },
  {
    node: 'knowledge_gap_analysis_agent',
    title: 'Gap Diagnostics',
    desc: 'Grounds every weakness, misconception, and recommendation strictly in tested Q&A evidence.',
  },
]

const MODES = [
  {
    to: '/configure/skill',
    icon: Code2,
    label: 'Skill-Based',
    accent: 'from-indigo-500/25 to-indigo-500/5 border-indigo-400/25 text-indigo-300',
    title: 'Master a specific skill',
    desc: 'Choose Python, DSA, SQL, ML, DBMS, or enter any technical topic for a deep concept diagnostic.',
  },
  {
    to: '/configure/career',
    icon: Briefcase,
    label: 'Career-Based',
    accent: 'from-cyan-500/25 to-cyan-500/5 border-cyan-400/25 text-cyan-300',
    title: 'Benchmark for a role',
    desc: 'Enter a target role like AI Engineer or Full Stack Developer. Our agent maps and tests its core technical stack.',
  },
  {
    to: '/configure/resume',
    icon: FileText,
    label: 'Resume-Based',
    accent: 'from-emerald-500/25 to-emerald-500/5 border-emerald-400/25 text-emerald-300',
    title: 'Verify claimed skills',
    desc: 'Upload your PDF resume. We extract technical skills and test actual mastery versus surface familiarity.',
  },
]

export const LandingPage: React.FC<LandingPageProps> = ({ health }) => {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-12 pt-10 sm:px-6 lg:px-8 lg:pt-16">
      <StatusBanner health={health} />

      {/* HERO */}
      <section className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-7"
        >
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-medium text-indigo-200">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
            <span>Autonomous Skill Diagnostics · 100% Free for Students</span>
          </div>

          <h1 className="font-display text-4xl font-extrabold tracking-[-0.035em] text-white sm:text-5xl lg:text-[62px] lg:leading-[1.06]">
            Discover Your Gaps.{' '}
            <span className="text-gradient-brand">Master Your Skills.</span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
            Stop guessing what to study next. <strong className="font-semibold text-slate-200">SKILLMATE AI</strong>{' '}
            uses a live LangGraph assessment agent and Google Gemini to verify genuine conceptual understanding —
            pinpointing exactly what you know, partially grasp, and haven&apos;t mastered yet.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <Link
              to="/select"
              className="btn-primary inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold text-white"
            >
              Start Free Assessment
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/history"
              className="btn-secondary inline-flex items-center gap-2 rounded-full px-5 py-3.5 text-sm font-medium text-slate-200"
            >
              View Progress History
            </Link>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Zero static quiz banks
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              MCQ, Multi-select &amp; Short answer
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Transparent scoring math
            </span>
          </div>
        </motion.div>

        {/* Right: 3D Neural Core + Holographic Tilting Diagnostic Card */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="relative lg:col-span-5"
        >
          {/* Real-time 3D rotating neural geodesic core floating dramatically behind the card */}
          <div className="pointer-events-none absolute -right-16 -top-24 z-0 opacity-95">
            <NeuralCore3D size={310} accent="brand" speed={0.95} />
          </div>
          <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-indigo-500/20 via-transparent to-cyan-400/20 blur-2xl opacity-70" />

          {/* Floating foreground 3D badge top-left */}
          <div className="animate-float-slow pointer-events-none absolute -left-5 -top-4 z-20 hidden items-center gap-2 rounded-full border border-cyan-400/35 bg-[#070d1b]/90 px-3 py-1.5 text-[11px] font-mono text-cyan-200 shadow-[0_12px_30px_-8px_rgba(34,211,238,0.45)] backdrop-blur-md sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
            Adaptive Frontier
          </div>

          {/* Floating foreground 3D badge bottom-right */}
          <div className="animate-float-delayed pointer-events-none absolute -bottom-4 -right-3 z-20 hidden items-center gap-2 rounded-full border border-emerald-400/35 bg-[#071514]/90 px-3 py-1.5 text-[11px] font-mono text-emerald-200 shadow-[0_12px_30px_-8px_rgba(16,185,129,0.45)] backdrop-blur-md sm:inline-flex">
            <GitBranch className="h-3 w-3 text-emerald-400" />
            LangGraph Online
          </div>

          <Tilt3DCard maxTilt={9} glowColor="rgba(34, 211, 238, 0.2)" className="relative z-10 rounded-3xl">
            <div className="glass-panel holo-border relative rounded-3xl p-6">
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-cyan-300">
                      Illustrative Example
                    </span>
                  </div>
                  <h2 className="mt-1 font-display text-lg font-bold text-white">
                    Python Diagnostic Blueprint
                  </h2>
                </div>
                <div className="rounded-xl border border-indigo-400/25 bg-indigo-500/15 px-3 py-1.5 text-right shadow-[0_0_24px_-8px_rgba(99,102,241,0.65)]">
                  <div className="font-mono text-lg font-bold text-white">58%</div>
                  <div className="text-[10px] text-indigo-200">Weighted</div>
                </div>
              </div>

              <div className="mt-5 space-y-3.5">
                {SAMPLE_CONCEPTS.map((item) => {
                  const barClass =
                    item.tone === 'emerald'
                      ? 'from-emerald-500 to-teal-300'
                      : item.tone === 'amber'
                        ? 'from-amber-500 to-yellow-300'
                        : 'from-rose-500 to-orange-400'
                  const badgeClass =
                    item.tone === 'emerald'
                      ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20'
                      : item.tone === 'amber'
                        ? 'text-amber-300 bg-amber-500/10 border-amber-500/20'
                        : 'text-rose-300 bg-rose-500/10 border-rose-500/20'

                  return (
                    <div key={item.name}>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-200">{item.name}</span>
                        <div className="flex items-center gap-2">
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${badgeClass}`}>
                            {item.tag}
                          </span>
                          <span className="w-8 text-right font-mono font-semibold text-slate-200">
                            {item.score}%
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${barClass}`}
                          style={{ width: `${item.score}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5">
                <div className="flex items-center gap-2 text-[11px] font-mono text-cyan-300">
                  <Target className="h-3.5 w-3.5" />
                  <span>NEXT ADAPTIVE ACTION</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  Focus on <span className="text-white font-medium">Exception Handling</span> and{' '}
                  <span className="text-white font-medium">OOP</span> before advancing to async concurrency.
                </p>
              </div>
            </div>
          </Tilt3DCard>
        </motion.div>
      </section>

      {/* THREE ASSESSMENT MODES */}
      <section className="mt-24">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-indigo-300">
              Three Entry Paths
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.025em] text-white sm:text-3xl">
              Assess how you learn best
            </h2>
          </div>
          <Link
            to="/select"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200 transition-colors"
          >
            Compare all modes <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {MODES.map((mode) => {
            const modeKey = mode.to.endsWith('career')
              ? 'career'
              : mode.to.endsWith('resume')
                ? 'resume'
                : 'skill'
            const glow =
              modeKey === 'career'
                ? 'rgba(34, 211, 238, 0.22)'
                : modeKey === 'resume'
                  ? 'rgba(16, 185, 129, 0.22)'
                  : 'rgba(99, 102, 241, 0.25)'

            return (
              <Tilt3DCard key={mode.to} maxTilt={7} glowColor={glow} lift={4} className="h-full rounded-2xl">
                <Link
                  to={mode.to}
                  aria-label={`${mode.label} — ${mode.title}`}
                  className="glass-panel holo-border group flex h-full flex-col rounded-2xl p-6"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <ModeEmblem3D mode={modeKey} />
                    <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-slate-300">
                      {mode.label}
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold text-white group-hover:text-indigo-200 transition-colors">
                    {mode.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">
                    {mode.desc}
                  </p>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300 group-hover:translate-x-1 transition-transform">
                    Launch mode <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </Link>
              </Tilt3DCard>
            )
          })}
        </div>
      </section>

      {/* LANGGRAPH ARCHITECTURE STRIP */}
      <section className="mt-24">
        <div className="glass-panel rounded-3xl p-7 sm:p-10">
          <div className="mb-8 max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-cyan-300">
              <GitBranch className="h-3.5 w-3.5" />
              <span>LangGraph Agent Architecture</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.025em] text-white sm:text-3xl">
              An actual adaptive agent — not a random quiz
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Every session executes a multi-node LangGraph workflow backed by Google Gemini, tool-calling
              similarity checks, and deterministic difficulty-weighted scoring.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((step, idx) => (
              <Tilt3DCard
                key={step.node}
                maxTilt={6}
                glowColor="rgba(99, 102, 241, 0.2)"
                lift={3}
                className="h-full rounded-2xl"
              >
                <div className="holo-border relative h-full rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 transition-colors hover:border-indigo-400/35">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="font-mono text-[11px] font-semibold text-indigo-300">
                      0{idx + 1}
                    </span>
                    <span className="rounded-md border border-white/[0.08] bg-black/30 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                      {step.node}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-white">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {step.desc}
                  </p>
                </div>
              </Tilt3DCard>
            ))}
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 border-t border-white/[0.06] pt-6 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <Layers className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300" />
              <div className="text-xs leading-relaxed text-slate-400">
                <strong className="text-slate-200">Evidence sufficiency:</strong> Clearly flags concepts
                with 0 or 1 question so scores are never misleading.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Zap className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
              <div className="text-xs leading-relaxed text-slate-400">
                <strong className="text-slate-200">Live adaptation:</strong> Difficulty steps up at ≥85%
                and down below 45% to locate your exact frontier.
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              <div className="text-xs leading-relaxed text-slate-400">
                <strong className="text-slate-200">Student-first focus:</strong> Zero job ads, zero ATS
                scores — pure conceptual mastery diagnostics.
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
