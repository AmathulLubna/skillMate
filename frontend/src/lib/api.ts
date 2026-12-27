import type {
  AssessmentSession,
  CreateAssessmentPayload,
  DiagnosticReport,
  HealthResponse,
  HistoryOverview,
  NextQuestionResponse,
  ResumeExtractResponse,
} from './types'

export const standalone = window.location.protocol === 'file:'

function sessionKey() {
  try {
    const name = 'skillmate:browser'
    const saved = localStorage.getItem(name)
    if (saved) return saved
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    bytes[6] = (bytes[6] & 15) | 64
    bytes[8] = (bytes[8] & 63) | 128
    const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    localStorage.setItem(name, token)
    return token
  } catch {
    throw new Error('Enable site storage and open SkillMate over HTTPS or localhost to save a session.')
  }
}

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
    this.name = 'ApiError'
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (standalone)
    throw new ApiError(
      'The portable version runs locally. Open the connected app for Gemini assessments.',
      0,
    )
  const headers = new Headers(init?.headers)
  if (path.startsWith('/api/assessments')) headers.set('X-SkillMate-Session', sessionKey())
  const controller = new AbortController()
  const timeout = window.setTimeout(
    () => controller.abort(),
    path === '/api/health' ? 8000 : path.endsWith('/history') ? 10000 : 210000,
  )
  let response: Response
  try {
    response = await fetch(BASE_URL + path, { ...init, headers, signal: controller.signal })
  } catch {
    throw new ApiError(
      controller.signal.aborted
        ? 'The service took too long to respond. Try again.'
        : 'We couldn’t reach the server. Check your connection and try again.',
      0,
    )
  } finally {
    window.clearTimeout(timeout)
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    const fallback =
      response.status === 429
        ? 'Too many requests. Wait a moment and try again.'
        : 'The assessment service is unavailable. Try again or start a local check.'
    throw new ApiError(typeof data?.detail === 'string' ? data.detail : fallback, response.status)
  }
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new ApiError('No assessment server is connected.', 0)
  return (await response.json()) as T
}

export const api = {
  health: () => request<HealthResponse>('/api/health'),

  extractResume: (file: File | null, resumeText?: string) => {
    const formData = new FormData()
    if (file) formData.append('file', file)
    if (resumeText && resumeText.trim()) formData.append('resume_text', resumeText.trim())
    return request<ResumeExtractResponse>('/api/resume/extract', {
      method: 'POST',
      body: formData,
    })
  },

  startAssessment: (payload: CreateAssessmentPayload) =>
    request<AssessmentSession>('/api/assessments/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getAssessment: (id: string) => request<AssessmentSession>(`/api/assessments/${id}`),

  saveAnswer: (
    assessmentId: string,
    payload: {
      question_id: string
      selected_option_ids: string[]
      short_answer_text?: string | null
      flagged?: boolean
    },
  ) =>
    request<{
      saved: boolean
      question_id: string
      evaluated_preview_score: number | null
      difficulty_hint: string | null
    }>(`/api/assessments/${assessmentId}/answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  nextQuestion: (
    assessmentId: string,
    payload: {
      current_question_id: string | null
      selected_option_ids: string[]
      short_answer_text?: string | null
      flagged?: boolean
    },
  ) =>
    request<NextQuestionResponse>(`/api/assessments/${assessmentId}/next`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  submitAssessment: (assessmentId: string) =>
    request<DiagnosticReport>(`/api/assessments/${assessmentId}/submit`, {
      method: 'POST',
    }),

  getReport: (assessmentId: string) =>
    request<DiagnosticReport>(`/api/assessments/${assessmentId}/report`),

  getHistory: () => request<HistoryOverview>('/api/assessments/history'),

  deleteAssessment: (assessmentId: string) =>
    request<{ deleted: boolean }>(`/api/assessments/${assessmentId}`, {
      method: 'DELETE',
    }),
}
