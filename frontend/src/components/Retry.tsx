import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, CircleCheck, RefreshCw, RotateCcw, Target } from 'lucide-react'
import type { QuestionReviewItem } from '../lib/types'
import { Code, Dialog } from './Common'
import './retry.css'

type Item = QuestionReviewItem
type Result = { correct: boolean; concept: string }
function Round({ item, last, next }: { item: Item; last: boolean; next: (r: Result) => void }) {
  const [ids, setIds] = useState<string[]>([])
  const [revealed, setRevealed] = useState(false)
  const feedback = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const multi = item.question_type === 'multi_select'
  const correct =
    ids.length === item.correct_option_ids.length &&
    item.correct_option_ids.every((id) => ids.includes(id))
  useEffect(() => {
    const target = revealed ? feedback.current : heading.current
    if (!target) return
    target.focus({ preventScroll: true })
    const dialog = target.closest('dialog')
    if (dialog) dialog.scrollTop = revealed ? dialog.scrollHeight : 0
  }, [revealed])
  function toggle(id: string) {
    setIds((prev) => (!multi ? [id] : prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]))
  }
  return (
    <>
      <h3 id="retry-question" ref={heading} tabIndex={-1}>
        {item.prompt}
      </h3>
      {item.code_snippet && <Code text={item.code_snippet} />}
      <fieldset className="retry-options" disabled={revealed} aria-labelledby="retry-question">
        <legend>{multi ? 'Select all that apply' : 'Choose one answer'}</legend>
        {item.options.map((o) => {
          const chosen = ids.includes(o.id),
            key = item.correct_option_ids.includes(o.id)
          return (
            <label key={o.id} className={revealed ? (key ? 'key' : chosen ? 'miss' : '') : ''}>
              <input
                type={multi ? 'checkbox' : 'radio'}
                name="retryChoice"
                checked={chosen}
                onChange={() => toggle(o.id)}
              />
              <span>{o.text}</span>
              {revealed && key && (
                <small>
                  <Check />
                  Correct
                </small>
              )}
              {revealed && chosen && !key && <small>Your choice</small>}
            </label>
          )
        })}
      </fieldset>
      {revealed && (
        <div ref={feedback} className="retry-feedback" tabIndex={-1} role="status">
          <b>
            {correct ? (
              <>
                <CircleCheck /> Correct
              </>
            ) : (
              <>
                <Target /> What to look for
              </>
            )}
          </b>
          <p>{item.explanation}</p>
        </div>
      )}
      <div className="retry-action">
        <small>Practice only. Your report stays unchanged.</small>
        {revealed ? (
          <button className="btn primary" onClick={() => next({ concept: item.concept, correct })}>
            {last ? 'See results' : 'Next question'} <ArrowRight />
          </button>
        ) : (
          <button className="btn primary" disabled={!ids.length} onClick={() => setRevealed(true)}>
            Check answer
          </button>
        )}
      </div>
    </>
  )
}

export function Retry({ items }: { items: Item[] }) {
  const [open, setOpen] = useState(false)
  const [results, setResults] = useState<Result[]>([])
  const title = useRef<HTMLHeadingElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const index = results.length
  const questions = items.filter(
    (q) =>
      (!q.answered || !q.is_correct) &&
      q.question_type !== 'short_answer' &&
      q.correct_option_ids.length &&
      q.correct_option_ids.every((id) => q.options.some((o) => o.id === id)),
  )
  const total = questions.length
  const count = results.filter((r) => r.correct).length
  const revisit = [...new Set(results.filter((r) => !r.correct).map((r) => r.concept))]
  const done = index === total
  useEffect(() => {
    if (open && done) title.current?.focus()
  }, [open, done])
  if (!total) return null
  function close() {
    setOpen(false)
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }))
  }
  return (
    <>
      <button
        ref={trigger}
        className="btn primary retry-trigger"
        onClick={() => {
          setResults([])
          setOpen(true)
        }}
      >
        <RotateCcw />
        Retry {total} {total === 1 ? 'question' : 'questions'}
      </button>
      {open && (
        <Dialog
          title={done ? 'Practice complete' : 'Retry · ' + (index + 1) + ' of ' + total}
          onClose={close}
        >
          <div className="retry">
            <div className="retry-track" aria-hidden="true">
              {questions.map((q, i) => (
                <i
                  key={q.question_id}
                  className={
                    i === index ? 'current' : i < index ? (results[i].correct ? 'right' : 'wrong') : ''
                  }
                />
              ))}
            </div>
            {done ? (
              <div className="retry-finish">
                <h3 ref={title} tabIndex={-1}>
                  {count} of {total} correct
                </h3>
                <p>
                  {revisit.length
                    ? 'Practice again later to check your understanding of ' + revisit.join(', ') + '.'
                    : 'Try explaining each answer from memory tomorrow to see what stuck.'}
                </p>
                <ul>
                  {results.map((r, i) => (
                    <li key={i}>
                      {r.concept}
                      <b className={r.correct ? 'good' : 'bad'}>{r.correct ? 'Correct' : 'Revisit'}</b>
                    </li>
                  ))}
                </ul>
                <div className="actions">
                  <button className="plain" onClick={() => setResults([])}>
                    <RefreshCw />
                    Try again
                  </button>
                  <button className="btn primary" onClick={close}>
                    Back to report
                  </button>
                </div>
              </div>
            ) : (
              <Round
                key={index}
                item={questions[index]}
                last={index + 1 === total}
                next={(result) => setResults((prev) => [...prev, result])}
              />
            )}
          </div>
        </Dialog>
      )}
    </>
  )
}
