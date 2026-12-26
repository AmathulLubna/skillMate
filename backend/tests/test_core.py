from __future__ import annotations

import pymupdf
from fastapi.testclient import TestClient

from app import database
from app.main import app
from app.services import assessment_agent
from app.services.resume_parser import extract_text_from_pdf_bytes
from app.services.scoring import (
    analyze_history_trends,
    compute_adaptive_difficulty,
    compute_transparent_metrics,
    grade_mcq,
    grade_multi_select,
    step_difficulty,
)


def test_grade_mcq():
    assert grade_mcq(["B"], ["B"]) == (100.0, True)
    assert grade_mcq(["A"], ["B"]) == (0.0, False)
    assert grade_mcq([], ["B"]) == (0.0, False)


def test_grade_multi_select_partial_and_penalty():
    assert grade_multi_select(["A", "C"], ["A", "C"]) == (100.0, True)
    assert grade_multi_select(["A"], ["A", "C"]) == (50.0, False)
    assert grade_multi_select(["A", "B"], ["A", "C"]) == (0.0, False)
    assert grade_multi_select(["A", "B", "C", "D"], ["A", "C"]) == (0.0, False)


def test_step_difficulty():
    d, _ = step_difficulty("intermediate", 95)
    assert d == "advanced"
    d, _ = step_difficulty("intermediate", 30)
    assert d == "beginner"
    d, _ = step_difficulty("intermediate", 65)
    assert d == "intermediate"


def test_gradual_adaptive_difficulty_respects_beginner_level():
    # Single strong answer does NOT jump beginner -> intermediate immediately
    d, _ = compute_adaptive_difficulty(
        initial_difficulty="beginner",
        current_difficulty="beginner",
        last_score=100.0,
        correct_streak=1,
        wrong_streak=0,
        questions_asked=1,
    )
    assert d == "beginner"

    # Two consecutive strong answers gently step beginner -> intermediate
    d, _ = compute_adaptive_difficulty(
        initial_difficulty="beginner",
        current_difficulty="beginner",
        last_score=100.0,
        correct_streak=2,
        wrong_streak=0,
        questions_asked=2,
    )
    assert d == "intermediate"

    # Beginner baseline caps at intermediate early on (never jumps abruptly to advanced)
    d, _ = compute_adaptive_difficulty(
        initial_difficulty="beginner",
        current_difficulty="intermediate",
        last_score=100.0,
        correct_streak=3,
        wrong_streak=0,
        questions_asked=3,
    )
    assert d == "intermediate"

    # Two weak answers on intermediate step down to beginner
    d, _ = compute_adaptive_difficulty(
        initial_difficulty="intermediate",
        current_difficulty="intermediate",
        last_score=0.0,
        correct_streak=0,
        wrong_streak=2,
        questions_asked=2,
    )
    assert d == "beginner"


def test_transparent_concept_metrics_and_sufficiency():
    blueprint = [
        {"concept": "Variables", "skill_name": "Python", "description": "", "weight": 1.0},
        {"concept": "OOP", "skill_name": "Python", "description": "", "weight": 1.0},
        {"concept": "Async", "skill_name": "Python", "description": "", "weight": 1.0},
    ]
    questions = [
        {"id": "q1", "concept": "Variables", "skill_name": "Python", "difficulty": "beginner"},
        {"id": "q2", "concept": "Variables", "skill_name": "Python", "difficulty": "intermediate"},
        {"id": "q3", "concept": "OOP", "skill_name": "Python", "difficulty": "advanced"},
    ]
    answers = {
        "q1": {"selected_option_ids": ["A"], "score": 100.0},
        "q2": {"selected_option_ids": ["B"], "score": 80.0},
        "q3": {"selected_option_ids": ["C"], "score": 20.0},
    }
    metrics = compute_transparent_metrics(blueprint, questions, answers)

    by_name = {m["concept"]: m for m in metrics["concept_metrics"]}
    assert by_name["Variables"]["sufficiency"] == "sufficient"
    assert by_name["Variables"]["mastery_level"] == "strong"
    assert by_name["OOP"]["sufficiency"] == "limited_evidence"
    assert by_name["OOP"]["mastery_level"] == "weak"
    assert by_name["Async"]["sufficiency"] == "not_tested"
    assert by_name["Async"]["score"] is None
    assert "Async" in metrics["insufficient_evidence_concepts"]


def test_adaptive_progress_prereq_and_weakness_followup():
    blueprint = [
        {"concept": "Variables", "skill_name": "Python", "description": "", "weight": 1.0, "prerequisites": []},
        {"concept": "Loops", "skill_name": "Python", "description": "", "weight": 1.2, "prerequisites": ["Variables"]},
        {"concept": "Functions", "skill_name": "Python", "description": "", "weight": 1.0, "prerequisites": ["Variables"]},
    ]
    # Failed Loops while Variables is untested -> reinforce_prereq
    res = assessment_agent.analyze_student_progress.invoke(
        {
            "blueprint": blueprint,
            "asked_concepts": ["Loops"],
            "concept_scores": {"Loops": [0.0]},
            "weak_concept_queue": ["Loops"],
            "probed_counts": {},
            "initial_difficulty": "beginner",
            "question_index": 1,
            "total_questions": 6,
        }
    )
    assert res["action"] == "reinforce_prereq"
    assert res["concept"] == "Variables"

    # Once Variables is tested, failed Loops gets targeted follow-up (probe_weakness)
    res2 = assessment_agent.analyze_student_progress.invoke(
        {
            "blueprint": blueprint,
            "asked_concepts": ["Variables", "Loops"],
            "concept_scores": {"Variables": [100.0], "Loops": [0.0]},
            "weak_concept_queue": ["Loops"],
            "probed_counts": {},
            "initial_difficulty": "beginner",
            "question_index": 2,
            "total_questions": 6,
        }
    )
    assert res2["action"] == "probe_weakness"
    assert res2["concept"] == "Loops"
    assert res2["question_type"] == "mcq"


def test_question_quality_and_uniqueness_gates():
    # Good short beginner question passes
    ok = assessment_agent.inspect_question_quality.invoke(
        {
            "prompt": "What is the output of this code?",
            "code_snippet": "x = 5\nprint(x)",
            "options": [
                {"id": "A", "text": "5"},
                {"id": "B", "text": "x"},
                {"id": "C", "text": "Error"},
                {"id": "D", "text": "None"},
            ],
            "question_type": "mcq",
            "difficulty": "beginner",
        }
    )
    assert ok["passed"] is True

    # Bloated prompt + advanced jargon rejected for beginner
    bad = assessment_agent.inspect_question_quality.invoke(
        {
            "prompt": "You are working on a distributed microservice platform debugging a complex Python metaclass issue where the global interpreter lock prevents concurrent coroutine execution " * 2,
            "code_snippet": "print(1)",
            "options": [
                {"id": "A", "text": "Yes"},
                {"id": "B", "text": "No"},
            ],
            "question_type": "mcq",
            "difficulty": "beginner",
        }
    )
    assert bad["passed"] is False
    assert len(bad["issues"]) >= 3

    sim = assessment_agent.check_question_similarity.invoke(
        {
            "candidate_prompt": "What happens when a mutable default argument is used in a Python function?",
            "previous_prompts": [
                "What happens when a Python function uses a mutable default argument?"
            ],
        }
    )
    assert sim["is_duplicate"] is True


def test_pdf_text_extraction():
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Jane Doe\nSkills: Python, FastAPI, SQL, React, LangGraph")
    pdf_bytes = doc.tobytes()
    doc.close()

    extracted = extract_text_from_pdf_bytes(pdf_bytes)
    assert "Python" in extracted
    assert "FastAPI" in extracted


def test_history_trends():
    completed = [
        {"id": "a1", "target_label": "Python", "overall_score": 45.0, "created_at": "2026-01-01T00:00:00Z", "completed_at": "2026-01-01T00:10:00Z"},
        {"id": "a2", "target_label": "Python", "overall_score": 78.0, "created_at": "2026-01-02T00:00:00Z", "completed_at": "2026-01-02T00:10:00Z"},
    ]
    reports = {
        "a1": {
            "weakest_concepts": ["OOP", "Exceptions"],
            "concept_metrics": [
                {"concept": "OOP", "score": 30.0},
                {"concept": "Exceptions", "score": 40.0},
            ],
        },
        "a2": {
            "weakest_concepts": ["Exceptions"],
            "concept_metrics": [
                {"concept": "OOP", "score": 80.0},
                {"concept": "Exceptions", "score": 42.0},
            ],
        },
    }
    trends = analyze_history_trends(completed, reports)
    assert any(c["concept"] == "OOP" and c["delta"] == 50.0 for c in trends["concepts_improved"])
    assert "Exceptions" in trends["repeated_weaknesses"]
    assert trends["comparison_pairs"][0]["score_delta"] == 33.0


def test_all_langgraph_graphs_and_api_health():
    database.init_db()
    assert assessment_agent.session_init_graph is not None
    assert assessment_agent.adaptive_turn_graph is not None
    assert assessment_agent.report_graph is not None

    client = TestClient(app)
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["langgraph_ready"] is True
    assert "7-stage" in body["message"] or "Backend online" in body["message"]

    hr = client.get("/api/assessments/history")
    assert hr.status_code == 200
    assert "items" in hr.json()
