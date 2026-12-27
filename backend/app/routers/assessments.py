from __future__ import annotations

import hashlib
import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, HTTPException, Response

from ..database import (
    claim_revision,
    create_assessment_record,
    delete_assessment_record,
    get_answers_for_assessment,
    get_assessment_record,
    get_connection,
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
    evaluate_answer_record,
    run_adaptive_turn_agent,
    run_report_agent,
    run_session_init_agent,
)
from ..services.llm import AIConfigurationError
from ..services.scoring import analyze_history_trends

router = APIRouter(prefix="/api/assessments", tags=["assessments"])


def _session_digest(
    response: Response,
    token: Annotated[str | None, Header(alias="X-SkillMate-Session")] = None,
) -> str:
    """A browser-held bearer token separates visitors on a shared demo server."""
    response.headers["Cache-Control"] = "private, no-store"
    if not token:
        return ""
    try:
        parsed = uuid.UUID(token)
        if parsed.version != 4:
            raise ValueError
    except ValueError:
        raise HTTPException(400, "Invalid browser session. Refresh the page and try again.") from None
    return hashlib.sha256(parsed.bytes).hexdigest()


SessionDigest = Annotated[str, Depends(_session_digest)]


def _owned_assessment(assessment_id: str, session: str) -> dict[str, Any]:
    assessment = get_assessment_record(assessment_id, session)
    if not assessment:
        raise HTTPException(404, "Assessment not found in this browser.")
    return assessment


def _validate_answer(question: dict[str, Any], payload: SaveAnswerRequest | NextQuestionRequest) -> None:
    selected = payload.selected_option_ids
    if question["question_type"] == "short_answer":
        if selected:
            raise HTTPException(400, "This question takes a written answer.")
        return
    if (payload.short_answer_text or "").strip():
        raise HTTPException(400, "Choose an option for this question.")
    if question["question_type"] == "mcq" and len(selected) > 1:
        raise HTTPException(400, "Choose only one option.")
    allowed = {opt["id"] for opt in question["options"]}
    if len(set(selected)) != len(selected) or not set(selected).issubset(allowed):
        raise HTTPException(400, "Choose from the listed options.")


def _stale_session() -> HTTPException:
    return HTTPException(409, "This assessment changed in another request. Reload it to continue.")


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
        # The decision log contains scores and misconceptions. Show it only in the final report.
        agent_trace=[],
        agent_state={},
        resume_filename=assessment.get("resume_filename"),
        created_at=assessment["created_at"],
        completed_at=assessment.get("completed_at"),
    )


@router.post("/start", response_model=AssessmentSessionResponse)
def start_assessment(payload: CreateAssessmentRequest, session: SessionDigest) -> AssessmentSessionResponse:
    """
    Execute LangGraph Session Init Graph:
    input_understanding_agent -> assessment_planning_agent -> adaptive_assessment_agent
    -> question_generation_agent -> verify_question_quality (conditional retry loop).
    """
    if not session:
        raise HTTPException(400, "A browser session is required to save an assessment.")
    target = payload.target.strip()
    if not target:
        raise HTTPException(400, "Enter a skill or role to assess.")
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
        raise HTTPException(status_code=502, detail="The AI could not build your assessment. Please try again.") from exc

    assessment_id = str(uuid.uuid4())
    now = utc_now_iso()
    assessment_record = {
        "id": assessment_id,
        "session_digest": session,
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
    first_q = dict(init_result["question"], assessment_id=assessment_id)
    with get_connection() as conn:
        create_assessment_record(conn, assessment_record)
        insert_question_record(conn, first_q)
    return _build_session_response(assessment_record)


@router.get("/history", response_model=HistoryOverviewResponse)
def get_history(session: SessionDigest) -> HistoryOverviewResponse:
    records = list_assessments(session, limit=60) if session else []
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
                overall_score=rec["overall_score"] if rec["coverage_ratio"] else None,
                coverage_ratio=rec["coverage_ratio"],
                skills=rec["skills"],
                strongest_concepts=rep.get("strongest_concepts", []) if rep else [],
                weakest_concepts=rep.get("weakest_concepts", []) if rep else [],
                created_at=rec["created_at"],
                completed_at=rec["completed_at"],
            )
        )

    # A timed-out session with no answers does not measure ability.
    measured = [r for r in completed if r.get("coverage_ratio") and r.get("overall_score") is not None]
    scores = [r["overall_score"] for r in measured]
    avg_score = round(sum(scores) / len(scores), 1) if scores else None

    trends = analyze_history_trends(measured, reports_by_id)
    return HistoryOverviewResponse(
        items=items,
        total_completed=len(completed),
        average_score=avg_score,
        concepts_improved=[ConceptTrendDelta(**c) for c in trends["concepts_improved"]],
        repeated_weaknesses=trends["repeated_weaknesses"],
        comparison_pairs=trends["comparison_pairs"],
    )


@router.get("/{assessment_id}", response_model=AssessmentSessionResponse)
def get_assessment(assessment_id: str, session: SessionDigest) -> AssessmentSessionResponse:
    assessment = _owned_assessment(assessment_id, session)
    return _build_session_response(assessment)


@router.delete("/{assessment_id}")
def delete_assessment(assessment_id: str, session: SessionDigest) -> dict[str, bool]:
    deleted = delete_assessment_record(assessment_id, session)
    if not deleted:
        raise HTTPException(status_code=404, detail="Assessment not found.")
    return {"deleted": True}


@router.post("/{assessment_id}/answer", response_model=SaveAnswerResponse)
def save_answer(assessment_id: str, payload: SaveAnswerRequest, session: SessionDigest) -> SaveAnswerResponse:
    assessment = _owned_assessment(assessment_id, session)
    if assessment["status"] == "completed":
        raise HTTPException(status_code=400, detail="Assessment is already submitted.")

    question = get_question_record(payload.question_id)
    if not question or question["assessment_id"] != assessment_id:
        raise HTTPException(status_code=404, detail="Question not found in this assessment.")

    _validate_answer(question, payload)
    previous = get_answers_for_assessment(assessment_id).get(payload.question_id)
    # Re-saving a flag or re-opening a question must not invalidate a paid rubric evaluation.
    if (
        previous
        and previous["selected_option_ids"] == payload.selected_option_ids
        and (previous["short_answer_text"] or "") == (payload.short_answer_text or "")
    ):
        if previous["flagged"] == payload.flagged:
            return SaveAnswerResponse(saved=True, question_id=question["id"])
        answer = {**previous, "flagged": payload.flagged}
    else:
        evaluation = evaluate_answer_record(
            question, payload.selected_option_ids, payload.short_answer_text, evaluate_text_with_ai=False
        )
        answer = {
            **payload.model_dump(),
            "assessment_id": assessment_id,
            **evaluation,
            "answered_at": utc_now_iso(),
        }

    with get_connection() as conn:
        if not claim_revision(conn, assessment):
            raise _stale_session()
        upsert_answer_record(conn, answer)
    return SaveAnswerResponse(saved=True, question_id=question["id"])


def _turn_response(
    assessment: dict[str, Any],
    question: dict[str, Any] | None,
    count: int,
    action: str | None = None,
) -> NextQuestionResponse:
    public = _to_public_question(question) if question else None
    return NextQuestionResponse(
        completed_generation=public is None,
        question=public,
        current_difficulty=public.difficulty if public else assessment["current_difficulty"],
        adaptive_transition=public.adaptive_reason if public else "All questions are ready for review.",
        questions_generated=count,
        total_questions=assessment["total_questions"],
        adaptive_action=action,
        agent_trace=[],
        agent_state={},
    )


@router.post("/{assessment_id}/next", response_model=NextQuestionResponse)
def generate_next_question(
    assessment_id: str, payload: NextQuestionRequest, session: SessionDigest
) -> NextQuestionResponse:
    """
    Execute LangGraph Adaptive Turn Graph:
    answer_evaluation_agent -> (done | adaptive_assessment_agent
    -> question_generation_agent -> verify_question_quality retry loop).
    """
    assessment = _owned_assessment(assessment_id, session)
    if assessment["status"] == "completed":
        raise HTTPException(status_code=400, detail="Assessment is already submitted.")

    questions = get_questions_for_assessment(assessment_id)
    answers = get_answers_for_assessment(assessment_id)

    index = next((i for i, q in enumerate(questions) if q["id"] == payload.current_question_id), None)
    if index is None:
        raise HTTPException(404, "Question not found in this assessment.")
    current_q = questions[index]
    _validate_answer(current_q, payload)
    if index + 1 < len(questions):
        # Retry after a lost response. Reuse the exact next question without advancing twice.
        return _turn_response(assessment, questions[index + 1], len(questions))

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
        raise HTTPException(502, "The AI could not prepare the next question. Please try again.") from exc

    # No write lock during generation. Commit the evaluation, next question and memory together.
    next_q = turn_result["question"]
    if next_q:
        next_q = dict(next_q, assessment_id=assessment_id)
    with get_connection() as conn:
        if not claim_revision(conn, assessment):
            raise _stale_session()
        if turn_result["eval_result"] is not None:
            upsert_answer_record(conn, {
                "question_id": current_q["id"],
                "assessment_id": assessment_id,
                "selected_option_ids": payload.selected_option_ids,
                "short_answer_text": payload.short_answer_text,
                "flagged": payload.flagged,
                **turn_result["eval_result"],
                "answered_at": utc_now_iso(),
            })
        if next_q:
            insert_question_record(conn, next_q)
        update_assessment_state(
            conn,
            assessment_id,
            current_difficulty=turn_result["next_difficulty"],
            agent_trace=assessment["agent_trace"] + turn_result["trace"],
            agent_state=turn_result["agent_memory"],
        )
    action = turn_result.get("adaptive_action")
    if action in {"probe_weakness", "reinforce_prereq"}:
        action = "follow_up"
    return _turn_response(assessment, next_q, len(questions) + int(bool(next_q)), action)


@router.post("/{assessment_id}/submit", response_model=DiagnosticReportResponse)
def submit_assessment(assessment_id: str, session: SessionDigest) -> DiagnosticReportResponse:
    """
    Execute LangGraph Diagnostic Report Graph:
    knowledge_gap_analysis_agent -> report_generation_agent.
    """
    assessment = _owned_assessment(assessment_id, session)

    existing = get_report_record(assessment_id)
    if existing and assessment["status"] == "completed":
        return DiagnosticReportResponse(**existing)

    questions = get_questions_for_assessment(assessment_id)
    answers = get_answers_for_assessment(assessment_id)

    regraded = []
    try:
        for q in questions:
            ans = answers.get(q["id"])
            if not ans:
                continue
            has_content = bool(ans.get("selected_option_ids")) or bool((ans.get("short_answer_text") or "").strip())
            if has_content and (ans.get("evaluation_status") != "evaluated" or ans.get("score") is None):
                eval_data = evaluate_answer_record(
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
                regraded.append(updated)
                answers[q["id"]] = updated

        metrics, synthesis, rep_trace = run_report_agent(
            assessment=assessment,
            questions=questions,
            answers_by_qid=answers,
        )
    except AIConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail="The AI could not finish your evaluation. Your saved answers are available to retry.") from exc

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

    with get_connection() as conn:
        if not claim_revision(conn, assessment):
            raise _stale_session()
        for answer in regraded:
            upsert_answer_record(conn, answer)
        save_report_record(conn, assessment_id, report.model_dump())
        update_assessment_state(
            conn,
            assessment_id,
            status="completed",
            agent_trace=merged_trace,
            overall_score=metrics["overall_score"],
            coverage_ratio=metrics["coverage_ratio"],
            completed_at=completed_at,
        )
    return report


@router.get("/{assessment_id}/report", response_model=DiagnosticReportResponse)
def get_assessment_report(assessment_id: str, session: SessionDigest) -> DiagnosticReportResponse:
    _owned_assessment(assessment_id, session)
    report = get_report_record(assessment_id)
    if not report:
        raise HTTPException(
            status_code=404,
            detail="Diagnostic report not found. Submit the assessment first.",
        )
    return DiagnosticReportResponse(**report)
