import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Flag,
  List,
  LoaderCircle,
  LogOut,
  Route,
  Send,
} from 'lucide-react'
import { Alert, Code, Dialog, Loader, Logo, message, Missing, modeOf } from '../components/Common'
import { api } from '../lib/api'
import { isAdaptive, isPractice, practice } from '../lib/practice'
import type { AssessmentSession, PublicAnswerState, PublicQuestion } from '../lib/types'
import './exam.css'

type Answer = { selected_option_ids: string[]; short_answer_text: string; flagged: boolean }
const blank: Answer = { selected_option_ids: [], short_answer_text: '', flagged: false }
function answered(a?: Answer | PublicAnswerState) {
  return !!(a?.selected_option_ids.length || a?.short_answer_text?.trim())
}
const rationale: Record<string, string> = {
  cover_next: 'The agent is checking another concept to broaden coverage.',
  reinforce_prereq: 'The agent is checking a prerequisite before moving on.',
  probe_weakness: 'The agent chose a second example to check your understanding.',
  step_up_challenge: 'The agent is testing how you apply this idea to a harder problem.',
}
function remaining(s: AssessmentSession) {
  if (!s.timer_minutes) return null
  return Math.max(
    0,
    Math.ceil((Date.parse(s.created_at) + s.timer_minutes * 60000 - Date.now()) / 1000),
  )
}
const time = (t: number) =>
  [Math.floor(t / 60), t % 60].map((n) => String(n).padStart(2, '0')).join(':')

export function AssessmentPage() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const [session, setSession] = useState<AssessmentSession>()
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    const service = isPractice(id) ? practice : api
    service
      .getAssessment(id)
      .then((s) => {
        if (!active) return
        if (s.status === 'completed') nav('/results/' + id, { replace: true })
        else if (!s.questions.length) setError('The first question is missing. Try a new assessment.')
        else setSession(s)
      })
      .catch((e) => {
        if (active) setError(message(e))
      })
    return () => {
      active = false
    }
  }, [id, nav])
  if (error) return <Missing error={error} />
  if (!session) return <Loader text="Loading your questions…" />
  return <Exam session={session} />
}

function Exam({ session: s }: { session: AssessmentSession }) {
  const nav = useNavigate()
  const local = isPractice(s.id)
  const service = local ? practice : api
  const adaptive = !local || isAdaptive(s.id)
  const [questions, setQuestions] = useState(s.questions)
  const [index, setIndex] = useState(() => {
    const unfinished = s.questions.findIndex((q) => !s.answers[q.id])
    return unfinished < 0 ? s.questions.length - 1 : unfinished
  })
  const [answers, setAnswers] = useState<Record<string, Answer>>(() =>
    Object.fromEntries(
      Object.entries(s.answers).map(([k, a]) => [
        k,
        {
          selected_option_ids: a.selected_option_ids,
          short_answer_text: a.short_answer_text || '',
          flagged: a.flagged,
        },
      ]),
    ),
  )
  const [modal, setModal] = useState<'map' | 'finish' | 'exit' | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [saving, setSaving] = useState(false)
  const [shortcuts, setShortcuts] = useState(true)
  const [seconds, setSeconds] = useState(() => remaining(s))
  const expired = seconds === 0
  const auto = useRef(false)
  const prompt = useRef<HTMLHeadingElement>(null)
  const sync = useRef<Promise<void>>(Promise.resolve())
  const dirty = useRef<{ id: string; value: Answer } | null>(null)
  const debounce = useRef<number>()
  const current = questions[index]
  const answer = answers[current.id] || blank
  const last = index + 1 === s.total_questions
  const total = questions.filter((q) => answered(answers[q.id])).length
  const flags = questions.filter((q) => answers[q.id]?.flagged).length
  const readOnly = !!busy || expired
  const changesPending = saving || !!dirty.current
  const handleError = (e: unknown) => {
    setBusy('')
    setError(message(e))
  }
  function save() {
    window.clearTimeout(debounce.current)
    const item = dirty.current
    if (!item) return sync.current
    setSaving(true)
    const task = sync.current
      .catch(() => {})
      .then(async () => {
        // Ignore superseded keystrokes. A new question only opens after this one is saved.
        if (item !== dirty.current) return
        await service.saveAnswer(s.id, { question_id: item.id, ...item.value })
        if (item === dirty.current) dirty.current = null
      })
    sync.current = task
    task.then(
      () => {
        if (task === sync.current) setSaving(false)
      },
      (e) => {
        if (task === sync.current) {
          setSaving(false)
          setError(message(e))
        }
      },
    )
    return task
  }
  function update(patch: Partial<Answer>, delay = false) {
    if (readOnly) return
    const value = { ...answer, ...patch }
    setAnswers((a) => ({ ...a, [current.id]: value }))
    setError('')
    dirty.current = { id: current.id, value }
    window.clearTimeout(debounce.current)
    if (delay) debounce.current = window.setTimeout(save, 380)
    else void save()
  }
  const select = (id: string) => {
    const ids = answer.selected_option_ids
    const next =
      current.question_type === 'mcq'
        ? [id]
        : ids.includes(id)
          ? ids.filter((v) => v !== id)
          : [...ids, id]
    update({ selected_option_ids: next })
  }
  async function go(to: number) {
    if (readOnly) return
    setModal(null)
    setError('')
    setBusy('Saving…')
    try {
      await save()
      if (to === s.total_questions) {
        setBusy('')
        setModal('finish')
        return
      }
      if (to === questions.length) {
        setBusy('Choosing a follow-up…')
        const res = await service.nextQuestion(s.id, { current_question_id: current.id, ...answer })
        if (!res.question) {
          setBusy('')
          setModal('finish')
          return
        }
        const next: PublicQuestion = { ...res.question }
        const info = rationale[res.adaptive_action || '']
        if (!local && info) next.adaptive_reason = info + ' ' + next.adaptive_reason
        setQuestions((list) => [...list, next])
      }
      setIndex(to)
      setBusy('')
    } catch (e) {
      handleError(e)
    }
  }
  async function finish(exit = false) {
    if (busy) return
    setModal(null)
    setError('')
    setBusy(exit ? 'Saving your place…' : 'Preparing your report…')
    try {
      await save()
      if (exit) {
        nav('/history', { replace: true })
        return
      }
      const report = await service.submitAssessment(s.id)
      nav('/results/' + s.id, { replace: true, state: { report } })
    } catch (e) {
      handleError(e)
    }
  }
  useEffect(() => {
    if (seconds === null) return
    const timer = window.setInterval(() => setSeconds(remaining(s)), 500)
    return () => window.clearInterval(timer)
  }, [s, seconds === null])
  useEffect(() => {
    if (expired && !busy && !auto.current) {
      auto.current = true
      void finish()
    }
  }, [expired, busy])
  useEffect(() => {
    prompt.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [index])
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      if (dirty.current) void save()
    }
  }, [])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        !shortcuts ||
        modal ||
        readOnly ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.repeat ||
        e.target instanceof HTMLTextAreaElement
      )
        return
      const option = current.options[Number(e.key) - 1]
      if (option) {
        e.preventDefault()
        select(option.id)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const map = (
    <div className="question-map">
      {Array.from({ length: s.total_questions }, (_, i) => {
        const q = questions[i],
          marked = q && answers[q.id]?.flagged,
          done = q && answered(answers[q.id])
        return (
          <button
            type="button"
            key={i}
            disabled={!q || readOnly}
            aria-current={i === index ? 'step' : undefined}
            aria-label={
              'Question ' +
              (i + 1) +
              (!q ? ', upcoming' : done ? ', answered' : ', unanswered') +
              (marked ? ', flagged' : '')
            }
            className={done ? 'done' : ''}
            onClick={() => go(i)}
          >
            {i + 1}
            {marked && <Flag />}
          </button>
        )
      })}
    </div>
  )
  return (
    <div className="exam">
      <div className="exam-bar">
        <div className="wrap between">
          <Logo />
          <span className="sync" role="status">
            {error && changesPending ? (
              'Save pending'
            ) : changesPending ? (
              'Saving…'
            ) : (
              <>
                <CheckCircle2 />
                Saved
              </>
            )}
          </span>
          {seconds !== null && (
            <span className={'timer' + (seconds < 60 ? ' urgent' : '')} role="timer">
              <Clock3 />
              {time(seconds)}
            </span>
          )}
          <button className="plain" disabled={readOnly} onClick={() => setModal('exit')}>
            <LogOut />
            Save & exit
          </button>
        </div>
      </div>
      <div className="wrap exam-body">
        <div className="between exam-title">
          <div>
            <h1>{s.target_label}</h1>
            <p>{modeOf(s.id, s.mode)}</p>
          </div>
          <button
            className="btn secondary mobile-map"
            onClick={() => setModal('map')}
            disabled={readOnly}
          >
            <List />
            Questions
          </button>
        </div>
        <div className="exam-grid">
          <section className="sheet question">
            <div className="between question-count">
              <b>
                Question {index + 1} <span>of {s.total_questions}</span>
              </b>
              <button
                className="plain"
                aria-pressed={answer.flagged}
                onClick={() => update({ flagged: !answer.flagged })}
                disabled={readOnly}
              >
                <Flag />
                {answer.flagged ? 'Flagged' : 'Flag for review'}
              </button>
            </div>
            <div className="track">
              <i style={{ width: ((index + 1) / s.total_questions) * 100 + '%' }} />
            </div>
            <div key={current.id} className="paper">
              <h2 ref={prompt} tabIndex={-1} id="prompt">
                {current.prompt}
              </h2>
              {current.code_snippet && <Code text={current.code_snippet} />}
              {current.question_type === 'short_answer' ? (
                <label className="written">
                  Your answer
                  <textarea
                    value={answer.short_answer_text}
                    rows={6}
                    maxLength={4000}
                    disabled={readOnly}
                    onChange={(e) => update({ short_answer_text: e.target.value }, true)}
                    placeholder="Explain your reasoning…"
                  />
                </label>
              ) : (
                <fieldset aria-labelledby="prompt" className="answers" disabled={readOnly}>
                  <legend>
                    {current.question_type === 'mcq' ? 'Choose one answer' : 'Select all that apply'}
                  </legend>
                  {current.options.map((o, i) => (
                    <label key={o.id}>
                      <input
                        type={current.question_type === 'mcq' ? 'radio' : 'checkbox'}
                        name="answer"
                        value={o.id}
                        checked={answer.selected_option_ids.includes(o.id)}
                        onChange={() => select(o.id)}
                      />
                      <span>{o.text}</span>
                      {shortcuts && <kbd>{i + 1}</kbd>}
                    </label>
                  ))}
                </fieldset>
              )}
              {adaptive && (
                <details className="reason">
                  <summary>
                    <Route />
                    Why this question?
                  </summary>
                  <p>{current.adaptive_reason}</p>
                </details>
              )}
            </div>
            {error && <Alert>{error}</Alert>}
            {expired && (
              <p className="urgent" role="status">
                Time is up. {busy ? 'Saving your answers…' : 'Retry submission to finish.'}
              </p>
            )}
            <div className="between question-bottom">
              <button
                className="plain"
                disabled={index === 0 || readOnly}
                onClick={() => go(index - 1)}
              >
                <ArrowLeft />
                Back
              </button>
              <button
                className="btn primary"
                disabled={!!busy}
                onClick={() => (expired ? finish() : go(index + 1))}
              >
                {busy ? (
                  <>
                    <LoaderCircle className="spin" />
                    {busy}
                  </>
                ) : expired ? (
                  'Submit now'
                ) : last ? (
                  'Review & submit'
                ) : answered(answer) ? (
                  'Next question'
                ) : (
                  'Skip question'
                )}
                {!busy && <ArrowRight />}
              </button>
            </div>
          </section>
          <aside className="sheet navigator">
            <h2>Question map</h2>
            <p>
              {total} answered · {flags} flagged
            </p>
            {map}
            {adaptive && questions.length < s.total_questions && <p>New questions appear as you go.</p>}
            <label className="toggle">
              <input
                type="checkbox"
                checked={shortcuts}
                onChange={(e) => setShortcuts(e.target.checked)}
              />
              Number shortcuts
            </label>
            {!last && (
              <button className="btn secondary" disabled={readOnly} onClick={() => setModal('finish')}>
                Review & submit
              </button>
            )}
          </aside>
        </div>
        {!last && (
          <button
            className="plain mobile-review"
            disabled={readOnly}
            onClick={() => setModal('finish')}
          >
            Review & submit
          </button>
        )}
      </div>
      {modal && (
        <Dialog
          title={
            modal === 'exit'
              ? 'Save and leave?'
              : modal === 'finish'
                ? 'Ready to submit?'
                : 'Question map'
          }
          onClose={() => setModal(null)}
        >
          {modal === 'exit' ? (
            <>
              <p>
                You can resume from My progress in this browser.
                {seconds !== null ? ' Your timer will keep running.' : ''}
              </p>
              <div className="actions">
                <button className="btn secondary" onClick={() => setModal(null)}>
                  Keep going
                </button>
                <button className="btn primary" onClick={() => finish(true)}>
                  Save & exit
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                {total} of {s.total_questions} answered · {flags} flagged
              </p>
              {map}
              {modal === 'finish' ? (
                <>
                  <p>
                    {total === 0
                      ? 'You have no answers yet. Your report won’t include a score.'
                      : total < s.total_questions
                        ? 'Unanswered questions will stay out of your score. You can’t change answers after submitting.'
                        : 'You can review your answers now. Submitting will lock them.'}
                  </p>
                  <div className="actions">
                    <button className="btn secondary" onClick={() => setModal(null)}>
                      Go back
                    </button>
                    <button className="btn primary" onClick={() => finish()}>
                      Submit <Send />
                    </button>
                  </div>
                </>
              ) : (
                <label className="toggle">
                  <input
                    type="checkbox"
                    checked={shortcuts}
                    onChange={(e) => setShortcuts(e.target.checked)}
                  />
                  Number shortcuts
                </label>
              )}
            </>
          )}
        </Dialog>
      )}
    </div>
  )
}
