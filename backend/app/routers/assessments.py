from __future__ import annotations

import uuid
from typing import Any

from fastapi import APIRouter, HTTPException

from ..database import (
    create_assessment_record,
    delete_assessment_record,
    get_answers_for_assessment,
    get_assessment_record,
    get_question_record,
    get_questions_for_assessment,
    get_report_record,
    insert_question_record,
    list_assessments,
    save_report_record,
    update_assessment_state,
    upsert_answer_record,
    utc_now_iso,
)
from ..schemas import (
    AgentTraceItem,
    AssessmentSessionResponse,
    ConceptBlueprintItem,
    ConceptMetric,
    ConceptTrendDelta,
    CreateAssessmentRequest,
    DiagnosticReportResponse,
    HistoryItem,
    HistoryOverviewResponse,
    MisconceptionItem,
    NextQuestionRequest,
    NextQuestionResponse,
    PublicAnswerState,
    PublicQuestion,
    QuestionOption,
    QuestionReviewItem,
    RecommendationItem,
    SaveAnswerRequest,
    SaveAnswerResponse,
)
from ..services.assessment_agent import (
    evaluate_short_answer,
    run_adaptive_turn_agent,
    run_report_agent,
    run_session_init_agent,
)
from ..services.llm import AIConfigurationError
from ..services.scoring import (
    analyze_history_trends,
    grade_mcq,
    grade_multi_select,
    step_difficulty,
)

router = APIRouter(prefix="/api/assessments", tags=["assessments"])


def _to_public_question(q: dict[str, Any]) -> PublicQuestion:
    return PublicQuestion(
        id=q["id"],
        order_index=q["order_index"],
        skill_name=q["skill_name"],
        concept=q["concept"],
        difficulty=q["difficulty"],
        question_type=q["question_type"],
        prompt=q["prompt"],
        code_snippet=q.get("code_snippet"),
        options=[QuestionOption(**opt) for opt in q.get("options", [])],
        adaptive_reason=q["adaptive_reason"],
        generated_by_node=q["generated_by_node"],
    )


def _to_public_answer(a: dict[str, Any]) -> PublicAnswerState:
    return PublicAnswerState(
        question_id=a["question_id"],
        selected_option_ids=a.get("selected_option_ids", []),
        short_answer_text=a.get("short_answer_text"),
        flagged=bool(a.get("flagged")),
        answered_at=a["answered_at"],
    )


def _evaluate_answer_record(
    question: dict[str, Any],
    selected_option_ids: list[str],
    short_answer_text: str | None,
    *,
    evaluate_text_with_ai: bool = True,
) -> dict[str, Any]:
    q_type = question["question_type"]
    if q_type == "mcq":
        if not selected_option_ids:
            return {"score": None, "is_correct": None, "evaluation_status": "pending", "feedback": None, "misconception": None, "rubric_breakdown": None}
        score, is_correct = grade_mcq(selected_option_ids, question["correct_option_ids"])
        dm = question.get("distractor_misconceptions") or {}
        misconception = None if is_correct else dm.get(selected_option_ids[0])
        return {
            "score": score,
            "is_correct": is_correct,
            "evaluation_status": "evaluated",
            "feedback": "Correct conceptual reasoning." if is_correct else question["explanation"],
            "misconception": misconception,
            "rubric_breakdown": None,
        }
    if q_type == "multi_select":
        if not selected_option_ids:
            return {"score": None, "is_correct": None, "evaluation_status": "pending", "feedback": None, "misconception": None, "rubric_breakdown": None}
        score, is_correct = grade_multi_select(selected_option_ids, question["correct_option_ids"])
        if is_correct:
            fb = "All correct options identified."
            misconception = None
        else:
            missed = set(question["correct_option_ids"]) - set(selected_option_ids)
            extra = set(selected_option_ids) - set(question["correct_option_ids"])
            parts = []
            if missed:
                parts.append(f"missed {', '.join(sorted(missed))}")
            if extra:
                parts.append(f"included incorrect {', '.join(sorted(extra))}")
            misconception = f"Partial understanding of {question['concept']} ({'; '.join(parts)})."
            fb = f"Partial credit ({score:.0f}%): {'; '.join(parts)}. {question['explanation']}"
        return {
            "score": score,
            "is_correct": is_correct,
            "evaluation_status": "evaluated",
            "feedback": fb,
            "misconception": misconception,
            "rubric_breakdown": None,
        }
    # short_answer
    cleaned = (short_answer_text or "").strip()
    if not cleaned:
        return {"score": None, "is_correct": None, "evaluation_status": "pending", "feedback": None, "misconception": None, "rubric_breakdown": None}
    if not evaluate_text_with_ai:
        return {"score": None, "is_correct": None, "evaluation_status": "pending", "feedback": None, "misconception": None, "rubric_breakdown": None}
    ai_eval = evaluate_short_answer(question, cleaned)
    return {
        "score": float(ai_eval.score),
        "is_correct": ai_eval.is_correct,
        "evaluation_status": "evaluated",
        "feedback": ai_eval.feedback,
        "misconception": ai_eval.misconception,
        "rubric_breakdown": [c.model_dump() for c in ai_eval.rubric_breakdown],
    }


def _build_session_response(assessment: dict[str, Any]) -> AssessmentSessionResponse:
    questions = get_questions_for_assessment(assessment["id"])
    answers = get_answers_for_assessment(assessment["id"])
    return AssessmentSessionResponse(
        id=assessment["id"],
        mode=assessment["mode"],
        target_label=assessment["target_label"],
        student_name=assessment.get("student_name"),
        initial_difficulty=assessment["initial_difficulty"],
        current_difficulty=assessment["current_difficulty"],
        total_questions=assessment["total_questions"],
        timer_minutes=assessment.get("timer_minutes"),
        status=assessment["status"],
        skills=assessment["skills"],
        concept_blueprint=[ConceptBlueprintItem(**c) for c in assessment["concept_blueprint"]],
        questions=[_to_public_question(q) for q in questions],
        answers={qid: _to_public_answer(ans) for qid, ans in answers.items()},
        agent_trace=[AgentTraceItem(**t) for t in assessment["agent_trace"]],
        agent_state=assessment.get("agent_state") or {},
        resume_filename=assessment.get("resume_filename"),
        created_at=assessment["created_at"],
        completed_at=assessment.get("completed_at"),
    )


@router.post("/start", response_model=AssessmentSessionResponse)
def start_assessment(payload: CreateAssessmentRequest) -> AssessmentSessionResponse:
    """
    Execute LangGraph Session Init Graph:
    input_understanding_agent -> assessment_planning_agent -> adaptive_assessment_agent
    -> question_generation_agent -> verify_question_quality (conditional retry loop).
    """
    target = payload.target.strip()
    if payload.mode == "resume" and not payload.selected_skills:
        raise HTTPException(
            status_code=400,
            detail="Select at least one extracted skill to verify from the resume.",
        )

    try:
        init_result = run_session_init_agent(
            mode=payload.mode,
            target=target,
            selected_skills=payload.selected_skills,
            difficulty=payload.difficulty,
            total_questions=payload.total_questions,
        )
    except AIConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to initialize AI assessment agent: {exc}") from exc

    assessment_id = str(uuid.uuid4())
    now = utc_now_iso()
    assessment_record = {
        "id": assessment_id,
        "mode": payload.mode,
        "target_label": init_result["target_label"],
        "student_name": (payload.student_name or "").strip() or None,
        "initial_difficulty": payload.difficulty,
        "current_difficulty": init_result["current_difficulty"],
        "total_questions": payload.total_questions,
        "timer_minutes": payload.timer_minutes,
        "status": "in_progress",
        "skills": init_result["skills"],
        "concept_blueprint": init_result["concept_blueprint"],
        "agent_trace": init_result["trace"],
        "agent_state": init_result["agent_memory"],
        "resume_filename": payload.resume_filename,
        "created_at": now,
    }
    create_assessment_record(assessment_record)

    first_q = dict(init_result["question"])
    first_q["assessment_id"] = assessment_id
    insert_question_record(first_q)

    refreshed = get_assessment_record(assessment_id)
    assert refreshed is not None
    return _build_session_response(refreshed)


@router.get("/history", response_model=HistoryOverviewResponse)
def get_history() -> HistoryOverviewResponse:
    records = list_assessments(limit=60)
    completed = [r for r in records if r["status"] == "completed"]
    reports_by_id: dict[str, dict[str, Any]] = {}
    for rec in completed:
        rep = get_report_record(rec["id"])
        if rep:
            reports_by_id[rec["id"]] = rep

    items: list[HistoryItem] = []
    for rec in records:
        rep = reports_by_id.get(rec["id"])
        items.append(
            HistoryItem(
                id=rec["id"],
                mode=rec["mode"],
                target_label=rec["target_label"],
                initial_difficulty=rec["initial_difficulty"],
                total_questions=rec["total_questions"],
                status=rec["status"],
                overall_score=rec["overall_score"],
                coverage_ratio=rec["coverage_ratio"],
                skills=rec["skills"],
                strongest_concepts=rep.get("strongest_concepts", []) if rep else [],
                weakest_concepts=rep.get("weakest_concepts", []) if rep else [],
                created_at=rec["created_at"],
                completed_at=rec["completed_at"],
            )
        )

    scores = [r["overall_score"] for r in completed if r.get("overall_score") is not None]
    avg_score = round(sum(scores) / len(scores), 1) if scores else None

    trends = analyze_history_trends(completed, reports_by_id)
    return HistoryOverviewResponse(
        items=items,
        total_completed=len(completed),
        average_score=avg_score,
        concepts_improved=[ConceptTrendDelta(**c) for c in trends["concepts_improved"]],
        repeated_weaknesses=trends["repeated_weaknesses"],
        comparison_pairs=trends["comparison_pairs"],
    )


@router.get("/{assessment_id}", response_model=AssessmentSessionResponse)
def get_assessment(assessment_id: str) -> AssessmentSessionResponse:
    assessment = get_assessment_record(assessment_id)
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found.")
    return _build_session_response(assessment)


@router.delete("/{assessment_id}")
def delete_assessment(assessment_id: str) -> dict[str, bool]:
    deleted = delete_assessment_record(assessment_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Assessment not found.")
    return {"deleted": True}


@router.post("/{assessment_id}/answer", response_model=SaveAnswerResponse)
def save_answer(assessment_id: str, payload: SaveAnswerRequest) -> SaveAnswerResponse:
    assessment = get_assessment_record(assessment_id)
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found.")
    if assessment["status"] == "completed":
        raise HTTPException(status_code=400, detail="Assessment is already submitted.")

    question = get_question_record(payload.question_id)
    if not question or question["assessment_id"] != assessment_id:
        raise HTTPException(status_code=404, detail="Question not found in this assessment.")

    eval_data = _evaluate_answer_record(
        question,
        payload.selected_option_ids,
        payload.short_answer_text,
        evaluate_text_with_ai=False,
    )

    upsert_answer_record(
        {
            "question_id": question["id"],
            "assessment_id": assessment_id,
            "selected_option_ids": payload.selected_option_ids,
            "short_answer_text": payload.short_answer_text,
            "flagged": payload.flagged,
            **eval_data,
            "answered_at": utc_now_iso(),
        }
    )

    hint = None
    if eval_data["score"] is not None:
        _, hint = step_difficulty(assessment["current_difficulty"], eval_data["score"])

    return SaveAnswerResponse(
        saved=True,
        question_id=question["id"],
        evaluated_preview_score=eval_data["score"],
        difficulty_hint=hint,
    )


@router.post("/{assessment_id}/next", response_model=NextQuestionResponse)
def generate_next_question(
    assessment_id: str, payload: NextQuestionRequest
) -> NextQuestionResponse:
    """
    Execute LangGraph Adaptive Turn Graph:
    answer_evaluation_agent -> (done | adaptive_assessment_agent
    -> question_generation_agent -> verify_question_quality retry loop).
    """
    assessment = get_assessment_record(assessment_id)
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found.")
    if assessment["status"] == "completed":
        raise HTTPException(status_code=400, detail="Assessment is already submitted.")

    questions = get_questions_for_assessment(assessment_id)
    answers = get_answers_for_assessment(assessment_id)

    current_q: dict[str, Any] | None = None
    if payload.current_question_id:
        q = get_question_record(payload.current_question_id)
        if q and q["assessment_id"] == assessment_id:
            current_q = q

    try:
        turn_result = run_adaptive_turn_agent(
            assessment=assessment,
            previous_questions=questions,
            answers_by_qid=answers,
            current_question=current_q,
            selected_option_ids=payload.selected_option_ids,
            short_answer_text=payload.short_answer_text,
            flagged=payload.flagged,
        )
    except AIConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Adaptive agent turn failed: {exc}") from exc

    # Persist evaluated answer from answer_evaluation_agent
    if current_q and turn_result["eval_result"] is not None:
        upsert_answer_record(
            {
                "question_id": current_q["id"],
                "assessment_id": assessment_id,
                "selected_option_ids": payload.selected_option_ids,
                "short_answer_text": payload.short_answer_text,
                "flagged": payload.flagged,
                **turn_result["eval_result"],
                "answered_at": utc_now_iso(),
            }
        )

    merged_trace = assessment["agent_trace"] + turn_result["trace"]

    if turn_result["stop_generation"] or not turn_result["question"]:
        update_assessment_state(
            assessment_id,
            agent_trace=merged_trace,
            agent_state=turn_result["agent_memory"],
        )
        return NextQuestionResponse(
            completed_generation=True,
            question=None,
            current_difficulty=assessment["current_difficulty"],
            adaptive_transition=turn_result["adaptive_transition"],
            questions_generated=len(questions),
            total_questions=assessment["total_questions"],
            adaptive_action=turn_result.get("adaptive_action"),
            agent_trace=[AgentTraceItem(**t) for t in merged_trace],
            agent_state=turn_result["agent_memory"],
        )

    next_q = dict(turn_result["question"])
    next_q["assessment_id"] = assessment_id
    insert_question_record(next_q)

    update_assessment_state(
        assessment_id,
        current_difficulty=turn_result["next_difficulty"],
        agent_trace=merged_trace,
        agent_state=turn_result["agent_memory"],
    )

    return NextQuestionResponse(
        completed_generation=False,
        question=_to_public_question(next_q),
        current_difficulty=turn_result["next_difficulty"],
        adaptive_transition=turn_result["adaptive_transition"],
        questions_generated=len(questions) + 1,
        total_questions=assessment["total_questions"],
        adaptive_action=turn_result.get("adaptive_action"),
        agent_trace=[AgentTraceItem(**t) for t in merged_trace],
        agent_state=turn_result["agent_memory"],
    )


@router.post("/{assessment_id}/submit", response_model=DiagnosticReportResponse)
def submit_assessment(assessment_id: str) -> DiagnosticReportResponse:
    """
    Execute LangGraph Diagnostic Report Graph:
    knowledge_gap_analysis_agent -> report_generation_agent.
    """
    assessment = get_assessment_record(assessment_id)
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found.")

    existing = get_report_record(assessment_id)
    if existing and assessment["status"] == "completed":
        return DiagnosticReportResponse(**existing)

    questions = get_questions_for_assessment(assessment_id)
    answers = get_answers_for_assessment(assessment_id)

    try:
        for q in questions:
            ans = answers.get(q["id"])
            if not ans:
                continue
            has_content = bool(ans.get("selected_option_ids")) or bool((ans.get("short_answer_text") or "").strip())
            if has_content and (ans.get("evaluation_status") != "evaluated" or ans.get("score") is None):
                eval_data = _evaluate_answer_record(
                    q,
                    ans.get("selected_option_ids", []),
                    ans.get("short_answer_text"),
                    evaluate_text_with_ai=True,
                )
                updated = {
                    **ans,
                    **eval_data,
                    "answered_at": ans["answered_at"],
                }
                upsert_answer_record(updated)
                answers[q["id"]] = updated

        metrics, synthesis, rep_trace = run_report_agent(
            assessment=assessment,
            questions=questions,
            answers_by_qid=answers,
        )
    except AIConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Diagnostic evaluation failed: {exc}") from exc

    completed_at = utc_now_iso()
    merged_trace = assessment["agent_trace"] + rep_trace

    question_reviews: list[QuestionReviewItem] = []
    for q in questions:
        ans = answers.get(q["id"])
        answered = bool(
            ans
            and (
                bool(ans.get("selected_option_ids"))
                or bool((ans.get("short_answer_text") or "").strip())
            )
        )
        question_reviews.append(
            QuestionReviewItem(
                question_id=q["id"],
                order_index=q["order_index"],
                skill_name=q["skill_name"],
                concept=q["concept"],
                difficulty=q["difficulty"],
                question_type=q["question_type"],
                prompt=q["prompt"],
                code_snippet=q.get("code_snippet"),
                options=[QuestionOption(**opt) for opt in q.get("options", [])],
                correct_option_ids=q.get("correct_option_ids", []),
                selected_option_ids=ans.get("selected_option_ids", []) if ans else [],
                short_answer_text=ans.get("short_answer_text") if ans else None,
                answered=answered,
                score=ans.get("score") if (ans and answered) else None,
                is_correct=ans.get("is_correct") if (ans and answered) else None,
                explanation=q["explanation"],
                feedback=ans.get("feedback") if ans else None,
                misconception=ans.get("misconception") if ans else None,
                rubric_breakdown=ans.get("rubric_breakdown") if ans else None,
            )
        )

    report = DiagnosticReportResponse(
        assessment_id=assessment_id,
        mode=assessment["mode"],
        target_label=assessment["target_label"],
        student_name=assessment.get("student_name"),
        initial_difficulty=assessment["initial_difficulty"],
        final_difficulty=assessment["current_difficulty"],
        created_at=assessment["created_at"],
        completed_at=completed_at,
        overall_score=metrics["overall_score"],
        coverage_ratio=metrics["coverage_ratio"],
        answered_count=metrics["answered_count"],
        total_questions=metrics["total_questions"],
        scoring_methodology=metrics["scoring_methodology"],
        executive_summary=synthesis.executive_summary,
        readiness_label=metrics["readiness_label"],
        concept_metrics=[ConceptMetric(**m) for m in metrics["concept_metrics"]],
        strongest_concepts=metrics["strongest_concepts"],
        partial_concepts=metrics["partial_concepts"],
        weakest_concepts=metrics["weakest_concepts"],
        insufficient_evidence_concepts=metrics["insufficient_evidence_concepts"],
        misconceptions=[MisconceptionItem(**m.model_dump()) for m in synthesis.misconceptions],
        knowledge_gaps=synthesis.knowledge_gaps,
        recommendations=[RecommendationItem(**r.model_dump()) for r in synthesis.recommendations],
        question_reviews=question_reviews,
        agent_trace=[AgentTraceItem(**t) for t in merged_trace],
    )

    save_report_record(assessment_id, report.model_dump())
    update_assessment_state(
        assessment_id,
        status="completed",
        agent_trace=merged_trace,
        overall_score=metrics["overall_score"],
        coverage_ratio=metrics["coverage_ratio"],
        completed_at=completed_at,
    )
    return report


@router.get("/{assessment_id}/report", response_model=DiagnosticReportResponse)
def get_assessment_report(assessment_id: str) -> DiagnosticReportResponse:
    report = get_report_record(assessment_id)
    if not report:
        raise HTTPException(
            status_code=404,
            detail="Diagnostic report not found. Submit the assessment first.",
        )
    return DiagnosticReportResponse(**report)
