import React, { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  Clock,
  Code2,
  FileText,
  FileUp,
  Layers,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react'
import { api, ApiError } from '../lib/api'
import { EvaluatingOverlay } from '../components/EvaluatingOverlay'
import { StatusBanner } from '../components/StatusBanner'
import { Tilt3DCard } from '../components/Tilt3DCard'
import { NeuralCore3D } from '../components/NeuralCore3D'
import type {
  AssessmentMode,
  Difficulty,
  ExtractedSkill,
  HealthResponse,
  ResumeExtractResponse,
} from '../lib/types'

interface InputPageProps {
  health: HealthResponse | null
}

const POPULAR_SKILLS = [
  'Python',
  'Java',
  'C++',
  'SQL',
  'Data Structures and Algorithms',
  'HTML/CSS',
  'JavaScript',
  'React',
  'Machine Learning',
  'DBMS',
  'Operating Systems',
  'Computer Networks',
]

const POPULAR_ROLES = [
  'Python Developer',
  'Full Stack Developer',
  'Data Analyst',
  'AI Engineer',
  'Software Developer',
  'Backend Engineer',
  'Frontend Developer',
  'Machine Learning Engineer',
]

const DIFFICULTIES: Array<{ value: Difficulty; label: string; desc: string }> = [
  { value: 'beginner', label: 'Beginner', desc: 'Core fundamentals & mental models' },
  { value: 'intermediate', label: 'Intermediate', desc: 'Applied reasoning & edge cases' },
  { value: 'advanced', label: 'Advanced', desc: 'Architecture, trade-offs & deep bugs' },
]

export const InputPage: React.FC<InputPageProps> = ({ health }) => {
  const { mode: rawMode } = useParams<{ mode: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const mode: AssessmentMode =
    rawMode === 'career' || rawMode === 'resume' ? rawMode : 'skill'

  const prefilledTarget = searchParams.get('target') || ''

  const [target, setTarget] = useState(prefilledTarget)
  const [studentName, setStudentName] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('intermediate')
  const [totalQuestions, setTotalQuestions] = useState(8)
  const [timerMinutes, setTimerMinutes] = useState<number | null>(15)

  // Resume state
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [resumeTab, setResumeTab] = useState<'upload' | 'paste'>('upload')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [resumeText, setResumeText] = useState('')
  const [dragActive, setDragActive] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [extraction, setExtraction] = useState<ResumeExtractResponse | null>(null)
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])

  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const modeMeta = useMemo(() => {
    if (mode === 'career') {
      return {
        icon: Briefcase,
        badge: 'Career-Based Assessment',
        title: 'What role are you preparing for?',
        subtitle:
          'Our LangGraph agent identifies the core technical skills for this role and generates a balanced diagnostic.',
        placeholder: 'e.g. Full Stack Developer, AI Engineer, Data Analyst...',
      }
    }
    if (mode === 'resume') {
      return {
        icon: FileText,
        badge: 'Resume-Based Verification',
        title: 'Verify the skills listed on your resume',
        subtitle:
          'Upload a PDF resume or paste its text. PyMuPDF + Gemini extract claimed technical skills so we can verify real mastery.',
        placeholder: '',
      }
    }
    return {
      icon: Code2,
      badge: 'Skill-Based Assessment',
      title: 'Which skill would you like to evaluate?',
      subtitle:
        'Pick a core subject or enter any technical skill. Gemini maps it into weighted concepts and builds adaptive questions.',
      placeholder: 'e.g. Python, SQL, System Design, FastAPI...',
    }
  }, [mode])

  const Icon = modeMeta.icon

  const handleExtractResume = async (fileOverride?: File) => {
    const fileToUse = fileOverride ?? (resumeTab === 'upload' ? selectedFile : null)
    const textToUse = resumeTab === 'paste' ? resumeText : ''
    if (!fileToUse && !textToUse.trim()) {
      setError('Please upload a PDF/TXT resume or paste resume text first.')
      return
    }
    setError(null)
    setExtracting(true)
    try {
      const res = await api.extractResume(fileToUse, textToUse)
      setExtraction(res)
      const topSkills = res.skills.slice(0, 6).map((s) => s.name)
      setSelectedSkills(topSkills)
      setTarget(`Resume Verification (${topSkills.slice(0, 3).join(', ')})`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to extract skills from resume.')
    } finally {
      setExtracting(false)
    }
  }

  const toggleSkill = (name: string) => {
    setSelectedSkills((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name],
    )
  }

  const handleFilePick = (file: File | undefined) => {
    if (!file) return
    setSelectedFile(file)
    setExtraction(null)
    setSelectedSkills([])
    setError(null)
  }

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (mode === 'resume') {
      if (selectedSkills.length === 0) {
        setError('Extract skills from your resume and select at least one skill to verify.')
        return
      }
    } else if (!target.trim()) {
      setError(
        mode === 'skill'
          ? 'Please select or enter a technical skill.'
          : 'Please select or enter a target career role.',
      )
      return
    }

    setStarting(true)
    try {
      const session = await api.startAssessment({
        mode,
        target:
          mode === 'resume'
            ? `Resume Skill Verification`
            : target.trim(),
        student_name: studentName.trim() || undefined,
        difficulty,
        total_questions: totalQuestions,
        timer_minutes: timerMinutes,
        selected_skills: mode === 'resume' ? selectedSkills : [],
        resume_filename: mode === 'resume' ? extraction?.filename : undefined,
      })
      navigate(`/assessment/${session.id}`, { state: { session } })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start assessment session.')
      setStarting(false)
    }
  }

  const canStart =
    mode === 'resume' ? selectedSkills.length > 0 : target.trim().length > 0

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 lg:px-8 lg:pt-12">
      {starting && (
        <EvaluatingOverlay
          title="Preparing Your Adaptive Assessment"
          subtitle="LangGraph is decomposing concepts and generating Question 1"
          steps={[
            'Analyzing your target & mapping core concepts',
            'Assigning balanced conceptual weights',
            'Running adaptive question planner',
            'Verifying originality with uniqueness gate',
          ]}
        />
      )}

      <Link
        to="/select"
        className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to assessment modes
      </Link>

      <StatusBanner health={health} error={error} />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="mb-8 flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-cyan-300">
              {modeMeta.badge}
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.025em] text-white sm:text-3xl">
              {modeMeta.title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">{modeMeta.subtitle}</p>
          </div>
        </div>

        {/* Live 3D Holographic Session Blueprint Pass */}
        <Tilt3DCard
          maxTilt={4}
          glowColor={
            difficulty === 'advanced'
              ? 'rgba(244, 63, 94, 0.2)'
              : difficulty === 'beginner'
                ? 'rgba(16, 185, 129, 0.2)'
                : 'rgba(34, 211, 238, 0.22)'
          }
          className="mb-6 rounded-2xl"
        >
          <div className="glass-panel holo-border flex flex-col items-start justify-between gap-4 rounded-2xl px-5 py-3.5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <div className="hidden sm:block">
                <NeuralCore3D
                  size={62}
                  showRings={false}
                  speed={difficulty === 'advanced' ? 1.8 : difficulty === 'beginner' ? 0.65 : 1.1}
                  accent={
                    difficulty === 'advanced'
                      ? 'rose'
                      : difficulty === 'beginner'
                        ? 'emerald'
                        : 'cyan'
                  }
                />
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
                  Live Session Blueprint · {mode}
                </div>
                <div className="mt-0.5 font-display text-sm font-bold text-white sm:text-base">
                  {mode === 'resume'
                    ? selectedSkills.length > 0
                      ? `Verifying ${selectedSkills.slice(0, 3).join(', ')}${selectedSkills.length > 3 ? ` +${selectedSkills.length - 3}` : ''}`
                      : 'Awaiting resume skill extraction'
                    : target.trim() || `Select a ${mode === 'career' ? 'career role' : 'skill'} below`}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="rounded-lg border border-white/10 bg-black/30 px-2.5 py-1 capitalize text-slate-200">
                {difficulty}
              </span>
              <span className="rounded-lg border border-indigo-400/25 bg-indigo-500/10 px-2.5 py-1 text-indigo-200">
                {totalQuestions} Questions
              </span>
              <span className="rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-1 text-cyan-200">
                {timerMinutes ? `${timerMinutes}m Timer` : 'Untimed'}
              </span>
            </div>
          </div>
        </Tilt3DCard>

        <form onSubmit={handleStart} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left main input card */}
          <div className="glass-panel rounded-3xl p-6 sm:p-7 lg:col-span-7">
            {mode !== 'resume' ? (
              <>
                <label
                  htmlFor="target-input"
                  className="block text-xs font-semibold uppercase tracking-[0.1em] text-slate-300"
                >
                  {mode === 'skill' ? 'Target Technical Skill' : 'Desired Career Role'}
                </label>
                <input
                  id="target-input"
                  type="text"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder={modeMeta.placeholder}
                  className="mt-2.5 w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3.5 text-sm text-white placeholder-slate-500 outline-none transition-all focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20"
                />

                <div className="mt-5">
                  <div className="mb-2.5 text-[11px] font-medium text-slate-400">
                    Popular selections
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(mode === 'skill' ? POPULAR_SKILLS : POPULAR_ROLES).map((item) => {
                      const active = target.toLowerCase() === item.toLowerCase()
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setTarget(item)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                            active
                              ? 'border-indigo-400/60 bg-indigo-500/20 text-indigo-100 shadow-[0_0_20px_-6px_rgba(99,102,241,0.7)]'
                              : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white'
                          }`}
                        >
                          {item}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </>
            ) : (
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-300">
                    Resume Input
                  </span>
                  <div className="inline-flex rounded-lg border border-white/[0.08] bg-black/30 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setResumeTab('upload')}
                      className={`rounded-md px-3 py-1 font-medium transition-all ${
                        resumeTab === 'upload'
                          ? 'bg-white/[0.1] text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Upload PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => setResumeTab('paste')}
                      className={`rounded-md px-3 py-1 font-medium transition-all ${
                        resumeTab === 'paste'
                          ? 'bg-white/[0.1] text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Paste Text
                    </button>
                  </div>
                </div>

                {resumeTab === 'upload' ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault()
                      setDragActive(true)
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault()
                      setDragActive(false)
                      handleFilePick(e.dataTransfer.files?.[0])
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-9 text-center transition-all ${
                      dragActive
                        ? 'border-cyan-400 bg-cyan-500/10'
                        : 'border-white/15 bg-black/25 hover:border-indigo-400/50 hover:bg-white/[0.02]'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.txt,.md"
                      className="hidden"
                      onChange={(e) => handleFilePick(e.target.files?.[0])}
                    />
                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-cyan-300">
                      {selectedFile ? <FileUp className="h-5 w-5" /> : <Upload className="h-5 w-5" />}
                    </div>
                    {selectedFile ? (
                      <>
                        <div className="text-sm font-semibold text-white">{selectedFile.name}</div>
                        <div className="mt-1 text-xs text-slate-400">
                          {(selectedFile.size / 1024).toFixed(1)} KB · Click to replace file
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-sm font-semibold text-slate-200">
                          Drop your resume PDF here, or click to browse
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          Text-based PDF, TXT, or MD · Max 8 MB · Processed via PyMuPDF
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <textarea
                    rows={6}
                    value={resumeText}
                    onChange={(e) => setResumeText(e.target.value)}
                    placeholder="Paste your technical skills, projects, and experience from your resume..."
                    className="w-full rounded-2xl border border-white/10 bg-black/40 p-4 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/20"
                  />
                )}

                <button
                  type="button"
                  onClick={() => handleExtractResume()}
                  disabled={
                    extracting ||
                    (resumeTab === 'upload' ? !selectedFile : resumeText.trim().length < 25)
                  }
                  className="btn-secondary mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-cyan-200 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {extracting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Extracting skills with Gemini...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Extract Technical Skills
                    </>
                  )}
                </button>

                {extraction && (
                  <div className="mt-5 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-emerald-300">
                        {extraction.skills.length} Skills Extracted
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {selectedSkills.length} selected for verification
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">{extraction.summary}</p>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {extraction.skills.map((skill: ExtractedSkill) => {
                        const checked = selectedSkills.includes(skill.name)
                        return (
                          <button
                            key={skill.name}
                            type="button"
                            onClick={() => toggleSkill(skill.name)}
                            className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition-all ${
                              checked
                                ? 'border-emerald-400/45 bg-emerald-500/12 text-white'
                                : 'border-white/[0.07] bg-black/25 text-slate-300 hover:border-white/20'
                            }`}
                          >
                            <div
                              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                checked
                                  ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                                  : 'border-white/20'
                              }`}
                            >
                              {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span className="truncate text-xs font-semibold">{skill.name}</span>
                                <span className="font-mono text-[10px] text-slate-400">
                                  {Math.round(skill.confidence * 100)}%
                                </span>
                              </div>
                              <div className="truncate text-[10px] text-slate-400">
                                {skill.category} · {skill.evidence}
                              </div>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-6 border-t border-white/[0.06] pt-5">
              <label
                htmlFor="student-name"
                className="block text-xs font-medium text-slate-400"
              >
                Your name <span className="text-slate-600">(optional, shown on report)</span>
              </label>
              <input
                id="student-name"
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-indigo-400/60"
              />
            </div>
          </div>

          {/* Right session config */}
          <div className="glass-panel flex flex-col justify-between rounded-3xl p-6 sm:p-7 lg:col-span-5">
            <div className="space-y-6">
              <div>
                <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-300">
                  <Layers className="h-3.5 w-3.5 text-indigo-300" />
                  Starting Difficulty
                </div>
                <div className="space-y-2">
                  {DIFFICULTIES.map((d) => {
                    const active = difficulty === d.value
                    return (
                      <button
                        key={d.value}
                        type="button"
                        onClick={() => setDifficulty(d.value)}
                        className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                          active
                            ? 'border-indigo-400/50 bg-indigo-500/15 text-white'
                            : 'border-white/[0.07] bg-white/[0.02] text-slate-300 hover:border-white/20'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-semibold">{d.label}</div>
                          <div className="text-[11px] text-slate-400">{d.desc}</div>
                        </div>
                        <div
                          className={`h-2.5 w-2.5 rounded-full ${
                            active ? 'bg-cyan-400 shadow-[0_0_10px_#22d3ee]' : 'bg-white/10'
                          }`}
                        />
                      </button>
                    )
                  })}
                </div>
                <p className="mt-2 text-[11px] text-slate-500">
                  Difficulty adapts automatically after each answer.
                </p>
              </div>

              <div>
                <div className="mb-2.5 flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-[0.1em] text-slate-300">
                    Questions
                  </span>
                  <span className="font-mono text-cyan-300">{totalQuestions} adaptive</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[6, 8, 10, 12].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setTotalQuestions(count)}
                      className={`rounded-xl border py-2 font-mono text-xs font-semibold transition-all ${
                        totalQuestions === count
                          ? 'border-indigo-400/60 bg-indigo-500/20 text-white'
                          : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white'
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-cyan-300" />
                  Optional Timer
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    { label: 'Off', val: null },
                    { label: '10m', val: 10 },
                    { label: '15m', val: 15 },
                    { label: '20m', val: 20 },
                    { label: '30m', val: 30 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setTimerMinutes(opt.val)}
                      className={`rounded-xl border py-2 font-mono text-[11px] font-medium transition-all ${
                        timerMinutes === opt.val
                          ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={!canStart || starting}
              className="btn-primary mt-8 inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Launch AI Assessment
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}
