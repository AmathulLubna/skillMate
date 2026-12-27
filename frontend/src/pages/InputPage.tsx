import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  ChevronRight,
  FileUp,
  LoaderCircle,
  RotateCw,
  ScanText,
  ShieldCheck,
  Timer,
  WifiOff,
} from 'lucide-react'
import { Alert, Back, message, modes, Segments } from '../components/Common'
import { api, standalone } from '../lib/api'
import { practice, practiceTopics } from '../lib/practice'
import type { AssessmentMode, Difficulty, HealthResponse, ResumeExtractResponse } from '../lib/types'
import './setup.css'

const localRoles: Record<string, string[]> = {
  'Data Analyst': ['SQL', 'Python'],
  'Frontend Developer': ['JavaScript'],
  'Backend Engineer': ['Python', 'SQL', 'JavaScript'],
  'AI Engineer': ['Python', 'SQL'],
  'Full Stack Developer': ['JavaScript', 'SQL', 'Python'],
  'Data Engineer': ['SQL', 'Python'],
}
const suggestions = [
  'Python',
  'JavaScript',
  'SQL',
  'Java',
  'C++',
  'Data structures',
  'HTML/CSS',
  'React',
  'Machine learning',
  'DBMS',
  'Operating systems',
  'Networks',
]
const sample =
  'Built an analytics dashboard with JavaScript. Used Python to clean sales records and SQL joins to create weekly reports.'
const labels = {
  skill: 'Which skill do you want to test?',
  career: 'What role are you preparing for?',
  resume: 'Which skills are on your résumé?',
}
const levels = ['beginner', 'intermediate', 'advanced'] as const

export function InputPage({ health }: { health: HealthResponse | null | undefined }) {
  const { mode: raw } = useParams()
  const mode: AssessmentMode = raw === 'career' || raw === 'resume' ? raw : 'skill'
  const [params] = useSearchParams()
  const nav = useNavigate()
  const quick = mode === 'skill' && params.get('quick') === '1'
  const live = Boolean(health?.ai_configured && health?.langgraph_ready)
  const [engine, setEngine] = useState<'AI' | 'Local' | null>(params.has('local') ? 'Local' : null)
  const local = quick || engine === 'Local' || (!live && health !== undefined)
  const checking = health === undefined && !local
  const [topic, setTopic] = useState(params.get('target') || '')
  const [subject, setSubject] = useState(() =>
    Object.prototype.hasOwnProperty.call(localRoles, topic) ? localRoles[topic][0] : '',
  )
  const [name, setName] = useState('')
  const [level, setLevel] = useState<Difficulty>('beginner')
  const [length, setLength] = useState(8)
  const [duration, setDuration] = useState(0)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [tab, setTab] = useState('Paste text')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [extraction, setExtraction] = useState<ResumeExtractResponse | null>(null)
  const [skills, setSkills] = useState<string[]>([])
  const [hover, setHover] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const count = quick ? 5 : local ? (length === 4 ? 4 : 5) : length
  const difficulty = local && level === 'advanced' ? 'intermediate' : level
  const isResume = mode === 'resume'
  const isRole = mode === 'career'
  const options = local
    ? isRole
      ? Object.keys(localRoles)
      : practiceTopics
    : isRole
      ? [...Object.keys(localRoles), 'Software Developer', 'Machine Learning Engineer']
      : suggestions
  const roleSkills = Object.prototype.hasOwnProperty.call(localRoles, topic) ? localRoles[topic] : []
  const target = local && (isResume || isRole) ? subject : topic.trim()
  const label = quick ? 'Quick check' : local ? 'Local adaptive' : 'AI assessment'
  const ready = isResume ? skills.length > 0 : topic.trim() && (!local || options.includes(topic))
  const invalidate = () => {
    setError('')
    setSkills([])
    setExtraction(null)
    setSubject('')
  }
  const choose = (t: string) => {
    setTopic(t)
    setError('')
    setSubject(localRoles[t]?.[0] ?? '')
  }
  const pick = (f?: File) => {
    if (!f) return
    invalidate()
    setFile(null)
    if (f.size > 8 * 1024 * 1024) {
      setError('Choose a file under 8 MB.')
      return
    }
    if (!(local ? /\.(txt|md)$/i : /\.(pdf|txt|md)$/i).test(f.name)) {
      setError(
        local
          ? 'Local checks read TXT or Markdown. You can also paste text from your PDF.'
          : 'Choose a PDF, TXT or Markdown file.',
      )
      return
    }
    setFile(f)
  }
  const extract = async () => {
    invalidate()
    setBusy('Finding skills…')
    try {
      if (tab === 'Upload file' && !file) throw Error('Choose a file or paste résumé text first.')
      const content = tab === 'Paste text' ? text.trim() : local ? await file!.text() : ''
      if ((tab === 'Paste text' || local) && content.length < (local ? 2 : 25))
        throw Error('Add more résumé text so we can find your skills.')
      let data: ResumeExtractResponse
      if (local) {
        const matches = practiceTopics
          .map((name) => {
            const re =
              name === 'JavaScript'
                ? /\b(javascript|js|node\.js)\b/i
                : name === 'SQL'
                  ? /\b(sql|sqlite|postgresql|mysql)\b/i
                  : /\bpython(?:3)?\b/i
            const evidence = content
              .split(/[\n·•]+|\.\s+/)
              .find((line) => re.test(line))
              ?.slice(0, 240)
            return { name, category: '', confidence: 1, evidence: evidence || '' }
          })
          .filter((s) => s.evidence)
        data = {
          skills: matches,
          filename: '',
          summary: 'Choose one matching skill for this local check.',
          text_length: content.length,
          agent_note: '',
        }
      } else data = await api.extractResume(tab === 'Upload file' ? file : null, content)
      if (!data.skills.length)
        throw Error(
          local
            ? 'We couldn’t find Python, SQL or JavaScript. Try the example text or choose a skill directly.'
            : 'We couldn’t find technical skills. Try a different section.',
        )
      setExtraction(data)
      setSkills(data.skills.slice(0, local ? 1 : 6).map((s) => s.name))
      setSubject(data.skills[0].name)
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy('')
    }
  }
  const start = async (e: FormEvent) => {
    e.preventDefault()
    if (busy || checking) return
    if (!ready || (local && !target)) {
      setError(
        isResume
          ? 'Find and select a skill to check.'
          : 'Choose a ' + (isRole ? 'role and skill.' : 'skill to start.'),
      )
      return
    }
    setError('')
    setBusy(local ? 'Starting…' : 'Planning your assessment…')
    try {
      const common = {
        difficulty,
        total_questions: count,
        timer_minutes: duration || null,
        student_name: name.trim() || undefined,
      }
      const session = local
        ? await practice.startAssessment({ ...common, target, adaptive: !quick })
        : await api.startAssessment({
            ...common,
            mode,
            target: isResume ? 'Résumé skill verification' : target,
            selected_skills: isResume ? skills : [],
            resume_filename: extraction?.filename,
          })
      nav('/assessment/' + session.id)
    } catch (err) {
      setError(message(err))
      setBusy('')
    }
  }
  return (
    <div className="wrap section setup">
      <Back />
      <form onSubmit={start}>
        <div className="setup-title">
          <div>
            <h1>{quick ? 'Pick a practice topic' : labels[mode]}</h1>
            <p className="lede">
              {quick
                ? 'Five fixed questions with explanations. Work at your own pace.'
                : local
                  ? isRole
                    ? 'Pick a role, then test one skill at a time.'
                    : isResume
                      ? 'Find Python, SQL or JavaScript in your experience and test one at a time.'
                      : 'Choose a topic. Each answer guides the next question.'
                  : isResume
                    ? 'Choose which of your listed skills you want the AI to check.'
                    : isRole
                      ? 'SkillMate maps the role to its core technical skills.'
                      : 'Choose a suggestion or enter any technical topic.'}
            </p>
          </div>
          <img src={modes[mode].art} alt="" />
        </div>
        {checking ? (
          <div className="loader" role="status">
            <LoaderCircle className="spin" />
            Checking available assessments…
          </div>
        ) : (
          <fieldset disabled={!!busy} className="setup-grid">
            <div className="sheet options">
              {!quick && live && (
                <div className="field">
                  <Segments
                    label="Assessment engine"
                    values={['AI', 'Local'] as const}
                    value={local ? 'Local' : 'AI'}
                    onChange={(v) => {
                      invalidate()
                      setEngine(v)
                      setFile(null)
                      setTopic('')
                      setLength(8)
                    }}
                  />
                </div>
              )}
              {isResume ? (
                <div className="resume-entry">
                  <Segments
                    label="Résumé input"
                    values={['Paste text', 'Upload file']}
                    value={tab}
                    onChange={(v) => {
                      invalidate()
                      setTab(v)
                    }}
                  />
                  {tab === 'Paste text' ? (
                    <>
                      <div className="between">
                        <label htmlFor="cv">Résumé text</label>
                        <button
                          className="plain"
                          type="button"
                          onClick={() => {
                            invalidate()
                            setText(sample)
                          }}
                        >
                          Use example
                        </button>
                      </div>
                      <textarea
                        id="cv"
                        rows={5}
                        value={text}
                        maxLength={18000}
                        placeholder="Paste your project or experience section…"
                        onChange={(e) => {
                          invalidate()
                          setText(e.target.value)
                        }}
                      />
                    </>
                  ) : (
                    <>
                      <input
                        hidden
                        ref={input}
                        aria-label="Upload résumé"
                        type="file"
                        accept={local ? '.txt,.md' : '.pdf,.txt,.md'}
                        onChange={(e) => {
                          pick(e.target.files?.[0])
                          e.target.value = ''
                        }}
                      />
                      <button
                        className={'drop' + (hover ? ' over' : '')}
                        type="button"
                        onDragOver={(e) => {
                          e.preventDefault()
                          setHover(true)
                        }}
                        onDragLeave={() => setHover(false)}
                        onDrop={(e) => {
                          e.preventDefault()
                          setHover(false)
                          pick(e.dataTransfer.files?.[0])
                        }}
                        onClick={() => input.current?.click()}
                      >
                        <FileUp />
                        <strong>{file ? file.name : 'Drop your résumé or choose a file'}</strong>
                        <span>{local ? 'TXT or Markdown' : 'PDF, TXT or Markdown'} · Up to 8 MB</span>
                      </button>
                    </>
                  )}
                  <p className="hint">
                    <ShieldCheck />
                    {local
                      ? 'Text matching runs in this browser.'
                      : 'Text is sent to Gemini. Remove contact details before sharing.'}
                  </p>
                  {!extraction ? (
                    <button className="btn secondary" type="button" onClick={extract}>
                      <ScanText />
                      {busy || 'Find skills'}
                    </button>
                  ) : (
                    <div className="found" aria-live="polite">
                      <h3>Skills found</h3>
                      <p>{extraction.summary}</p>
                      {extraction.skills.map((s) => (
                        <label key={s.name}>
                          <input
                            type={local ? 'radio' : 'checkbox'}
                            name="skills"
                            checked={skills.includes(s.name)}
                            onChange={() => {
                              setError('')
                              setSubject(s.name)
                              setSkills(
                                local
                                  ? [s.name]
                                  : skills.includes(s.name)
                                    ? skills.filter((x) => x !== s.name)
                                    : [...skills, s.name],
                              )
                            }}
                          />
                          <span>
                            <b>{s.name}</b>
                            {!local && ' · ' + s.category}
                            <small>{s.evidence}</small>
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {!local && (
                    <div className="field">
                      <label htmlFor="target">{isRole ? 'Target role' : 'Technical skill'}</label>
                      <input
                        id="target"
                        type="text"
                        value={topic}
                        maxLength={160}
                        placeholder={isRole ? 'e.g. Data Scientist' : 'e.g. Python, SQL, System design'}
                        onChange={(e) => choose(e.target.value)}
                      />
                    </div>
                  )}
                  <h2>{local ? (isRole ? 'Target role' : 'Choose a skill') : 'Popular choices'}</h2>
                  <div className="choices">
                    {options.map((t) => (
                      <button
                        type="button"
                        key={t}
                        aria-pressed={topic === t}
                        onClick={() => choose(t)}
                      >
                        {topic === t && <Check />}
                        {t}
                      </button>
                    ))}
                  </div>
                  {local && isRole && roleSkills.length > 0 && (
                    <div className="field">
                      <h2>Skill to check</h2>
                      <div className="choices">
                        {roleSkills.map((t) => (
                          <button
                            type="button"
                            aria-pressed={subject === t}
                            key={t}
                            onClick={() => setSubject(t)}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
              {!quick && (
                <div className="field">
                  <label htmlFor="student">
                    Name on report <span>(optional)</span>
                  </label>
                  <input
                    type="text"
                    autoComplete="given-name"
                    id="student"
                    value={name}
                    maxLength={80}
                    placeholder="First name"
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              )}
              {local && !quick && (
                <p className="hint local">
                  <WifiOff />
                  {standalone ? 'Portable edition. ' : !live ? 'AI service unavailable. ' : ''}Local
                  rules select follow-up questions from a practice bank.{' '}
                  <Link to="/how">Learn more</Link>
                  {!standalone && !live && (
                    <button type="button" className="plain" onClick={() => window.location.reload()}>
                      Check AI connection <RotateCw />
                    </button>
                  )}
                </p>
              )}
            </div>
            <div className="sheet settings">
              <h2>{label}</h2>
              {quick ? (
                <p>
                  Five questions · No timer
                  <br />
                  Saved in this browser
                </p>
              ) : (
                <>
                  <div className="field">
                    <h3>Starting level</h3>
                    <Segments
                      label="Starting level"
                      values={local ? levels.slice(0, 2) : levels}
                      value={difficulty}
                      onChange={setLevel}
                    />
                  </div>
                  <div className="field">
                    <h3>Questions</h3>
                    <Segments
                      label="Questions"
                      values={local ? [4, 5] : [4, 6, 8, 10, 12, 15]}
                      value={count}
                      onChange={setLength}
                    />
                  </div>
                  <div className="field">
                    <h3>
                      <Timer /> Timer
                    </h3>
                    <Segments
                      label="Timer"
                      values={[0, 10, 15, 20, 30]}
                      format={(n) => (n ? n + 'm' : 'Off')}
                      value={duration}
                      onChange={setDuration}
                    />
                    {duration > 0 && (
                      <p className="hint">
                        Submits automatically after {duration} minutes, including time away.
                      </p>
                    )}
                  </div>
                </>
              )}
              {error && <Alert>{error}</Alert>}
              <button type="submit" className="btn primary">
                {busy ? (
                  <>
                    <LoaderCircle className="spin" />
                    {busy}
                  </>
                ) : (
                  <>
                    {quick ? 'Start quick check' : 'Begin assessment'} <ArrowRight />
                  </>
                )}
              </button>
              {busy && !local && (
                <p role="status" className="hint">
                  Gemini may take a moment. Keep this page open.
                </p>
              )}
              {!local && error && (
                <button
                  type="button"
                  className="plain"
                  onClick={() => {
                    invalidate()
                    setTopic('')
                    setFile(null)
                    setEngine('Local')
                  }}
                >
                  <RotateCw />
                  Try local practice
                </button>
              )}
            </div>
          </fieldset>
        )}
      </form>
      <Link className="plain" to="/how">
        How scoring works <ChevronRight />
      </Link>
    </div>
  )
}
