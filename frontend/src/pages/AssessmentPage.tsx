import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Flag,
  LayoutGrid,
  Loader2,
  Send,
  Sparkles,
  X,
} from 'lucide-react'
import { api, ApiError } from '../lib/api'
import { Logo } from '../components/Logo'
import { ConfirmModal } from '../components/ConfirmModal'
import { EvaluatingOverlay } from '../components/EvaluatingOverlay'
import { NeuralCore3D } from '../components/NeuralCore3D'
import type { AssessmentSession, PublicQuestion } from '../lib/types'

interface LocalAnswer {
  selected_option_ids: string[]
  short_answer_text: string
  flagged: boolean
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export const AssessmentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const navigate = useNavigate()

  const initialSession = (location.state as { session?: AssessmentSession } | null)?.session ?? null

  const [session, setSession] = useState<AssessmentSession | null>(initialSession)
  const [loading, setLoading] = useState(!initialSession)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const [currentIndex, setCurrentIndex] = useState(0)
  const [answersMap, setAnswersMap] = useState<Record<string, LocalAnswer>>({})
  const [generatingNext, setGeneratingNext] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [showNavDrawer, setShowNavDrawer] = useState(false)
  const [transitionHint, setTransitionHint] = useState<string | null>(null)
  const [adaptiveAction, setAdaptiveAction] = useState<string | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null)
  const autoSubmitTriggered = useRef(false)

  const hydrateAnswers = useCallback((sess: AssessmentSession) => {
    const map: Record<string, LocalAnswer> = {}
    for (const q of sess.questions) {
      const saved = sess.answers[q.id]
      map[q.id] = {
        selected_option_ids: saved?.selected_option_ids || [],
        short_answer_text: saved?.short_answer_text || '',
        flagged: Boolean(saved?.flagged),
      }
    }
    setAnswersMap(map)
  }, [])

  useEffect(() => {
    if (!id) return
    if (initialSession && initialSession.id === id) {
      hydrateAnswers(initialSession)
      if (initialSession.timer_minutes) {
        setRemainingSeconds(initialSession.timer_minutes * 60)
      }
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    api
      .getAssessment(id)
      .then((sess) => {
        if (!active) return
        if (sess.status === 'completed') {
          navigate(`/results/${sess.id}`, { replace: true })
          return
        }
        setSession(sess)
        hydrateAnswers(sess)
        if (sess.timer_minutes) {
          setRemainingSeconds(sess.timer_minutes * 60)
        }
      })
      .catch((err) => {
        if (!active) return
        setLoadError(err instanceof ApiError ? err.message : 'Unable to load assessment.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, initialSession, hydrateAnswers, navigate])

  const currentQuestion: PublicQuestion | undefined = session?.questions[currentIndex]

  const currentAnswer: LocalAnswer = useMemo(() => {
    if (!currentQuestion) {
      return { selected_option_ids: [], short_answer_text: '', flagged: false }
    }
    return (
      answersMap[currentQuestion.id] || {
        selected_option_ids: [],
        short_answer_text: '',
        flagged: false,
      }
    )
  }, [answersMap, currentQuestion])

  const persistCurrentAnswer = useCallback(
    async (questionId: string, ans: LocalAnswer) => {
      if (!session) return
      try {
        await api.saveAnswer(session.id, {
          question_id: questionId,
          selected_option_ids: ans.selected_option_ids,
          short_answer_text: ans.short_answer_text,
          flagged: ans.flagged,
        })
      } catch {
        // Silent background save error; will sync again on Next/Submit
      }
    },
    [session],
  )

  const handleSubmit = useCallback(async () => {
    if (!session) return
    setShowConfirm(false)
    setActionError(null)
    setSubmitting(true)
    try {
      if (currentQuestion) {
        await persistCurrentAnswer(currentQuestion.id, currentAnswer)
      }
      const report = await api.submitAssessment(session.id)
      navigate(`/results/${session.id}`, { state: { report }, replace: true })
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Evaluation failed. Please retry.')
      setSubmitting(false)
    }
  }, [session, currentQuestion, currentAnswer, persistCurrentAnswer, navigate])

  // Optional countdown timer
  useEffect(() => {
    if (remainingSeconds === null || submitting || loading) return
    if (remainingSeconds <= 0) {
      if (!autoSubmitTriggered.current) {
        autoSubmitTriggered.current = true
        handleSubmit()
      }
      return
    }
    const timer = window.setTimeout(() => {
      setRemainingSeconds((prev) => (prev !== null ? Math.max(0, prev - 1) : null))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [remainingSeconds, submitting, loading, handleSubmit])

  const isAnswered = useCallback(
    (q: PublicQuestion): boolean => {
      const a = answersMap[q.id]
      if (!a) return false
      if (q.question_type === 'short_answer') {
        return a.short_answer_text.trim().length > 0
      }
      return a.selected_option_ids.length > 0
    },
    [answersMap],
  )

  const answeredCount = useMemo(
    () => (session ? session.questions.filter(isAnswered).length : 0),
    [session, isAnswered],
  )

  const flaggedCount = useMemo(
    () =>
      session
        ? session.questions.filter((q) => answersMap[q.id]?.flagged).length
        : 0,
    [session, answersMap],
  )

  const updateAnswer = (next: Partial<LocalAnswer>) => {
    if (!currentQuestion) return
    setAnswersMap((prev) => ({
      ...prev,
      [currentQuestion.id]: {
        selected_option_ids: prev[currentQuestion.id]?.selected_option_ids || [],
        short_answer_text: prev[currentQuestion.id]?.short_answer_text || '',
        flagged: prev[currentQuestion.id]?.flagged || false,
        ...next,
      },
    }))
  }

  const handleSelectOption = (optionId: string) => {
    if (!currentQuestion) return
    let updatedIds: string[]
    if (currentQuestion.question_type === 'mcq') {
      updatedIds = [optionId]
    } else {
      const existing = currentAnswer.selected_option_ids
      updatedIds = existing.includes(optionId)
        ? existing.filter((x) => x !== optionId)
        : [...existing, optionId]
    }
    const nextState: LocalAnswer = { ...currentAnswer, selected_option_ids: updatedIds }
    updateAnswer({ selected_option_ids: updatedIds })
    persistCurrentAnswer(currentQuestion.id, nextState)
  }

  const handleToggleFlag = () => {
    if (!currentQuestion) return
    const nextFlagged = !currentAnswer.flagged
    const nextState: LocalAnswer = { ...currentAnswer, flagged: nextFlagged }
    updateAnswer({ flagged: nextFlagged })
    persistCurrentAnswer(currentQuestion.id, nextState)
  }

  const handlePrevious = () => {
    if (!session || currentIndex === 0) return
    if (currentQuestion) {
      persistCurrentAnswer(currentQuestion.id, currentAnswer)
    }
    setCurrentIndex((i) => Math.max(0, i - 1))
    setActionError(null)
  }

  const handleNext = async () => {
    if (!session || !currentQuestion) return
    setActionError(null)

    // If navigating inside already-generated questions
    if (currentIndex < session.questions.length - 1) {
      await persistCurrentAnswer(currentQuestion.id, currentAnswer)
      setCurrentIndex((i) => i + 1)
      return
    }

    // If already reached total planned questions, open submit confirmation
    if (session.questions.length >= session.total_questions) {
      await persistCurrentAnswer(currentQuestion.id, currentAnswer)
      setShowConfirm(true)
      return
    }

    // Otherwise dynamically generate the next adaptive question via LangGraph
    setGeneratingNext(true)
    try {
      const res = await api.nextQuestion(session.id, {
        current_question_id: currentQuestion.id,
        selected_option_ids: currentAnswer.selected_option_ids,
        short_answer_text: currentAnswer.short_answer_text,
        flagged: currentAnswer.flagged,
      })

      if (res.completed_generation || !res.question) {
        setShowConfirm(true)
        return
      }

      setSession((prev) =>
        prev
          ? {
              ...prev,
              current_difficulty: res.current_difficulty,
              questions: [...prev.questions, res.question!],
              agent_trace: res.agent_trace,
            }
          : prev,
      )
      setAnswersMap((prev) => ({
        ...prev,
        [res.question!.id]: {
          selected_option_ids: [],
          short_answer_text: '',
          flagged: false,
        },
      }))
      setTransitionHint(res.adaptive_transition)
      setAdaptiveAction(res.adaptive_action || null)
      setCurrentIndex(session.questions.length)
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Failed to generate next adaptive question.',
      )
    } finally {
      setGeneratingNext(false)
    }
  }

  // Keyboard shortcuts for MCQs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!currentQuestion || generatingNext || submitting || showConfirm) return
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT') return
      if (currentQuestion.question_type !== 'short_answer') {
        const keyMap: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3 }
        if (e.key in keyMap) {
          const opt = currentQuestion.options[keyMap[e.key]]
          if (opt) handleSelectOption(opt.id)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
        <p className="mt-4 text-sm text-slate-400">Loading your adaptive assessment session...</p>
      </div>
    )
  }

  if (loadError || !session || !currentQuestion) {
    return (
      <div className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center p-6 text-center">
        <div className="glass-panel w-full rounded-3xl p-8">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-400" />
          <h1 className="mt-4 font-display text-xl font-bold text-white">Session unavailable</h1>
          <p className="mt-2 text-sm text-slate-400">{loadError || 'Assessment session not found.'}</p>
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

  const progressPct = Math.round(((currentIndex + 1) / session.total_questions) * 100)
  const isLastPlanned = currentIndex === session.total_questions - 1
  const difficultyBadgeClass =
    currentQuestion.difficulty === 'advanced'
      ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
      : currentQuestion.difficulty === 'intermediate'
        ? 'border-indigo-400/30 bg-indigo-500/10 text-indigo-200'
        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'

  const typeLabel =
    currentQuestion.question_type === 'multi_select'
      ? 'Multiple Select'
      : currentQuestion.question_type === 'short_answer'
        ? 'Short Answer'
        : 'Single Choice MCQ'

  return (
    <div className="min-h-screen pb-14">
      {submitting && <EvaluatingOverlay />}

      <ConfirmModal
        open={showConfirm}
        title="Submit for Diagnostic Evaluation?"
        description="Once submitted, our LangGraph agent will finalize all concept scores, detect misconceptions, and generate your detailed diagnostic report."
        answeredCount={answeredCount}
        totalQuestions={session.questions.length}
        flaggedCount={flaggedCount}
        onCancel={() => setShowConfirm(false)}
        onConfirm={handleSubmit}
      />

      {/* Distraction-free exam top bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#06080F]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="shrink-0" title="Return home">
              <Logo compact />
            </Link>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold text-white">
                {session.target_label}
              </div>
              <div className="font-mono text-[11px] text-slate-400">
                Q{currentIndex + 1} of {session.total_questions} · {answeredCount} answered
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {remainingSeconds !== null && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold ${
                  remainingSeconds <= 120
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300 animate-pulse'
                    : 'border-white/10 bg-white/[0.04] text-slate-200'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {formatTimer(remainingSeconds)}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowNavDrawer((v) => !v)}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-slate-200"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Navigator</span>
            </button>

            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              className="btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-white"
            >
              <Send className="h-3 w-3" />
              Submit
            </button>
          </div>
        </div>

        {/* Continuous progress bar */}
        <div className="h-[2px] w-full bg-white/[0.05]">
          <motion.div
            className="h-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400"
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
      </header>

      {/* Main Layout */}
      <div className="mx-auto mt-8 grid max-w-6xl grid-cols-1 gap-6 px-4 sm:px-6 lg:grid-cols-12">
        {/* Question Card */}
        <main className="lg:col-span-9">
          {actionError && (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{actionError}</span>
            </div>
          )}

          {transitionHint && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-cyan-500/20 bg-cyan-500/[0.06] px-3.5 py-2 text-xs text-cyan-200"
            >
              <span className="inline-flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                <span>
                  <strong className="font-semibold">Adaptive shift:</strong> {transitionHint}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setTransitionHint(null)}
                className="text-cyan-300/70 hover:text-cyan-200"
                aria-label="Dismiss hint"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}

          <div className="perspective-1200">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentQuestion.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="glass-panel rounded-3xl p-5 sm:p-7"
              >
              {/* Meta badges */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 font-mono text-[11px] font-semibold text-white">
                    {currentQuestion.concept}
                  </span>
                  <span
                    className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium capitalize ${difficultyBadgeClass}`}
                  >
                    {currentQuestion.difficulty}
                  </span>
                  <span className="rounded-lg border border-white/[0.08] bg-black/30 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                    {typeLabel}
                  </span>
                  {adaptiveAction && adaptiveAction !== 'cover_next' && (
                    <span className="rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-cyan-200">
                      {adaptiveAction === 'probe_weakness'
                        ? 'Targeted Follow-Up'
                        : adaptiveAction === 'reinforce_prereq'
                          ? 'Prerequisite Check'
                          : 'Challenge Step-Up'}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleToggleFlag}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-all ${
                    currentAnswer.flagged
                      ? 'border-amber-400/40 bg-amber-500/15 text-amber-300'
                      : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {currentAnswer.flagged ? 'Flagged' : 'Flag'}
                </button>
              </div>

              {/* Prompt */}
              <h2 className="mt-5 font-display text-lg font-semibold leading-snug text-white sm:text-[21px]">
                {currentQuestion.prompt}
              </h2>

              {currentQuestion.code_snippet && (
                <pre className="mt-4 overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#04060B] px-4 py-3.5 font-mono text-xs leading-relaxed text-cyan-100 sm:text-[13px]">
                  <code>{currentQuestion.code_snippet}</code>
                </pre>
              )}

              {/* Answer Input */}
              <div className="mt-5">
                {currentQuestion.question_type !== 'short_answer' ? (
                  <div className="grid grid-cols-1 gap-2.5">
                    {currentQuestion.question_type === 'multi_select' && (
                      <p className="text-xs font-medium text-cyan-300">
                        Select all options that apply. Partial credit uses net accuracy.
                      </p>
                    )}
                    {currentQuestion.options.map((opt, idx) => {
                      const selected = currentAnswer.selected_option_ids.includes(opt.id)
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectOption(opt.id)}
                          className={`group flex w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left transition-all ${
                            selected
                              ? 'border-indigo-400/65 bg-indigo-500/15 text-white shadow-[0_0_24px_-10px_rgba(99,102,241,0.75)]'
                              : 'border-white/[0.08] bg-white/[0.025] text-slate-200 hover:border-white/20 hover:bg-white/[0.045]'
                          }`}
                        >
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-all ${
                              selected
                                ? 'border-indigo-300 bg-indigo-500 text-white'
                                : 'border-white/15 bg-black/30 text-slate-400 group-hover:text-white'
                            }`}
                          >
                            {selected && currentQuestion.question_type === 'multi_select' ? (
                              <Check className="h-3.5 w-3.5" strokeWidth={3} />
                            ) : (
                              opt.id
                            )}
                          </div>
                          <div className="flex-1 text-sm leading-snug">
                            {opt.text}
                          </div>
                          <span className="hidden font-mono text-[10px] text-slate-600 sm:inline">
                            {idx + 1}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="short-answer"
                      className="mb-2 block text-xs font-medium text-slate-400"
                    >
                      Explain your reasoning clearly (2–5 sentences). Gemini evaluates conceptual accuracy against a rubric.
                    </label>
                    <textarea
                      id="short-answer"
                      rows={6}
                      value={currentAnswer.short_answer_text}
                      onChange={(e) =>
                        updateAnswer({ short_answer_text: e.target.value })
                      }
                      onBlur={() =>
                        persistCurrentAnswer(currentQuestion.id, currentAnswer)
                      }
                      placeholder="Write your technical explanation here..."
                      className="w-full rounded-2xl border border-white/10 bg-[#04060B]/80 p-4 text-sm leading-relaxed text-white placeholder-slate-500 outline-none transition-all focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                      <span>Auto-saved when you advance</span>
                      <span className="font-mono">
                        {
                          currentAnswer.short_answer_text
                            .trim()
                            .split(/\s+/)
                            .filter(Boolean).length
                        }{' '}
                        words
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Adaptive rationale footer */}
              <div className="mt-6 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-[11px] text-slate-400">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
                <span className="leading-snug">{currentQuestion.adaptive_reason}</span>
              </div>

              {/* Navigation Controls */}
              <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5">
                <button
                  type="button"
                  onClick={handlePrevious}
                  disabled={currentIndex === 0 || generatingNext}
                  className="btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-200 disabled:opacity-35"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Previous
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  disabled={generatingNext}
                  className="btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-70"
                >
                  {generatingNext ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Adapting Next Question...
                    </>
                  ) : isLastPlanned ? (
                    <>
                      Review &amp; Submit
                      <Send className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      {currentIndex < session.questions.length - 1
                        ? 'Next Question'
                        : 'Save & Next Adaptive Question'}
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </AnimatePresence>
          </div>
        </main>

        {/* Right Sidebar Navigator */}
        <aside className={`${showNavDrawer ? 'block' : 'hidden'} lg:col-span-3 lg:block`}>
          <div className="glass-panel sticky top-24 rounded-3xl p-5">
            {/* Live 3D Orbital Difficulty Compass */}
            <div className="mb-4 flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-black/25 px-3 py-2.5">
              <NeuralCore3D
                size={52}
                showRings
                speed={
                  session.current_difficulty === 'advanced'
                    ? 1.9
                    : session.current_difficulty === 'beginner'
                      ? 0.7
                      : 1.15
                }
                accent={
                  session.current_difficulty === 'advanced'
                    ? 'rose'
                    : session.current_difficulty === 'beginner'
                      ? 'emerald'
                      : 'cyan'
                }
              />
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                  Adaptive State
                </div>
                <div className="truncate font-display text-xs font-bold capitalize text-white">
                  {session.current_difficulty} Tier
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white">Question Map</h3>
              <span className="font-mono text-[11px] text-slate-400">
                {answeredCount}/{session.total_questions}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-5 gap-2">
              {Array.from({ length: session.total_questions }).map((_, idx) => {
                const q = session.questions[idx]
                const isCurrent = idx === currentIndex
                const answered = q ? isAnswered(q) : false
                const flagged = q ? Boolean(answersMap[q.id]?.flagged) : false
                const generated = Boolean(q)

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!generated || generatingNext}
                    onClick={() => {
                      if (q && currentQuestion) {
                        persistCurrentAnswer(currentQuestion.id, currentAnswer)
                        setCurrentIndex(idx)
                        setShowNavDrawer(false)
                      }
                    }}
                    className={`relative flex h-10 items-center justify-center rounded-xl border font-mono text-xs font-semibold transition-all ${
                      isCurrent
                        ? 'border-cyan-400 bg-cyan-500/20 text-white shadow-[0_0_16px_-4px_rgba(34,211,238,0.6)]'
                        : answered
                          ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
                          : generated
                            ? 'border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25'
                            : 'border-dashed border-white/[0.07] bg-transparent text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    {idx + 1}
                    {flagged && (
                      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-400" />
                    )}
                  </button>
                )
              })}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-white/[0.06] pt-4 text-[11px] text-slate-400">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded bg-emerald-500/40 border border-emerald-400/50" />
                Answered
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded bg-cyan-500/40 border border-cyan-400" />
                Current
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                Flagged for review
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded border border-dashed border-white/20" />
                Upcoming adaptive slot
              </div>
            </div>

            <div className="mt-5 border-t border-white/[0.06] pt-4">
              <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-400">
                Blueprint Concepts
              </div>
              <div className="mt-2.5 space-y-1.5">
                {session.concept_blueprint.map((c) => {
                  const tested = session.questions.some((q) => q.concept === c.concept)
                  return (
                    <div
                      key={c.concept}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span
                        className={`truncate ${
                          tested ? 'text-slate-200' : 'text-slate-500'
                        }`}
                      >
                        {c.concept}
                      </span>
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          tested ? 'bg-indigo-400' : 'bg-white/10'
                        }`}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
