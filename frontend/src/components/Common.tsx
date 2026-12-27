import { useEffect, useId, useRef, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, LoaderCircle, X, CircleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import mark from '../art/mark.svg?inline'
import skill from '../art/skill.webp'
import career from '../art/career.webp'
import resume from '../art/resume.webp'
import { isAdaptive, isPractice } from '../lib/practice'
import type { AssessmentMode } from '../lib/types'

export const modes = {
  skill: { name: 'By skill', art: skill, summary: 'Test one topic, from Python to system design.' },
  career: { name: 'By role', art: career, summary: 'Check the skills you need for a target job.' },
  resume: {
    name: 'By résumé',
    art: resume,
    summary: 'Verify the skills you’ve listed on your résumé.',
  },
}
export const modeKeys = Object.keys(modes) as AssessmentMode[]
export function modeOf(id: string, mode: AssessmentMode) {
  return isAdaptive(id) ? 'Local adaptive' : isPractice(id) ? 'Quick check' : modes[mode].name + ' · AI'
}
export function message(e: unknown) {
  return e instanceof Error ? e.message : 'Something went wrong. Please try again.'
}
export const dateText = (date: string) =>
  new Intl.DateTimeFormat('en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(date))
export function Logo() {
  return (
    <Link className="brand" to="/" aria-label="SkillMate AI home">
      <img src={mark} alt="" width="40" height="37" />
      <span>
        SkillMate<span className="ai">AI</span>
      </span>
    </Link>
  )
}
export function Back({
  to = '/select',
  children = 'Assessments',
}: {
  to?: string
  children?: ReactNode
}) {
  return (
    <Link className="plain back" to={to}>
      <ArrowLeft />
      {children}
    </Link>
  )
}
export function Alert({ children }: { children: ReactNode }) {
  return (
    <div className="alert" role="alert">
      <CircleAlert />
      <span>{children}</span>
    </div>
  )
}
export function Loader({ text = 'Loading…' }: { text?: string }) {
  return (
    <div className="loader" role="status">
      <LoaderCircle className="spin" />
      {text}
    </div>
  )
}
export function Missing({ error }: { error: string }) {
  return (
    <div className="wrap empty">
      <h1>We couldn’t open this session</h1>
      <p>{error}</p>
      <Link className="btn primary" to="/history">
        My progress <ArrowRight />
      </Link>
    </div>
  )
}
export function Dialog({
  title,
  children,
  onClose,
}: {
  title: string
  children: ReactNode
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const name = useId()
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      d.close()
      document.body.style.overflow = overflow
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={name}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="modal">
        <div className="between">
          <h2 id={name}>{title}</h2>
          <button type="button" className="square" aria-label="Close dialog" onClick={onClose}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Segments<T extends string | number>({
  values,
  value,
  onChange,
  label,
  format,
}: {
  values: readonly T[]
  value: T
  onChange: (v: T) => void
  label: string
  format?: (v: T) => string
}) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {values.map((v) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
          {format ? format(v) : v}
        </button>
      ))}
    </div>
  )
}
export function Code({ text }: { text: string }) {
  return (
    <pre tabIndex={0}>
      <code>{text}</code>
    </pre>
  )
}
