import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, ChevronDown, Flag, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { Alert, Back, dateText, Dialog, Loader, message, modeOf, modes } from '../components/Common'
import { api, standalone } from '../lib/api'
import { isAdaptive, isPractice, practice } from '../lib/practice'
import type { ComparisonPair, HistoryItem, HistoryOverview } from '../lib/types'
import './history.css'

const date = (item: HistoryItem) => item.completed_at || item.created_at
const scored = (item: HistoryItem) =>
  item.status === 'completed' && item.overall_score !== null && item.coverage_ratio !== 0
const percent = (v: number | null) => (v === null ? '—' : Math.round(v * 10) / 10 + '%')
const difference = (n: number) =>
  n === 0 ? 'No change' : (n > 0 ? '+' : '−') + Math.abs(n) + (Math.abs(n) === 1 ? ' point' : ' points')
const group = (item: HistoryItem) => item.target_label + ' · ' + modeOf(item.id, item.mode)
function retake(item: HistoryItem) {
  if (item.mode === 'resume') return '/configure/resume'
  const engine = isAdaptive(item.id) ? 'local=1&' : isPractice(item.id) ? 'quick=1&' : ''
  return '/configure/' + item.mode + '?' + engine + 'target=' + encodeURIComponent(item.target_label)
}

function Trend({ items }: { items: HistoryItem[] }) {
  const shown = items.slice(0, 6).reverse()
  const [hover, setHover] = useState<string>()
  const active = shown.find((item) => item.id === hover) || shown[shown.length - 1]
  const x = (i: number) => (100 * (i + 0.5)) / shown.length
  const points = shown.map((item, i) => x(i) + ',' + (100 - item.overall_score!)).join(' ')
  return (
    <figure className="history-trend">
      <figcaption>
        <strong>Recent scores</strong>
        <span>Last {shown.length} · oldest first</span>
      </figcaption>
      <div className="history-graph">
        {[100, 50, 0].map((value) => (
          <span key={value} style={{ top: 100 - value + '%' }}>
            <span>{value}%</span>
          </span>
        ))}
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polygon
            fill="var(--blue)"
            opacity=".06"
            points={points + ' ' + x(shown.length - 1) + ',100 ' + x(0) + ',100'}
          />
          <polyline
            fill="none"
            stroke="var(--blue)"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
            points={points}
          />
        </svg>
        {shown.map((item, i) => (
          <Link
            key={item.id}
            to={'/results/' + item.id}
            aria-label={
              'Open ' +
              group(item) +
              ' report, ' +
              percent(item.overall_score) +
              ', ' +
              dateText(date(item))
            }
            onFocus={() => setHover(item.id)}
            onBlur={() => setHover(undefined)}
            onPointerEnter={() => setHover(item.id)}
            onPointerLeave={() => setHover(undefined)}
            className={active.id === item.id ? 'highlight' : ''}
            style={{ left: x(i) + '%', top: 100 - item.overall_score! + '%' }}
          >
            <b>{Math.round(item.overall_score!)}%</b>
          </Link>
        ))}
      </div>
      <p>
        <span title={active.target_label}>{active.target_label}</span> · {percent(active.overall_score)}{' '}
        · {dateText(date(active))}
      </p>
    </figure>
  )
}

function Comparison({ pair, item }: { pair: ComparisonPair; item: HistoryItem }) {
  const improved = pair.concept_deltas.filter((d) => d.status === 'improved').length
  return (
    <details className="history-pair">
      <summary>
        <span>
          <strong>{group(item)}</strong>
          <small>
            {percent(pair.previous_score)} → {percent(pair.latest_score)}
            {improved
              ? ' · ' + improved + (improved === 1 ? ' concept' : ' concepts') + ' improved'
              : ''}
          </small>
        </span>
        <b className={pair.score_delta > 0 ? 'gain' : pair.score_delta < 0 ? 'loss' : ''}>
          {difference(pair.score_delta)}
        </b>
        <ChevronDown />
      </summary>
      <div className="history-deltas">
        <span>Concept</span>
        <Link to={'/results/' + pair.previous_id} title={dateText(pair.previous_date)}>
          Previous <ArrowUpRight />
        </Link>
        <Link to={'/results/' + pair.latest_id} title={dateText(pair.latest_date)}>
          Latest <ArrowUpRight />
        </Link>
        {pair.concept_deltas.map((d) => (
          <div key={d.concept}>
            <span>{d.concept}</span>
            <span>{percent(d.previous_score)}</span>
            <strong
              className={d.status === 'improved' ? 'gain' : d.status === 'declined' ? 'loss' : ''}
            >
              {percent(d.latest_score)}
            </strong>
          </div>
        ))}
      </div>
      {pair.concept_deltas.some((d) => d.delta === null) && (
        <p>A dash means the concept was untested in that attempt.</p>
      )}
    </details>
  )
}

function Sessions({ items, remove }: { items: HistoryItem[]; remove: (item: HistoryItem) => void }) {
  const [view, setView] = useState('All')
  const ongoing = items.filter((i) => i.status !== 'completed').length
  const filters = ongoing && ongoing < items.length ? ['All', 'In progress', 'Completed'] : []
  const selected = filters.includes(view) ? view : 'All'
  const shown = items.filter(
    (i) => selected === 'All' || (i.status === 'completed') === (selected === 'Completed'),
  )
  return (
    <section className="history-list">
      <div className="between">
        <h2 tabIndex={-1} id="history-attempts">
          Assessments <span>({shown.length})</span>
        </h2>
        {!!filters.length && (
          <div className="segments" role="group" aria-label="Filter by completion">
            {filters.map((v) => (
              <button key={v} type="button" aria-pressed={selected === v} onClick={() => setView(v)}>
                {v}
              </button>
            ))}
          </div>
        )}
      </div>
      <ul>
        {shown.map((item) => {
          const done = item.status === 'completed'
          const link = (done ? '/results/' : '/assessment/') + item.id
          return (
            <li key={item.id}>
              <div className="history-subject">
                <h3>
                  <Link to={link}>{item.target_label}</Link>
                </h3>
                <p>
                  {modeOf(item.id, item.mode)} · {item.total_questions} questions
                </p>
              </div>
              <time dateTime={date(item)}>{dateText(date(item))}</time>
              <strong className={done ? '' : 'pending'}>
                {!done ? 'In progress' : scored(item) ? percent(item.overall_score) : 'No score'}
              </strong>
              <div className="history-links">
                {done && (
                  <Link className="plain" to={retake(item)} aria-label={'Retake ' + item.target_label}>
                    <RotateCcw />
                    Retake
                  </Link>
                )}
                <Link className={done ? 'btn secondary' : 'btn primary'} to={link}>
                  {done ? 'View report' : 'Resume'} <ArrowRight />
                </Link>
                <button
                  className="square"
                  type="button"
                  onClick={() => remove(item)}
                  aria-label={'Delete ' + item.target_label + ' from ' + dateText(date(item))}
                  title="Delete assessment"
                >
                  <Trash2 />
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function HistoryPage() {
  const [local, setLocal] = useState<HistoryOverview>()
  const [remote, setRemote] = useState<HistoryOverview>()
  const [localError, setLocalError] = useState('')
  const [remoteError, setRemoteError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [filter, setFilter] = useState('')
  const [deleting, setDeleting] = useState<HistoryItem>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const focusAfterDelete = useRef(false)

  useEffect(() => {
    let mounted = true
    setLocalError('')
    setRemoteError(false)
    practice
      .getHistory()
      .then((h) => {
        if (mounted) setLocal(h)
      })
      .catch((e) => {
        if (mounted) setLocalError(message(e))
      })
    if (!standalone)
      api
        .getHistory()
        .then((h) => {
          if (mounted) setRemote(h)
        })
        .catch(() => {
          if (mounted) setRemoteError(true)
        })
    return () => {
      mounted = false
    }
  }, [retry])

  const remove = async () => {
    if (!deleting || busy) return
    setBusy(true)
    setError('')
    const { id, target_label } = deleting
    try {
      const source = isPractice(id) ? practice : api
      await source.deleteAssessment(id)
      const update = isPractice(id) ? setLocal : setRemote
      try {
        update(await source.getHistory())
      } catch {
        update(
          (data) =>
            data && {
              ...data,
              items: data.items.filter((i) => i.id !== id),
              comparison_pairs: [],
              repeated_weaknesses: [],
            },
        )
        if (isPractice(id)) setLocalError('Couldn’t refresh local history.')
        else setRemoteError(true)
      }
      setDeleting(undefined)
      setNotice(target_label + ' assessment deleted.')
      focusAfterDelete.current = true
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (!deleting && focusAfterDelete.current) {
      focusAfterDelete.current = false
      const el = document.getElementById('history-attempts') || document.getElementById('history-title')
      el?.focus({ preventScroll: true })
    }
  }, [deleting])

  const sources = [local, remote].filter((v): v is HistoryOverview => !!v)
  const all = sources
    .flatMap((data) => data.items)
    .sort((a, b) => Date.parse(date(b)) - Date.parse(date(a)))
  const groups = [...new Set(all.map(group))]
  const selection = groups.includes(filter) ? filter : ''
  const items = all.filter((i) => !selection || group(i) === selection)
  const scores = items.filter(scored)
  const completed = items.filter((i) => i.status === 'completed').length
  const avg = scores.length
    ? scores.reduce((sum, i) => sum + i.overall_score!, 0) / scores.length
    : null
  const byId = new Map(items.map((i) => [i.id, i]))
  const pairs = sources
    .flatMap((data) => data.comparison_pairs)
    .filter((p) => byId.has(p.latest_id) && byId.has(p.previous_id))
    .sort((a, b) => Date.parse(b.latest_date) - Date.parse(a.latest_date))
  const repeated = selection
    ? pairs.flatMap((p) =>
        p.concept_deltas.filter((d) => d.status === 'repeated_weakness').map((d) => d.concept),
      )
    : sources.flatMap((data) => data.repeated_weaknesses)
  const waiting = (!local && !localError) || (!standalone && !remote && !remoteError)
  const latest = scores[0]
  const unavailable = !!localError && (standalone || remoteError)

  return (
    <div className="wrap section history">
      <Back to="/">Home</Back>
      <div className="between history-title">
        <h1 tabIndex={-1} id="history-title">
          My progress
        </h1>
        {!!all.length && (
          <Link className="btn primary" to="/select">
            <Plus />
            New assessment
          </Link>
        )}
      </div>
      {(localError || remoteError) && (
        <div className="history-connection" role="status">
          <p>
            {localError}{' '}
            {remoteError && 'Connected history is unavailable. Local checks still appear here.'}
          </p>
          <button className="plain" onClick={() => setRetry((r) => r + 1)}>
            Retry
          </button>
        </div>
      )}
      <div role="status" className="history-notice">
        {notice}
      </div>
      {waiting && !all.length ? (
        <Loader text="Loading your progress…" />
      ) : !all.length ? (
        <div className="empty history-empty">
          <img src={modes.resume.art} alt="" />
          <h2>
            {unavailable
              ? 'History is unavailable'
              : remoteError
                ? 'No local checks yet'
                : 'No assessments yet'}
          </h2>
          <p>
            {unavailable
              ? 'Allow browser storage, then retry to load your assessments.'
              : 'Start a skill check to see your results here. Come back to finish a session or compare your scores over time.'}
          </p>
          <div className="actions">
            {!unavailable && (
              <Link className="btn primary" to="/select">
                Start assessment <ArrowRight />
              </Link>
            )}
            <Link className="btn secondary" to="/results/practice-sample">
              Sample report <ArrowUpRight />
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="between history-filter">
            <p aria-live="polite">
              <strong>{completed}</strong> completed · <strong>{items.length - completed}</strong> in
              progress
              {avg !== null && (
                <>
                  {' '}
                  · <strong>{percent(avg)}</strong> average score
                </>
              )}
              {waiting && ' · Loading…'}
            </p>
            {groups.length > 1 && (
              <select
                aria-label="Filter by topic and assessment type"
                value={selection}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">All topics and types</option>
                {groups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            )}
          </div>
          {latest && (
            <div className="history-overview">
              <section>
                <h2>{latest.target_label}</h2>
                <p>
                  Latest score <strong>{percent(latest.overall_score)}</strong> ·{' '}
                  {modeOf(latest.id, latest.mode)}
                </p>
                <p>
                  {latest.weakest_concepts.length
                    ? 'Practice ' + latest.weakest_concepts.slice(0, 2).join(' and ') + ' next.'
                    : latest.strongest_concepts.length
                      ? 'You did well on ' + latest.strongest_concepts.slice(0, 2).join(' and ') + '.'
                      : 'Review your answers to see what to practice next.'}
                </p>
                <Link className="plain" to={'/results/' + latest.id}>
                  Open latest report <ArrowRight />
                </Link>
              </section>
              {scores.length >= 2 ? (
                <Trend items={scores} />
              ) : (
                <div className="history-next">
                  <img src={modes.resume.art} alt="" />
                  <div>
                    <h3>Compare your next attempt</h3>
                    <p>Try the same topic again to see how your concept scores change.</p>
                    <Link className="plain" to={retake(latest)}>
                      Retake {latest.target_label} <ArrowRight />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
          {!!repeated.length && (
            <div className="history-repeat">
              <Flag />
              <p>
                <strong>Worth revisiting</strong> · You scored below 50% more than once on{' '}
                {[...new Set(repeated)].join(', ')}.
              </p>
            </div>
          )}
          {!!pairs.length && (
            <section className="history-comparisons">
              <h2>Last two attempts</h2>
              {pairs.map((pair) => (
                <Comparison pair={pair} item={byId.get(pair.latest_id)!} key={pair.latest_id} />
              ))}
            </section>
          )}
          <Sessions
            items={items}
            remove={(item) => {
              setDeleting(item)
              setNotice('')
              setError('')
            }}
          />
          <p className="history-foot">
            {standalone
              ? 'Checks are saved in this browser. Clearing site data removes them.'
              : 'Local checks stay in this browser. Connected assessments are saved on the server.'}
          </p>
        </>
      )}
      {deleting && (
        <Dialog
          title="Delete this assessment?"
          onClose={() => {
            if (!busy) setDeleting(undefined)
          }}
        >
          <p>
            This permanently removes the {deleting.target_label} assessment from{' '}
            {dateText(date(deleting))}, including your answers and any report.
          </p>
          {error && <Alert>{error}</Alert>}
          <div className="actions">
            <button className="btn secondary" disabled={busy} onClick={() => setDeleting(undefined)}>
              Cancel
            </button>
            <button className="btn history-delete" disabled={busy} onClick={remove}>
              {busy ? 'Deleting…' : 'Delete assessment'}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}
