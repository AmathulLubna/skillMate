export type AssessmentMode = 'skill' | 'career' | 'resume'
export type Difficulty = 'beginner' | 'intermediate' | 'advanced'
export type QuestionType = 'mcq' | 'multi_select' | 'short_answer'
export type Sufficiency = 'sufficient' | 'limited_evidence' | 'not_tested'
export type MasteryLevel = 'strong' | 'partial' | 'weak' | 'not_tested'

export interface HealthResponse {
  status: string
  ai_configured: boolean
  model: string
  database: string
  langgraph_ready: boolean
  message: string
}

export interface ExtractedSkill {
  name: string
  category: string
  confidence: number
  evidence: string
}

export interface ResumeExtractResponse {
  filename: string
  text_length: number
  summary: string
  skills: ExtractedSkill[]
  agent_note: string
}

export interface QuestionOption {
  id: string
  text: string
}

export interface PublicQuestion {
  id: string
  order_index: number
  skill_name: string
  concept: string
  difficulty: Difficulty
  question_type: QuestionType
  prompt: string
  code_snippet?: string | null
  options: QuestionOption[]
  adaptive_reason: string
  generated_by_node: string
}

export interface PublicAnswerState {
  question_id: string
  selected_option_ids: string[]
  short_answer_text?: string | null
  flagged: boolean
  answered_at: string
}

export interface ConceptBlueprintItem {
  concept: string
  skill_name: string
  description: string
  weight: number
  prerequisites?: string[]
}

export interface AgentTraceItem {
  step: string
  node: string
  detail: string
  timestamp: string
}

export interface AssessmentSession {
  id: string
  mode: AssessmentMode
  target_label: string
  student_name?: string | null
  initial_difficulty: Difficulty
  current_difficulty: Difficulty
  total_questions: number
  timer_minutes?: number | null
  status: string
  skills: string[]
  concept_blueprint: ConceptBlueprintItem[]
  questions: PublicQuestion[]
  answers: Record<string, PublicAnswerState>
  agent_trace: AgentTraceItem[]
  agent_state?: Record<string, unknown>
  resume_filename?: string | null
  created_at: string
  completed_at?: string | null
}

export interface CreateAssessmentPayload {
  mode: AssessmentMode
  target: string
  student_name?: string
  difficulty: Difficulty
  total_questions: number
  timer_minutes?: number | null
  selected_skills?: string[]
  resume_filename?: string
}

export interface NextQuestionResponse {
  completed_generation: boolean
  question: PublicQuestion | null
  current_difficulty: Difficulty
  adaptive_transition: string
  questions_generated: number
  total_questions: number
  adaptive_action?: string | null
  agent_trace: AgentTraceItem[]
  agent_state?: Record<string, unknown>
}

export interface ConceptMetric {
  concept: string
  skill_name: string
  score: number | null
  questions_tested: number
  questions_planned: number
  weight_sum: number
  sufficiency: Sufficiency
  mastery_level: MasteryLevel
  note: string
}

export interface QuestionReviewItem {
  question_id: string
  order_index: number
  skill_name: string
  concept: string
  difficulty: Difficulty
  question_type: QuestionType
  prompt: string
  code_snippet?: string | null
  options: QuestionOption[]
  correct_option_ids: string[]
  selected_option_ids: string[]
  short_answer_text?: string | null
  answered: boolean
  score: number | null
  is_correct: boolean | null
  explanation: string
  feedback?: string | null
  misconception?: string | null
  rubric_breakdown?: Array<{ criterion: string; score: number; comment: string }> | null
}

export interface MisconceptionItem {
  concept: string
  misconception: string
  evidence: string
  correction: string
}

export interface RecommendationItem {
  priority: 'high' | 'medium' | 'low'
  concept: string
  action: string
  practice_idea: string
  why_it_matters: string
}

export interface DiagnosticReport {
  assessment_id: string
  mode: AssessmentMode
  target_label: string
  student_name?: string | null
  initial_difficulty: Difficulty
  final_difficulty: Difficulty
  created_at: string
  completed_at: string
  overall_score: number
  coverage_ratio: number
  answered_count: number
  total_questions: number
  scoring_methodology: string
  executive_summary: string
  readiness_label: string
  concept_metrics: ConceptMetric[]
  strongest_concepts: string[]
  partial_concepts: string[]
  weakest_concepts: string[]
  insufficient_evidence_concepts: string[]
  misconceptions: MisconceptionItem[]
  knowledge_gaps: string[]
  recommendations: RecommendationItem[]
  question_reviews: QuestionReviewItem[]
  agent_trace: AgentTraceItem[]
}

export interface HistoryItem {
  id: string
  mode: AssessmentMode
  target_label: string
  initial_difficulty: Difficulty
  total_questions: number
  status: string
  overall_score: number | null
  coverage_ratio: number | null
  skills: string[]
  strongest_concepts: string[]
  weakest_concepts: string[]
  created_at: string
  completed_at: string | null
}

export interface ConceptTrendDelta {
  concept: string
  target_label: string
  previous_score: number | null
  latest_score: number | null
  delta: number | null
  status: 'improved' | 'declined' | 'unchanged' | 'repeated_weakness' | 'new'
}

export interface ComparisonPair {
  target_label: string
  previous_id: string
  latest_id: string
  previous_score: number | null
  latest_score: number | null
  score_delta: number
  previous_date: string
  latest_date: string
  concept_deltas: ConceptTrendDelta[]
}

export interface HistoryOverview {
  items: HistoryItem[]
  total_completed: number
  average_score: number | null
  concepts_improved: ConceptTrendDelta[]
  repeated_weaknesses: string[]
  comparison_pairs: ComparisonPair[]
}
