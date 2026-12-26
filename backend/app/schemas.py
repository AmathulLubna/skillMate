from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


AssessmentMode = Literal["skill", "career", "resume"]
Difficulty = Literal["beginner", "intermediate", "advanced"]
QuestionType = Literal["mcq", "multi_select", "short_answer"]
Sufficiency = Literal["sufficient", "limited_evidence", "not_tested"]
MasteryLevel = Literal["strong", "partial", "weak", "not_tested"]


class HealthResponse(BaseModel):
    status: str
    ai_configured: bool
    model: str
    database: str
    langgraph_ready: bool
    message: str


class ExtractedSkill(BaseModel):
    name: str
    category: str
    confidence: float = Field(ge=0.0, le=1.0)
    evidence: str


class ResumeExtractResponse(BaseModel):
    filename: str
    text_length: int
    summary: str
    skills: list[ExtractedSkill]
    agent_note: str


class CreateAssessmentRequest(BaseModel):
    mode: AssessmentMode
    target: str = Field(min_length=1, max_length=160)
    student_name: str | None = Field(default=None, max_length=80)
    difficulty: Difficulty = "intermediate"
    total_questions: int = Field(default=8, ge=4, le=15)
    timer_minutes: int | None = Field(default=None, ge=5, le=120)
    selected_skills: list[str] = Field(default_factory=list)
    resume_filename: str | None = None


class QuestionOption(BaseModel):
    id: str
    text: str


class PublicQuestion(BaseModel):
    id: str
    order_index: int
    skill_name: str
    concept: str
    difficulty: Difficulty
    question_type: QuestionType
    prompt: str
    code_snippet: str | None = None
    options: list[QuestionOption] = Field(default_factory=list)
    adaptive_reason: str
    generated_by_node: str


class PublicAnswerState(BaseModel):
    question_id: str
    selected_option_ids: list[str] = Field(default_factory=list)
    short_answer_text: str | None = None
    flagged: bool = False
    answered_at: str


class ConceptBlueprintItem(BaseModel):
    concept: str
    skill_name: str
    description: str
    weight: float = 1.0
    prerequisites: list[str] = Field(default_factory=list)


class AgentTraceItem(BaseModel):
    step: str
    node: str
    detail: str
    timestamp: str


class AssessmentSessionResponse(BaseModel):
    id: str
    mode: AssessmentMode
    target_label: str
    student_name: str | None = None
    initial_difficulty: Difficulty
    current_difficulty: Difficulty
    total_questions: int
    timer_minutes: int | None = None
    status: str
    skills: list[str]
    concept_blueprint: list[ConceptBlueprintItem]
    questions: list[PublicQuestion]
    answers: dict[str, PublicAnswerState]
    agent_trace: list[AgentTraceItem]
    agent_state: dict[str, Any] = Field(default_factory=dict)
    resume_filename: str | None = None
    created_at: str
    completed_at: str | None = None


class SaveAnswerRequest(BaseModel):
    question_id: str
    selected_option_ids: list[str] = Field(default_factory=list)
    short_answer_text: str | None = None
    flagged: bool = False


class SaveAnswerResponse(BaseModel):
    saved: bool
    question_id: str
    evaluated_preview_score: float | None = None
    difficulty_hint: str | None = None


class NextQuestionRequest(BaseModel):
    current_question_id: str | None = None
    selected_option_ids: list[str] = Field(default_factory=list)
    short_answer_text: str | None = None
    flagged: bool = False


class NextQuestionResponse(BaseModel):
    completed_generation: bool
    question: PublicQuestion | None = None
    current_difficulty: Difficulty
    adaptive_transition: str
    questions_generated: int
    total_questions: int
    adaptive_action: str | None = None
    agent_trace: list[AgentTraceItem]
    agent_state: dict[str, Any] = Field(default_factory=dict)


class ConceptMetric(BaseModel):
    concept: str
    skill_name: str
    score: float | None
    questions_tested: int
    questions_planned: int
    weight_sum: float
    sufficiency: Sufficiency
    mastery_level: MasteryLevel
    note: str


class QuestionReviewItem(BaseModel):
    question_id: str
    order_index: int
    skill_name: str
    concept: str
    difficulty: Difficulty
    question_type: QuestionType
    prompt: str
    code_snippet: str | None = None
    options: list[QuestionOption] = Field(default_factory=list)
    correct_option_ids: list[str] = Field(default_factory=list)
    selected_option_ids: list[str] = Field(default_factory=list)
    short_answer_text: str | None = None
    answered: bool
    score: float | None
    is_correct: bool | None
    explanation: str
    feedback: str | None = None
    misconception: str | None = None
    rubric_breakdown: list[dict[str, Any]] | None = None


class MisconceptionItem(BaseModel):
    concept: str
    misconception: str
    evidence: str
    correction: str


class RecommendationItem(BaseModel):
    priority: Literal["high", "medium", "low"]
    concept: str
    action: str
    practice_idea: str
    why_it_matters: str


class DiagnosticReportResponse(BaseModel):
    assessment_id: str
    mode: AssessmentMode
    target_label: str
    student_name: str | None = None
    initial_difficulty: Difficulty
    final_difficulty: Difficulty
    created_at: str
    completed_at: str
    overall_score: float
    coverage_ratio: float
    answered_count: int
    total_questions: int
    scoring_methodology: str
    executive_summary: str
    readiness_label: str
    concept_metrics: list[ConceptMetric]
    strongest_concepts: list[str]
    partial_concepts: list[str]
    weakest_concepts: list[str]
    insufficient_evidence_concepts: list[str]
    misconceptions: list[MisconceptionItem]
    knowledge_gaps: list[str]
    recommendations: list[RecommendationItem]
    question_reviews: list[QuestionReviewItem]
    agent_trace: list[AgentTraceItem]


class HistoryItem(BaseModel):
    id: str
    mode: AssessmentMode
    target_label: str
    initial_difficulty: Difficulty
    total_questions: int
    status: str
    overall_score: float | None
    coverage_ratio: float | None
    skills: list[str]
    strongest_concepts: list[str]
    weakest_concepts: list[str]
    created_at: str
    completed_at: str | None


class ConceptTrendDelta(BaseModel):
    concept: str
    target_label: str
    previous_score: float | None
    latest_score: float | None
    delta: float | None
    status: Literal["improved", "declined", "unchanged", "repeated_weakness", "new"]


class HistoryOverviewResponse(BaseModel):
    items: list[HistoryItem]
    total_completed: int
    average_score: float | None
    concepts_improved: list[ConceptTrendDelta]
    repeated_weaknesses: list[str]
    comparison_pairs: list[dict[str, Any]]
