import type {
  AssessmentSession,
  CreateAssessmentPayload,
  DiagnosticReport,
  HealthResponse,
  HistoryOverview,
  NextQuestionResponse,
  ResumeExtractResponse,
} from './types'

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
  const url = `${BASE_URL}${path}`
  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    const hint = BASE_URL
      ? `Unable to reach the SKILLMATE AI backend at ${BASE_URL}. Please check the deployed API service and CORS settings.`
      : import.meta.env.DEV
        ? 'Unable to reach the local backend. Start FastAPI on port 8000 or set VITE_API_BASE_URL.'
        : 'Backend API URL is not configured. Set VITE_API_BASE_URL in your deployment environment variables.'
    throw new ApiError(hint, 0)
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`
    try {
      const body = await response.json()
      if (typeof body?.detail === 'string') {
        detail = body.detail
      }
    } catch {
      // Keep default message
    }
    throw new ApiError(detail, response.status)
  }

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
    request<{ saved: boolean; question_id: string; evaluated_preview_score: number | null; difficulty_hint: string | null }>(
      `/api/assessments/${assessmentId}/answer`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    ),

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
