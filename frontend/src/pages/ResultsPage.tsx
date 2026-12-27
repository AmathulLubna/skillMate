import { useEffect, useRef, useState } from 'react'
import { useLocation, useParams, Link } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  FileDown,
  Flag,
  Info,
  RotateCw,
  Route,
  Target,
  X,
} from 'lucide-react'
import { api } from '../lib/api'
import { isAdaptive, isPractice, practice, sampleReport } from '../lib/practice'
import { Back, Code, dateText, Loader, message, Missing, modeOf, Segments } from '../components/Common'
import type { ConceptMetric, DiagnosticReport, QuestionReviewItem } from '../lib/types'
import summit from '../art/distance.webp'
import './report.css'
import { Retry } from '../components/Retry'

const match = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const bands = { weak: 'Revisit', partial: 'Developing', strong: 'Strong', not_tested: 'Untested' }

export function ResultsPage() {
  const { id = '' } = useParams()
  const { state } = useLocation()
  const [report, set] = useState<DiagnosticReport | undefined>(
    id === 'practice-sample'
      ? sampleReport
      : state?.report?.assessment_id === id
        ? state.report
        : undefined,
  )
  const [error, setError] = useState('')
  useEffect(() => {
    if (report) return
    let active = true
    const service = isPractice(id) ? practice : api
    service
      .getReport(id)
      .then((r) => {
        if (active) set(r)
      })
      .catch((e) => {
        if (active) setError(message(e))
      })
    return () => {
      active = false
    }
  }, [id, report])
  if (error) return <Missing error={error} />
  if (!report) return <Loader text="Opening your report…" />
  return <Report r={report} />
}

function Radar({ data }: { data: ConceptMetric[] }) {
  const [active, setActive] = useState(0)
  const point = (i: number, n: number) => [
    130 + n * Math.sin((2 * Math.PI * i) / data.length),
    130 - n * Math.cos((2 * Math.PI * i) / data.length),
  ]
  const shape = (level?: number) =>
    data.map((m, i) => point(i, level ?? m.score ?? 0).join(',')).join(' ')
  return (
    <div className="radar">
      <svg viewBox="0 0 260 260" aria-hidden="true">
        {[25, 50, 75, 100].map((n) => (
          <polygon key={n} points={shape(n)} stroke="#d0dced" strokeWidth={1} fill="none" />
        ))}
        {data.map((m, i) => {
          const [x, y] = point(i, 100)
          return <path key={i} d={'M130 130 L' + x + ' ' + y} stroke="#d0dced" strokeWidth={1} />
        })}
        <polygon
          points={shape()}
          fill="#254bea22"
          stroke="var(--blue)"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        {data.map((m, i) => {
          const [x, y] = point(i, m.score ?? 0),
            [a, b] = point(i, 118)
          return (
            <g key={i} onPointerEnter={() => setActive(i)}>
              <circle
                cx={x}
                cy={y}
                r={i === active ? 5 : 3.5}
                fill={i === active ? '#f6752b' : 'var(--blue)'}
              />
              <text
                x={a}
                y={b}
                fill="var(--ink)"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="13"
              >
                {i + 1}
              </text>
            </g>
          )
        })}
      </svg>
      <div>
        {data.map((m, i) => (
          <button
            key={i}
            aria-pressed={active === i}
            onClick={() => setActive(i)}
            onFocus={() => setActive(i)}
          >
            <span>
              {i + 1}. {m.concept}
            </span>
            <b>{m.score}%</b>
          </button>
        ))}
      </div>
    </div>
  )
}

function Review({ q, number }: { q: QuestionReviewItem; number: number }) {
  return (
    <div className="evidence">
      <div className="between">
        <b>Question {number}</b>
        <span className="meta">
          {q.difficulty} · {q.answered ? q.score + '%' : 'Skipped'}
        </span>
      </div>
      <h4>{q.prompt}</h4>
      {q.code_snippet && <Code text={q.code_snippet} />}
      {q.question_type === 'short_answer' ? (
        <div className="response">
          <b>Your answer</b>
          <p>{q.short_answer_text || 'Skipped'}</p>
        </div>
      ) : (
        <div className="solution">
          {q.options.map((o) => {
            const chosen = q.selected_option_ids.includes(o.id)
            const correct = q.correct_option_ids.includes(o.id)
            return (
              <div key={o.id} className={correct ? 'correct' : chosen ? 'incorrect' : ''}>
                {correct ? <Check /> : chosen ? <X /> : <span className="bullet" />}
                <span>{o.text}</span>
                <small>
                  {chosen
                    ? correct
                      ? 'Your answer · Correct'
                      : 'Your answer'
                    : correct
                      ? 'Correct'
                      : ''}
                </small>
              </div>
            )
          })}
        </div>
      )}
      {q.feedback && q.question_type === 'short_answer' && <p>{q.feedback}</p>}
      {q.rubric_breakdown?.map((item, i) => (
        <p key={i}>
          <b>
            {item.criterion} · {item.score}
          </b>{' '}
          {item.comment}
        </p>
      ))}
      {q.misconception && (
        <p>
          <b>Watch for</b> · {q.misconception}
        </p>
      )}
      <p>{q.explanation}</p>
    </div>
  )
}

function PathReview({
  questions,
  review,
}: {
  questions: QuestionReviewItem[]
  review: (i: number) => void
}) {
  const [chosen, setChosen] = useState(0)
  if (questions.length < 2) return null
  const item = questions[chosen]
  const levels = { beginner: 76, intermediate: 47, advanced: 18 }
  const x = (i: number) => (100 * (i + 0.5)) / questions.length
  const points = questions.map((q, i) => x(i) + ',' + levels[q.difficulty]).join(' ')
  return (
    <div className="path-review">
      <div className="plot-viewport">
        <div className="plot-labels">
          <span>Advanced</span>
          <span>Intermediate</span>
          <span>Beginner</span>
        </div>
        <div className="plot" style={{ minWidth: questions.length * 48 }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" fill="none">
            {Object.values(levels).map((y) => (
              <line
                key={y}
                x1="0"
                y1={y}
                x2="100"
                y2={y}
                stroke="#c7d5ef"
                strokeDasharray="5 5"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <polyline
              points={points}
              stroke="var(--blue)"
              strokeLinejoin="round"
              strokeWidth={2.5}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {questions.map((q, i) => (
            <button
              key={q.question_id}
              aria-label={'Question ' + (i + 1) + ', ' + q.concept + ', ' + q.difficulty}
              aria-pressed={chosen === i}
              onClick={() => setChosen(i)}
              style={{ top: levels[q.difficulty] + '%', left: x(i) + '%' }}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>
      <div className="plot-detail between">
        <div aria-live="polite">
          <b>
            {chosen + 1}. {item.concept}
          </b>
          <p>
            {item.difficulty} · {item.answered ? item.score + '% on this question' : 'Skipped'}
          </p>
        </div>
        <button className="plain" onClick={() => review(chosen)}>
          View answer <ArrowRight />
        </button>
      </div>
    </div>
  )
}

function Report({ r }: { r: DiagnosticReport }) {
  const local = isPractice(r.assessment_id)
  const sample = r.assessment_id === 'practice-sample'
  const [tab, setTab] = useState('Concepts')
  const [chart, setChart] = useState('List')
  const [filter, setFilter] = useState('All')
  const metrics = r.concept_metrics.slice().sort((a, b) => (a.score ?? 101) - (b.score ?? 101))
  const graded = metrics.filter((m) => m.score !== null)
  const [selected, setSelected] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<number | null>(null)
  const [printing, setPrinting] = useState(false)
  const tabs = [
    'Concepts',
    'Practice plan',
    'Answers',
    ...(r.agent_trace.length ? ['Decision log'] : []),
  ]
  const retake =
    '/configure/' +
    r.mode +
    '?target=' +
    encodeURIComponent(r.target_label) +
    (local ? (isAdaptive(r.assessment_id) ? '&local=1' : '&quick=1') : '')
  const section = useRef<HTMLDivElement>(null)
  function show(next: string, concept?: string) {
    setSelected(concept ?? null)
    setTab(next)
    setChart('List')
    requestAnimationFrame(() => {
      section.current?.scrollIntoView({ block: 'start' })
      if (concept) document.querySelector<HTMLButtonElement>('.metric[aria-expanded=true]')?.focus()
    })
  }
  useEffect(() => {
    const reset = () => setPrinting(false)
    window.addEventListener('afterprint', reset)
    return () => window.removeEventListener('afterprint', reset)
  }, [])
  const reviews = r.question_reviews
    .map((q, i) => ({ q, i }))
    .filter(
      ({ q }) =>
        printing ||
        filter === 'All' ||
        (filter === 'Missed' ? q.answered && !q.is_correct : !q.answered),
    )
  return (
    <div className="wrap report section">
      <div className="between tools">
        <Back to={sample ? '/' : '/history'}>{sample ? 'Home' : 'My progress'}</Back>
        <button
          className="plain"
          onClick={() => {
            setPrinting(true)
            setTimeout(() => window.print(), 80)
          }}
        >
          <FileDown />
          Print / Save PDF
        </button>
      </div>
      <div className="report-head">
        <div>
          <h1>
            {r.target_label} {sample ? 'sample report' : 'report'}
          </h1>
          <p>
            {sample ? (
              'Illustrative answers · Not saved to your progress'
            ) : (
              <>
                {r.student_name && r.student_name + ' · '}
                {modeOf(r.assessment_id, r.mode)} · {dateText(r.completed_at)}
              </>
            )}
          </p>
        </div>
        <Link className="btn primary" to={sample ? '/configure/skill?target=Python' : retake}>
          {sample ? (
            <>
              Try Python <ArrowRight />
            </>
          ) : (
            <>
              <RotateCw />
              Retake
            </>
          )}
        </Link>
      </div>
      <section className="outcome" style={{ '--summit': 'url(' + summit + ')' } as React.CSSProperties}>
        <div className="score">
          <strong>{r.answered_count ? r.overall_score + '%' : '—'}</strong>
          <span>{r.answered_count ? 'Weighted score' : 'No score'}</span>
          <span>
            {r.answered_count} of {r.total_questions} answered
          </span>
        </div>
        <div className="outlook">
          <h2>{r.readiness_label}</h2>
          <p>{r.executive_summary}</p>
          <div className="outlook-actions">
            <Retry items={r.question_reviews} />
            {r.recommendations.length > 0 && (
              <button className="plain" onClick={() => show('Practice plan')}>
                See practice plan <ArrowRight />
              </button>
            )}
          </div>
        </div>
      </section>
      <details className="method" open={printing || undefined}>
        <summary>
          <Info />
          How scoring works
        </summary>
        <p>{r.scoring_methodology}</p>
      </details>
      <div ref={section} className="report-body">
        <div className="report-tabs" role="group" aria-label="Report sections">
          {tabs.map((t) => (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => {
                setSelected(null)
                setTab(t)
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {(tab === 'Concepts' || printing) && (
          <section className="breakdown">
            <div className="between">
              <h2>Concept breakdown</h2>
              {graded.length >= 3 && (
                <Segments
                  label="Chart view"
                  values={['List', 'Radar']}
                  value={chart}
                  onChange={setChart}
                />
              )}
            </div>
            <p className="caption">
              Open a concept to review your answers. A single question gives an early signal.
            </p>
            {chart === 'Radar' && !printing && (
              <>
                <Radar data={graded} />
                <p className="caption">Only tested concepts appear on the chart.</p>
              </>
            )}
            {metrics.map((m, j) => {
              const open = selected === m.concept && !printing
              const items = r.question_reviews
                .map((q, i) => ({ q, i }))
                .filter(({ q }) => match(q.concept, m.concept))
              const rec = r.recommendations.find((v) => match(v.concept, m.concept))
              return (
                <div className={'concept ' + m.mastery_level} key={j}>
                  <button
                    className="metric"
                    aria-expanded={open}
                    onClick={() => setSelected(open ? null : m.concept)}
                  >
                    <span>
                      <b>{m.concept}</b>
                      <small>
                        {m.questions_tested === 0
                          ? 'No answers'
                          : m.questions_tested === 1
                            ? '1 question · Early signal'
                            : m.questions_tested + ' questions'}
                      </small>
                    </span>
                    <span className="bar">
                      <i style={{ width: (m.score ?? 0) + '%' }} />
                    </span>
                    <b>{m.score === null ? '—' : m.score + '%'}</b>
                    <span className="rating">{bands[m.mastery_level]}</span>
                    <ChevronDown />
                  </button>
                  {open && (
                    <div className="detail">
                      {!items.length && <p>{m.note}</p>}
                      {items.map(({ q, i }) => (
                        <Review key={q.question_id} q={q} number={i + 1} />
                      ))}
                      {rec && (
                        <div className="exercise">
                          <h3>
                            <Target /> Try this next
                          </h3>
                          <p>{rec.practice_idea}</p>
                          {!local && (
                            <Link
                              className="plain"
                              to={
                                '/configure/skill?target=' +
                                encodeURIComponent((m.skill_name + ' · ' + m.concept).slice(0, 160))
                              }
                            >
                              Test this concept <ArrowRight />
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        )}
        {(tab === 'Practice plan' || printing) && (
          <section>
            <h2>What to practice next</h2>
            {!r.recommendations.length && (
              <p className="caption">Complete more questions to get a practice recommendation.</p>
            )}
            {r.recommendations.map((rec, i) => (
              <article className="task" key={i}>
                <div className="task-index">{i + 1}</div>
                <div>
                  <div className="meta">
                    {rec.concept} · {rec.priority} priority
                  </div>
                  <h3>{rec.action}</h3>
                  <p>{rec.why_it_matters}</p>
                  <div className="exercise">
                    <b>Practice exercise</b>
                    <p>{rec.practice_idea}</p>
                  </div>
                  {r.concept_metrics.some((m) => m.concept === rec.concept) && (
                    <button className="plain" onClick={() => show('Concepts', rec.concept)}>
                      Review evidence <ChevronRight />
                    </button>
                  )}
                </div>
              </article>
            ))}
            {!!r.misconceptions.length && (
              <div className="extra">
                <h2>Misconceptions to check</h2>
                {r.misconceptions.map((m, i) => (
                  <article key={i}>
                    <h3>{m.misconception}</h3>
                    <p>{m.evidence}</p>
                    <p>
                      <b>Correction</b> · {m.correction}
                    </p>
                  </article>
                ))}
              </div>
            )}
            {!local && !!r.knowledge_gaps.length && (
              <details open={printing || undefined}>
                <summary>Other findings</summary>
                <ul>
                  {r.knowledge_gaps.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        )}
        {(tab === 'Answers' || printing) && (
          <section>
            <div className="between">
              <h2>Answer review</h2>
              <Segments
                label="Filter answers"
                values={['All', 'Missed', 'Skipped']}
                value={filter}
                onChange={setFilter}
              />
            </div>
            {reviews.length === 0 && <p className="caption">No questions match this filter.</p>}
            {reviews.map(({ q, i }) => (
              <div className="answer-row" key={q.question_id}>
                <button
                  className="between"
                  aria-expanded={expanded === i}
                  onClick={() => setExpanded(expanded === i ? null : i)}
                >
                  {q.is_correct ? (
                    <CircleCheck className="good" />
                  ) : q.answered ? (
                    <X className="bad" />
                  ) : (
                    <Flag />
                  )}
                  <b>
                    {i + 1}. {q.concept}
                  </b>
                  <span>{q.answered ? q.score + '%' : 'Skipped'}</span>
                  <ChevronDown />
                </button>
                {(printing || expanded === i) && <Review q={q} number={i + 1} />}
              </div>
            ))}
          </section>
        )}
        {tab === 'Decision log' && (
          <section>
            <h2>
              <Route /> How the path changed
            </h2>
            <p className="caption">
              {local
                ? 'Rule-based choices made on this device.'
                : 'Recorded steps from the LangGraph workflow.'}{' '}
              Each entry reflects the decision at that point in the assessment.
            </p>
            <PathReview
              questions={r.question_reviews}
              review={(i) => {
                setFilter('All')
                setExpanded(i)
                setTab('Answers')
                requestAnimationFrame(() => {
                  const row = document.querySelector<HTMLButtonElement>(
                    '.answer-row button[aria-expanded=true]',
                  )
                  row?.focus({ preventScroll: true })
                  row?.scrollIntoView({ block: 'start' })
                })
              }}
            />
            <ol className="log">
              {r.agent_trace.map((v, i) => (
                <li key={i}>
                  <h3>{local ? v.step : v.node.replace(/_/g, ' ')}</h3>
                  <p>{v.detail}</p>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
      <div className="between report-end">
        <Link className="plain" to="/history">
          My progress <ChevronRight />
        </Link>
        <Link className="btn secondary" to="/select">
          New assessment <ArrowRight />
        </Link>
      </div>
    </div>
  )
}
