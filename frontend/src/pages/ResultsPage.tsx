import React, { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GitBranch,
  HelpCircle,
  Info,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api, ApiError } from '../lib/api'
import { Tilt3DCard } from '../components/Tilt3DCard'
import { NeuralCore3D } from '../components/NeuralCore3D'
import type { ConceptMetric, DiagnosticReport } from '../lib/types'

function scoreColor(score: number | null): string {
  if (score === null) return '#64748b'
  if (score >= 80) return '#10b981'
  if (score >= 50) return '#f59e0b'
  return '#f43f5e'
}

export const ResultsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const initialReport = (location.state as { report?: DiagnosticReport } | null)?.report ?? null

  const [report, setReport] = useState<DiagnosticReport | null>(initialReport)
  const [loading, setLoading] = useState(!initialReport)
  const [error, setError] = useState<string | null>(null)
  const [expandedQ, setExpandedQ] = useState<Record<string, boolean>>({})
  const [showTrace, setShowTrace] = useState(false)

  useEffect(() => {
    if (!id) return
    if (initialReport && initialReport.assessment_id === id) {
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    api
      .getReport(id)
      .then((res) => {
        if (active) setReport(res)
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load diagnostic report.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, initialReport])

  if (loading) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
        <p className="mt-4 text-sm text-slate-400">Loading diagnostic report...</p>
      </div>
    )
  }

  if (error || !report) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="glass-panel rounded-3xl p-8">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-400" />
          <h1 className="mt-4 font-display text-xl font-bold text-white">Report unavailable</h1>
          <p className="mt-2 text-sm text-slate-400">{error || 'Diagnostic report not found.'}</p>
          <Link
            to="/select"
            className="btn-primary mt-6 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
          >
            Start New Assessment
          </Link>
        </div>
      </div>
    )
  }

  const testedMetrics = report.concept_metrics.filter((m) => m.score !== null)
  const chartData = testedMetrics.map((m) => ({
    concept: m.concept.length > 18 ? `${m.concept.slice(0, 17)}…` : m.concept,
    fullConcept: m.concept,
    score: m.score ?? 0,
    sufficiency: m.sufficiency,
  }))

  const radius = 58
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (report.overall_score / 100) * circumference

  const retakeUrl = `/configure/${report.mode}?target=${encodeURIComponent(report.target_label)}`

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8 lg:pt-12">
      {/* Header Hero */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel rounded-3xl p-6 sm:p-8 lg:p-10"
      >
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.1em] text-indigo-200">
                {report.mode} Diagnostic
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-slate-300">
                {report.initial_difficulty} → {report.final_difficulty}
              </span>
              {report.student_name && (
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] text-slate-300">
                  {report.student_name}
                </span>
              )}
            </div>

            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-[-0.03em] text-white sm:text-4xl">
              {report.target_label}
            </h1>
            <p className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-cyan-300">
              <Target className="h-4 w-4" />
              {report.readiness_label}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-[15px]">
              {report.executive_summary}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to={retakeUrl}
                className="btn-primary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
              >
                <RotateCcw className="h-4 w-4" />
                Retake &amp; Track Progress
              </Link>
              <Link
                to="/history"
                className="btn-secondary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium text-slate-200"
              >
                Assessment History
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Score Ring with orbiting 3D Mastery Sphere */}
          <div className="relative flex shrink-0 items-center gap-6 self-start rounded-2xl border border-white/[0.08] bg-black/30 p-5 lg:self-center">
            <div className="relative flex h-36 w-36 items-center justify-center">
              <div className="pointer-events-none absolute -inset-3 flex items-center justify-center opacity-75">
                <NeuralCore3D
                  size={168}
                  showRings
                  speed={0.95}
                  accent={
                    report.overall_score >= 80
                      ? 'emerald'
                      : report.overall_score >= 50
                        ? 'amber'
                        : 'rose'
                  }
                />
              </div>
              <svg className="relative z-10 h-36 w-36 -rotate-90" viewBox="0 0 140 140">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="10"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={scoreColor(report.overall_score)}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div className="absolute z-10 text-center drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                <div className="font-mono text-3xl font-bold text-white">
                  {Math.round(report.overall_score)}%
                </div>
                <div className="text-[10px] uppercase tracking-[0.12em] text-slate-300">
                  Weighted
                </div>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="text-slate-500">Answered</div>
                <div className="font-mono text-sm font-semibold text-white">
                  {report.answered_count} / {report.total_questions}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Coverage</div>
                <div className="font-mono text-sm font-semibold text-cyan-300">
                  {Math.round(report.coverage_ratio * 100)}%
                </div>
              </div>
              <div>
                <div className="text-slate-500">Concepts</div>
                <div className="font-mono text-sm font-semibold text-white">
                  {report.concept_metrics.length}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Transparent methodology bar */}
        <div className="mt-7 flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs leading-relaxed text-slate-400">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300" />
          <span>
            <strong className="text-slate-200">Transparent Evaluation:</strong>{' '}
            {report.scoring_methodology}
          </span>
        </div>
      </motion.div>

      {/* Concept Visualizations */}
      {chartData.length > 0 && (
        <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="glass-panel rounded-3xl p-6 lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-white">Concept-Wise Performance</h2>
            <p className="mt-1 text-xs text-slate-400">
              Difficulty-weighted scores across evaluated concepts
            </p>
            <div className="mt-5 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    stroke="#64748b"
                    fontSize={11}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <YAxis
                    type="category"
                    dataKey="concept"
                    width={135}
                    stroke="#94a3b8"
                    fontSize={11}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                    contentStyle={{
                      background: '#0b101e',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f1f5f9',
                    }}
                    formatter={(value: number) => [`${value}%`, 'Weighted Score']}
                  />
                  <Bar dataKey="score" radius={[0, 8, 8, 0]} barSize={20}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={scoreColor(entry.score)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-6 lg:col-span-5">
            <h2 className="font-display text-lg font-bold text-white">Mastery Shape</h2>
            <p className="mt-1 text-xs text-slate-400">
              Radar balance across tested technical dimensions
            </p>
            <div className="mt-5 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={chartData}>
                  <PolarGrid stroke="rgba(255,255,255,0.1)" />
                  <PolarAngleAxis dataKey="concept" stroke="#94a3b8" fontSize={10} />
                  <PolarRadiusAxis
                    domain={[0, 100]}
                    tick={false}
                    axisLine={false}
                  />
                  <Radar
                    name="Score"
                    dataKey="score"
                    stroke="#22d3ee"
                    fill="#6366f1"
                    fillOpacity={0.35}
                    strokeWidth={2}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {/* Concept Breakdown Cards */}
      <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tilt3DCard maxTilt={6} glowColor="rgba(16, 185, 129, 0.22)" lift={3} className="h-full rounded-2xl">
          <div className="glass-panel holo-border h-full rounded-2xl border-emerald-500/20 p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Strongest Concepts
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {report.strongest_concepts.length > 0 ? (
                report.strongest_concepts.map((c) => (
                  <span key={c} className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-200">
                    {c}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">None ≥ 80% yet</span>
              )}
            </div>
          </div>
        </Tilt3DCard>

        <Tilt3DCard maxTilt={6} glowColor="rgba(245, 158, 11, 0.22)" lift={3} className="h-full rounded-2xl">
          <div className="glass-panel holo-border h-full rounded-2xl border-amber-500/20 p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <TrendingUp className="h-4 w-4" />
              Partially Understood
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {report.partial_concepts.length > 0 ? (
                report.partial_concepts.map((c) => (
                  <span key={c} className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-200">
                    {c}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">None in 50–79% band</span>
              )}
            </div>
          </div>
        </Tilt3DCard>

        <Tilt3DCard maxTilt={6} glowColor="rgba(244, 63, 94, 0.22)" lift={3} className="h-full rounded-2xl">
          <div className="glass-panel holo-border h-full rounded-2xl border-rose-500/20 p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
              <ShieldAlert className="h-4 w-4" />
              Weakest / Gaps
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {report.weakest_concepts.length > 0 ? (
                report.weakest_concepts.map((c) => (
                  <span key={c} className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-200">
                    {c}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">No concepts below 50%</span>
              )}
            </div>
          </div>
        </Tilt3DCard>

        <Tilt3DCard maxTilt={6} glowColor="rgba(148, 163, 184, 0.18)" lift={3} className="h-full rounded-2xl">
          <div className="glass-panel holo-border h-full rounded-2xl p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
              <HelpCircle className="h-4 w-4 text-slate-400" />
              Limited / Untested
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {report.insufficient_evidence_concepts.length > 0 ? (
                report.insufficient_evidence_concepts.map((c) => (
                  <span key={c} className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs text-slate-300">
                    {c}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">All concepts sufficiently tested</span>
              )}
            </div>
          </div>
        </Tilt3DCard>
      </section>

      {/* Concept Evidence Table */}
      <section className="mt-8 glass-panel rounded-3xl p-6">
        <h2 className="font-display text-lg font-bold text-white">Detailed Concept Breakdown</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.07] text-[11px] uppercase tracking-[0.08em] text-slate-400">
                <th className="py-3 pr-4 font-medium">Concept</th>
                <th className="py-3 px-4 font-medium">Score</th>
                <th className="py-3 px-4 font-medium">Evidence</th>
                <th className="py-3 pl-4 font-medium">Diagnostic Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {report.concept_metrics.map((m: ConceptMetric) => (
                <tr key={m.concept} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-3.5 pr-4">
                    <div className="font-semibold text-white">{m.concept}</div>
                    <div className="text-[11px] text-slate-500">{m.skill_name}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    {m.score !== null ? (
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-10 font-mono text-sm font-bold"
                          style={{ color: scoreColor(m.score) }}
                        >
                          {Math.round(m.score)}%
                        </span>
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${m.score}%`,
                              backgroundColor: scoreColor(m.score),
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <span className="font-mono text-slate-500">Not tested</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] ${
                        m.sufficiency === 'sufficient'
                          ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                          : m.sufficiency === 'limited_evidence'
                            ? 'border-amber-500/25 bg-amber-500/10 text-amber-300'
                            : 'border-white/10 bg-white/[0.04] text-slate-400'
                      }`}
                    >
                      {m.questions_tested}q · {m.sufficiency.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3.5 pl-4 text-slate-400">{m.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Misconceptions & Knowledge Gaps */}
      <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-3xl p-6 lg:col-span-7">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-400" />
            <h2 className="font-display text-lg font-bold text-white">Misconceptions Identified</h2>
          </div>
          <div className="mt-4 space-y-3">
            {report.misconceptions.length > 0 ? (
              report.misconceptions.map((mc, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-rose-500/20 bg-rose-500/[0.05] p-4"
                >
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-rose-300">
                    {mc.concept}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-white">{mc.misconception}</div>
                  <p className="mt-1.5 text-xs text-slate-400">
                    <strong className="text-slate-300">Evidence:</strong> {mc.evidence}
                  </p>
                  <p className="mt-1.5 text-xs text-emerald-200">
                    <strong className="text-emerald-300">Correct mental model:</strong> {mc.correction}
                  </p>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] p-5 text-xs text-emerald-200">
                No systematic misconceptions were detected from your evaluated answers.
              </div>
            )}
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">Specific Knowledge Gaps</h2>
          </div>
          <ul className="mt-4 space-y-2.5">
            {report.knowledge_gaps.length > 0 ? (
              report.knowledge_gaps.map((gap, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5 text-xs leading-relaxed text-slate-200"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                  <span>{gap}</span>
                </li>
              ))
            ) : (
              <li className="text-xs text-slate-400">
                No critical knowledge gaps flagged in this session.
              </li>
            )}
          </ul>
        </div>
      </section>

      {/* Recommendations */}
      <section className="mt-8 glass-panel rounded-3xl p-6">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-cyan-300" />
          <h2 className="font-display text-lg font-bold text-white">Prioritized Improvement Plan</h2>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {report.recommendations.map((rec, i) => {
            const priClass =
              rec.priority === 'high'
                ? 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                : rec.priority === 'medium'
                  ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                  : 'border-cyan-500/30 bg-cyan-500/15 text-cyan-300'
            const glow =
              rec.priority === 'high'
                ? 'rgba(244, 63, 94, 0.2)'
                : rec.priority === 'medium'
                  ? 'rgba(245, 158, 11, 0.18)'
                  : 'rgba(34, 211, 238, 0.2)'
            return (
              <Tilt3DCard key={i} maxTilt={6} glowColor={glow} lift={3} className="h-full rounded-2xl">
                <div className="holo-border flex h-full flex-col rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-300">
                      {rec.concept}
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${priClass}`}>
                      {rec.priority}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-semibold text-white">{rec.action}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">{rec.why_it_matters}</p>
                  <div className="mt-auto pt-4">
                    <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3 text-[11px] text-cyan-100">
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-cyan-300">
                        Practice:{' '}
                      </span>
                      {rec.practice_idea}
                    </div>
                  </div>
                </div>
              </Tilt3DCard>
            )
          })}
        </div>
      </section>

      {/* Question-by-question explanations */}
      <section className="mt-8 glass-panel rounded-3xl p-6">
        <h2 className="font-display text-lg font-bold text-white">Question-by-Question Review</h2>
        <p className="mt-1 text-xs text-slate-400">
          Inspect exact explanations, your responses, and rubric feedback
        </p>

        <div className="mt-5 space-y-3">
          {report.question_reviews.map((qr) => {
            const open = Boolean(expandedQ[qr.question_id])
            const statusColor = !qr.answered
              ? 'border-white/10 bg-white/[0.04] text-slate-400'
              : qr.score !== null && qr.score >= 80
                ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                : qr.score !== null && qr.score >= 50
                  ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                  : 'border-rose-500/30 bg-rose-500/15 text-rose-300'

            return (
              <div
                key={qr.question_id}
                className="overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]"
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedQ((prev) => ({
                      ...prev,
                      [qr.question_id]: !prev[qr.question_id],
                    }))
                  }
                  className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="font-mono text-xs font-semibold text-slate-400">
                      Q{qr.order_index + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-white">
                        {qr.prompt}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span>{qr.concept}</span>
                        <span>·</span>
                        <span className="capitalize">{qr.difficulty}</span>
                        <span>·</span>
                        <span>{qr.question_type.replace('_', ' ')}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${statusColor}`}>
                      {qr.answered && qr.score !== null ? `${Math.round(qr.score)}%` : 'Skipped'}
                    </span>
                    {open ? (
                      <ChevronUp className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {open && (
                  <div className="space-y-4 border-t border-white/[0.06] bg-black/20 px-5 py-4 text-xs">
                    {qr.code_snippet && (
                      <pre className="overflow-x-auto rounded-xl border border-white/[0.07] bg-[#04060B] p-3 font-mono text-cyan-100">
                        <code>{qr.code_snippet}</code>
                      </pre>
                    )}

                    {qr.question_type !== 'short_answer' ? (
                      <div className="space-y-2">
                        {qr.options.map((opt) => {
                          const isCorrect = qr.correct_option_ids.includes(opt.id)
                          const isSelected = qr.selected_option_ids.includes(opt.id)
                          return (
                            <div
                              key={opt.id}
                              className={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2 ${
                                isCorrect
                                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100'
                                  : isSelected
                                    ? 'border-rose-500/35 bg-rose-500/10 text-rose-100'
                                    : 'border-white/[0.05] text-slate-400'
                              }`}
                            >
                              <span>
                                <strong className="font-mono mr-2">{opt.id}.</strong>
                                {opt.text}
                              </span>
                              <span className="shrink-0 font-mono text-[10px] uppercase">
                                {isCorrect && isSelected
                                  ? 'Correct'
                                  : isCorrect
                                    ? 'Expected'
                                    : isSelected
                                      ? 'Your choice'
                                      : ''}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-white/[0.08] bg-black/30 p-3">
                        <div className="text-[10px] font-mono uppercase tracking-[0.1em] text-slate-500">
                          Your Response
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-slate-200">
                          {qr.short_answer_text || 'No response submitted.'}
                        </p>
                      </div>
                    )}

                    {qr.rubric_breakdown && qr.rubric_breakdown.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-mono uppercase tracking-[0.1em] text-indigo-300">
                          Rubric Breakdown
                        </div>
                        {qr.rubric_breakdown.map((rb, idx) => (
                          <div
                            key={idx}
                            className="flex items-start justify-between gap-3 rounded-lg bg-white/[0.03] px-3 py-2"
                          >
                            <div>
                              <span className="font-medium text-slate-200">{rb.criterion}: </span>
                              <span className="text-slate-400">{rb.comment}</span>
                            </div>
                            <span className="font-mono font-semibold text-cyan-300">
                              {rb.score}%
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/[0.06] p-3.5 text-slate-200">
                      <strong className="text-indigo-300">Explanation: </strong>
                      {qr.explanation}
                      {qr.feedback && qr.feedback !== qr.explanation && (
                        <div className="mt-2 text-slate-300">
                          <strong className="text-cyan-300">Evaluator note: </strong>
                          {qr.feedback}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* Collapsible LangGraph Trace */}
      <section className="mt-8 glass-panel rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTrace((v) => !v)}
          className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-white/[0.02]"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
            <GitBranch className="h-4 w-4 text-cyan-300" />
            LangGraph Agent Execution Trace
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-slate-400">
              {report.agent_trace.length} events
            </span>
          </div>
          {showTrace ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {showTrace && (
          <div className="border-t border-white/[0.06] px-6 py-4 space-y-2">
            {report.agent_trace.map((ev, i) => (
              <div
                key={i}
                className="flex flex-col gap-1 rounded-xl border border-white/[0.05] bg-black/25 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <span className="rounded bg-indigo-500/15 px-2 py-0.5 font-mono text-[10px] text-indigo-300">
                    {ev.node}
                  </span>
                  <span className="font-semibold text-slate-200">{ev.step}</span>
                </div>
                <span className="text-slate-400 sm:text-right">{ev.detail}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
