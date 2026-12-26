import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api, ApiError } from '../lib/api'
import { Tilt3DCard } from '../components/Tilt3DCard'
import { NeuralCore3D } from '../components/NeuralCore3D'
import type { HistoryOverview } from '../lib/types'

export const HistoryPage: React.FC = () => {
  const [data, setData] = useState<HistoryOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadHistory = () => {
    setLoading(true)
    setError(null)
    api
      .getHistory()
      .then((res) => setData(res))
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Unable to load assessment history.')
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadHistory()
  }, [])

  const handleDelete = async (id: string) => {
    try {
      await api.deleteAssessment(id)
      loadHistory()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete assessment.')
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
        <p className="mt-4 text-sm text-slate-400">Loading your assessment history...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <div className="glass-panel rounded-3xl p-8 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-400" />
          <h1 className="mt-4 font-display text-xl font-bold text-white">Could not load history</h1>
          <p className="mt-2 text-sm text-slate-400">{error}</p>
          <button
            type="button"
            onClick={loadHistory}
            className="btn-secondary mt-6 rounded-full px-5 py-2.5 text-sm font-medium text-white"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  const items = data?.items || []
  const trendData = [...items]
    .filter((i) => i.status === 'completed' && i.overall_score !== null)
    .reverse()
    .map((i, idx) => ({
      run: `#${idx + 1} ${i.target_label.slice(0, 12)}`,
      score: i.overall_score ?? 0,
    }))

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-6 lg:px-8 lg:pt-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-cyan-300">
            Progress Tracking
          </p>
          <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-[-0.03em] text-white sm:text-4xl">
            Assessment History
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Compare attempts over time, track concepts you&apos;ve strengthened, and eliminate repeated gaps.
          </p>
        </div>

        <Link
          to="/select"
          className="btn-primary inline-flex items-center gap-2 self-start rounded-full px-5 py-2.5 text-sm font-semibold text-white"
        >
          <Sparkles className="h-4 w-4" />
          New Assessment
        </Link>
      </div>

      {items.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-10"
        >
          <Tilt3DCard maxTilt={5} glowColor="rgba(99, 102, 241, 0.22)" className="rounded-3xl">
            <div className="glass-panel holo-border relative overflow-hidden rounded-3xl px-6 py-12 text-center sm:p-14">
              {/* Interactive 3D orbital mission-control sphere */}
              <div className="relative mx-auto mb-3 flex h-44 w-44 items-center justify-center">
                <div className="animate-orbit-spin pointer-events-none absolute inset-2 rounded-full border border-indigo-400/20" />
                <div className="animate-orbit-spin-reverse pointer-events-none absolute inset-5 rounded-full border border-cyan-400/20" />
                <NeuralCore3D size={168} accent="brand" speed={1.05} showRings />
              </div>

              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-indigo-200">
                <BarChart3 className="h-3 w-3 text-cyan-300" />
                Telemetry Standby
              </div>

              <h2 className="mt-2 font-display text-2xl font-bold text-white">No assessments yet</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
                Complete your first skill, career, or resume assessment to unlock concept-level trend comparisons and progress trajectories.
              </p>
              <Link
                to="/select"
                className="btn-primary mt-7 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
              >
                Start Your First Assessment
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Tilt3DCard>
        </motion.div>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Tilt3DCard maxTilt={6} glowColor="rgba(99, 102, 241, 0.2)" lift={3} className="rounded-2xl">
              <div className="glass-panel holo-border rounded-2xl p-5">
                <div className="text-xs text-slate-400">Completed Assessments</div>
                <div className="mt-2 font-mono text-2xl font-bold text-white">
                  {data?.total_completed ?? 0}
                </div>
              </div>
            </Tilt3DCard>
            <Tilt3DCard maxTilt={6} glowColor="rgba(34, 211, 238, 0.2)" lift={3} className="rounded-2xl">
              <div className="glass-panel holo-border rounded-2xl p-5">
                <div className="text-xs text-slate-400">Average Score</div>
                <div className="mt-2 font-mono text-2xl font-bold text-cyan-300">
                  {data?.average_score !== null && data?.average_score !== undefined
                    ? `${Math.round(data.average_score)}%`
                    : '—'}
                </div>
              </div>
            </Tilt3DCard>
            <Tilt3DCard maxTilt={6} glowColor="rgba(16, 185, 129, 0.22)" lift={3} className="rounded-2xl">
              <div className="glass-panel holo-border rounded-2xl p-5">
                <div className="text-xs text-slate-400">Concepts Improved</div>
                <div className="mt-2 font-mono text-2xl font-bold text-emerald-400">
                  {data?.concepts_improved.length ?? 0}
                </div>
              </div>
            </Tilt3DCard>
            <Tilt3DCard maxTilt={6} glowColor="rgba(244, 63, 94, 0.22)" lift={3} className="rounded-2xl">
              <div className="glass-panel holo-border rounded-2xl p-5">
                <div className="text-xs text-slate-400">Repeated Weaknesses</div>
                <div className="mt-2 font-mono text-2xl font-bold text-rose-400">
                  {data?.repeated_weaknesses.length ?? 0}
                </div>
              </div>
            </Tilt3DCard>
          </div>

          {/* Trend Chart */}
          {trendData.length >= 2 && (
            <div className="glass-panel mt-6 rounded-3xl p-6">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-cyan-300" />
                <h2 className="font-display text-lg font-bold text-white">Score Progression</h2>
              </div>
              <div className="mt-5 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData}>
                    <defs>
                      <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#22d3ee" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="run" stroke="#64748b" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="#64748b" fontSize={11} tickFormatter={(v) => `${v}%`} />
                    <Tooltip
                      contentStyle={{
                        background: '#0b101e',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="#22d3ee"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#scoreFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Side-by-side Comparisons */}
          {data && data.comparison_pairs.length > 0 && (
            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {data.comparison_pairs.map((pair) => (
                <Tilt3DCard
                  key={pair.latest_id}
                  maxTilt={5}
                  glowColor={pair.score_delta >= 0 ? 'rgba(16, 185, 129, 0.2)' : 'rgba(244, 63, 94, 0.2)'}
                  lift={3}
                  className="rounded-2xl"
                >
                <div className="glass-panel holo-border rounded-2xl p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-white">
                      {pair.target_label} Comparison
                    </h3>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${
                        pair.score_delta >= 0
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      {pair.score_delta >= 0 ? '+' : ''}
                      {pair.score_delta}%
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-3 text-xs text-slate-400">
                    <span>
                      Prev:{' '}
                      <strong className="font-mono text-slate-200">
                        {Math.round(pair.previous_score ?? 0)}%
                      </strong>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                    <span>
                      Latest:{' '}
                      <strong className="font-mono text-cyan-300">
                        {Math.round(pair.latest_score ?? 0)}%
                      </strong>
                    </span>
                  </div>
                  <div className="mt-4 space-y-1.5">
                    {pair.concept_deltas.slice(0, 5).map((cd) => (
                      <div
                        key={cd.concept}
                        className="flex items-center justify-between rounded-lg bg-white/[0.025] px-3 py-1.5 text-xs"
                      >
                        <span className="truncate text-slate-200">{cd.concept}</span>
                        <span
                          className={`font-mono font-medium ${
                            cd.status === 'improved'
                              ? 'text-emerald-400'
                              : cd.status === 'declined' || cd.status === 'repeated_weakness'
                                ? 'text-rose-400'
                                : 'text-slate-400'
                          }`}
                        >
                          {cd.delta !== null
                            ? `${cd.delta >= 0 ? '+' : ''}${cd.delta}%`
                            : 'new'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                </Tilt3DCard>
              ))}
            </div>
          )}

          {/* Repeated weaknesses chips */}
          {data && data.repeated_weaknesses.length > 0 && (
            <div className="mt-6 rounded-2xl border border-rose-500/20 bg-rose-500/[0.05] p-5">
              <div className="text-xs font-semibold uppercase tracking-[0.1em] text-rose-300">
                Repeated Weaknesses Across Attempts
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {data.repeated_weaknesses.map((w) => (
                  <span
                    key={w}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-200"
                  >
                    {w}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Sessions Table */}
          <div className="glass-panel mt-6 overflow-hidden rounded-3xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.07] bg-white/[0.02] text-[11px] uppercase tracking-[0.08em] text-slate-400">
                    <th className="py-3.5 pl-6 pr-4 font-medium">Assessment</th>
                    <th className="py-3.5 px-4 font-medium">Mode</th>
                    <th className="py-3.5 px-4 font-medium">Score</th>
                    <th className="py-3.5 px-4 font-medium">Date</th>
                    <th className="py-3.5 pl-4 pr-6 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-4 pl-6 pr-4">
                        <div className="font-semibold text-white">{item.target_label}</div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {item.total_questions} questions · {item.initial_difficulty}
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                          {item.mode}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        {item.status === 'completed' && item.overall_score !== null ? (
                          <span className="font-mono text-sm font-bold text-white">
                            {Math.round(item.overall_score)}%
                          </span>
                        ) : (
                          <span className="rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] text-amber-300">
                            In Progress
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 font-mono text-slate-400">
                        {new Date(item.completed_at || item.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-4 pl-4 pr-6">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={
                              item.status === 'completed'
                                ? `/results/${item.id}`
                                : `/assessment/${item.id}`
                            }
                            className="btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                          >
                            {item.status === 'completed' ? 'Report' : 'Resume'}
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                          <Link
                            to={`/configure/${item.mode}?target=${encodeURIComponent(item.target_label)}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-xs text-slate-300 hover:border-indigo-400/40 hover:text-white transition-colors"
                            title="Retake assessment"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="rounded-lg border border-white/[0.08] p-1.5 text-slate-500 hover:border-rose-500/40 hover:text-rose-400 transition-colors"
                            title="Delete record"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
