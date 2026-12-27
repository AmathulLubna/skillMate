import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'

type BranchKey = 'mistake' | 'correct'

interface Specimen {
  id: string
  tab: string
  index: string
  skill: string
  concept: string
  difficulty: string
  prompt: string
  code: string
  branches: Record<
    BranchKey,
    {
      label: string
      answer: string
      routeLabel: string
      stepTo: string
      explanation: string
      followUpConcept: string
      followUp: string
      elevation: string
      verdict: string
      note: string
    }
  >
}

const SPECIMENS: Specimen[] = [
  {
    id: 'python',
    tab: 'Python · Aliasing',
    index: '01',
    skill: 'Python',
    concept: 'Mutable references',
    difficulty: 'Beginner',
    prompt: 'After changing b[0], what does print(a[0]) output?',
    code: 'a = [1, 2, 3]\nb = a\nb[0] = 9\nprint(a[0])',
    branches: {
      mistake: {
        label: 'If you pick 1',
        answer: '“1 — because b is a separate copy.”',
        routeLabel: 'Hold & verify prerequisite',
        stepTo: 'Beginner · Object references',
        explanation:
          'Assignment binds a second name to the same list in memory. Instead of moving ahead to slicing or comprehensions, the agent pauses to check reference sharing.',
        followUpConcept: 'Next prompt · Reference vs. copy',
        followUp: 'With b = a.copy(), does setting b[0] = 9 still change a[0]?',
        elevation: 'M0 64 L78 52 L148 56 L236 66 L320 62',
        verdict: 'Prerequisite check',
        note: 'LangGraph routes down to repair the mental model before raising weight.',
      },
      correct: {
        label: 'If you pick 9',
        answer: '“9 — a and b point to the same list.”',
        routeLabel: 'Advance to higher weight',
        stepTo: 'Intermediate · 1.25× weight',
        explanation:
          'The core reference rule holds. The agent steps up to nested containers, where a shallow copy still shares inner list objects.',
        followUpConcept: 'Next prompt · Shallow vs. deep copy',
        followUp: 'Why does mutating copy[0][0] change the original nested list after .copy()?',
        elevation: 'M0 72 L78 56 L148 44 L236 28 L320 14',
        verdict: 'Difficulty raised',
        note: 'LangGraph steps upward to probe edge cases with stronger evidence weight.',
      },
    },
  },
  {
    id: 'sql',
    tab: 'SQL · Outer joins',
    index: '02',
    skill: 'SQL',
    concept: 'LEFT JOIN & WHERE',
    difficulty: 'Intermediate',
    prompt: 'What happens to users with zero orders when status is filtered in WHERE?',
    code: "SELECT u.name, o.total\nFROM users u\nLEFT JOIN orders o ON o.user_id = u.id\nWHERE o.status = 'paid';",
    branches: {
      mistake: {
        label: 'If you say kept',
        answer: '“Users with no orders remain with NULL total.”',
        routeLabel: 'Hold & verify prerequisite',
        stepTo: 'Beginner · NULL filtering',
        explanation:
          'WHERE runs after the join and discards rows where o.status is NULL, silently collapsing the LEFT JOIN into an INNER JOIN.',
        followUpConcept: 'Next prompt · ON vs. WHERE',
        followUp: "Move o.status = 'paid' into the ON clause. Which rows appear now?",
        elevation: 'M0 64 L78 52 L148 56 L236 66 L320 62',
        verdict: 'Prerequisite check',
        note: 'LangGraph isolates join-clause order before testing grouped aggregates.',
      },
      correct: {
        label: 'If you say dropped',
        answer: '“Unmatched users are removed — acts like INNER JOIN.”',
        routeLabel: 'Advance to higher weight',
        stepTo: 'Advanced · 1.5× weight',
        explanation:
          'Execution order is solid. The agent moves on to aggregation traps where COUNT(*) and COUNT(o.id) disagree on zero-order rows.',
        followUpConcept: 'Next prompt · Counting unmatched rows',
        followUp: 'Which expression returns 0 instead of 1 for a user with no matching orders?',
        elevation: 'M0 72 L78 56 L148 44 L236 28 L320 14',
        verdict: 'Difficulty raised',
        note: 'LangGraph moves up to a multi-clause analytical question.',
      },
    },
  },
  {
    id: 'react',
    tab: 'React · State',
    index: '03',
    skill: 'React',
    concept: 'Render snapshots',
    difficulty: 'Intermediate',
    prompt: 'Starting at 0, what number renders after bump() runs once?',
    code: 'function bump() {\n  setCount(count + 1)\n  setCount(count + 1)\n}',
    branches: {
      mistake: {
        label: 'If you pick 2',
        answer: '“2 — each setter increments the previous result.”',
        routeLabel: 'Hold & verify prerequisite',
        stepTo: 'Beginner · Render snapshots',
        explanation:
          'Inside a single render, count stays frozen at 0. Both calls enqueue setCount(1) rather than chaining off each other.',
        followUpConcept: 'Next prompt · Functional updater',
        followUp: 'How do you rewrite both calls so each reads the latest queued state?',
        elevation: 'M0 64 L78 52 L148 56 L236 66 L320 62',
        verdict: 'Prerequisite check',
        note: 'LangGraph checks snapshot semantics before asking about effect closures.',
      },
      correct: {
        label: 'If you pick 1',
        answer: '“1 — both calls read count = 0 from this render.”',
        routeLabel: 'Advance to higher weight',
        stepTo: 'Advanced · 1.5× weight',
        explanation:
          'The snapshot model is clear. Next, the agent tests how that same rule causes stale reads inside timers and effects.',
        followUpConcept: 'Next prompt · Stale closures',
        followUp: 'Why can setInterval inside useEffect(..., []) keep logging the initial count?',
        elevation: 'M0 72 L78 56 L148 44 L236 28 L320 14',
        verdict: 'Difficulty raised',
        note: 'LangGraph escalates to closure lifetime inside effects.',
      },
    },
  },
]

export function FieldNote() {
  const [idx, setIdx] = useState(0)
  const [branch, setBranch] = useState<BranchKey>('mistake')
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  const item = SPECIMENS[idx]
  const current = item.branches[branch]
  const isUp = branch === 'correct'
  const strokeColor = isUp ? '#264bdf' : '#d95b16'
  const endY = isUp ? 14 : 62

  function handleTabKey(e: React.KeyboardEvent<HTMLButtonElement>, i: number) {
    let next = i
    if (e.key === 'ArrowRight') next = (i + 1) % SPECIMENS.length
    else if (e.key === 'ArrowLeft') next = (i - 1 + SPECIMENS.length) % SPECIMENS.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = SPECIMENS.length - 1
    else return
    e.preventDefault()
    setIdx(next)
    tabRefs.current[next]?.focus()
  }

  return (
    <section className="field-note" aria-labelledby="field-note-title">
      <div className="fn-head">
        <div>
          <span className="fn-index">Field note · Interactive trace</span>
          <h2 id="field-note-title">
            One answer changes <em>the route.</em>
          </h2>
        </div>
        <div className="fn-tabs" role="tablist" aria-label="Sample concept">
          {SPECIMENS.map((s, i) => (
            <button
              key={s.id}
              ref={(el) => {
                tabRefs.current[i] = el
              }}
              id={`fn-tab-${s.id}`}
              type="button"
              role="tab"
              aria-selected={idx === i}
              tabIndex={idx === i ? 0 : -1}
              onClick={() => setIdx(i)}
              onKeyDown={(e) => handleTabKey(e, i)}
            >
              {s.tab}
            </button>
          ))}
        </div>
      </div>

      <div className="fn-plate" role="tabpanel" aria-labelledby={`fn-tab-${item.id}`}>
        <div className="fn-left">
          <div className="fn-meta">
            <span>Specimen {item.index}</span>
            <span>{item.concept}</span>
            <span>{item.difficulty}</span>
          </div>
          <p className="fn-prompt">{item.prompt}</p>
          <pre className="fn-code" tabIndex={0}>
            <code>{item.code}</code>
          </pre>

          <div className="fn-fork" role="group" aria-label="Pick a sample answer">
            {(['mistake', 'correct'] as BranchKey[]).map((key) => {
              const b = item.branches[key]
              const active = branch === key
              return (
                <button
                  key={key}
                  type="button"
                  className={`fn-option ${key}${active ? ' is-selected' : ''}`}
                  aria-pressed={active}
                  onClick={() => setBranch(key)}
                >
                  <span className="fn-option-label">{b.label}</span>
                  <span className="fn-option-text">{b.answer}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="fn-right" key={`${item.id}-${branch}`}>
          <div className="fn-route-head">
            <span className={`fn-verdict ${branch}`}>{current.verdict}</span>
            <span className="fn-step">{current.stepTo}</span>
          </div>

          <figure className="fn-elevation" aria-label={current.routeLabel}>
            <svg viewBox="0 0 320 84" fill="none" role="img" aria-hidden="true">
              <line x1="0" y1="22" x2="320" y2="22" stroke="#e4ebf7" strokeDasharray="3 4" />
              <line x1="0" y1="48" x2="320" y2="48" stroke="#e4ebf7" strokeDasharray="3 4" />
              <line x1="0" y1="74" x2="320" y2="74" stroke="#d4deee" />
              <path
                className="fn-path"
                d={current.elevation}
                stroke={strokeColor}
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="0" cy={isUp ? 72 : 64} r="3.5" fill="#101f40" />
              <circle cx="148" cy={isUp ? 44 : 56} r="4" fill="#fff" stroke={strokeColor} strokeWidth="2.2" />
              <circle cx="320" cy={endY} r="5.5" fill={strokeColor} stroke="#fff" strokeWidth="2" />
            </svg>
            <figcaption>
              <span>Q1 · Check</span>
              <span>Evaluate</span>
              <span>Q2 · {isUp ? 'Step up' : 'Verify base'}</span>
            </figcaption>
          </figure>

          <p className="fn-explanation">{current.explanation}</p>

          <dl className="fn-next">
            <dt>{current.followUpConcept}</dt>
            <dd>{current.followUp}</dd>
          </dl>

          <div className="fn-foot">
            <p className="fn-caption">
              Illustrative trace. Live sessions call Gemini + LangGraph to write every question.
            </p>
            <div className="fn-links">
              <Link className="plain" to={'/configure/skill?target=' + item.skill}>
                Test {item.skill} live <ArrowRight />
              </Link>
              <Link className="plain" to="/results/practice-sample">
                Sample report <ArrowUpRight />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
