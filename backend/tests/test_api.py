"""Exercise the real HTTP, LangGraph and SQLite paths with only the model call stubbed."""
import uuid

import pytest
from fastapi.testclient import TestClient

from app import database
from app.main import app
from app.routers import assessments
from app.services import assessment_agent as agent
from app.services import llm

BASE = "/api/assessments"
SESSION = "X-SkillMate-Session"
NEW = {"target": "Python", "mode": "skill", "total_questions": 4}


def model_output(schema, system, prompt, *, temperature):
    if schema is agent.InputUnderstandingOut:
        return schema(
            normalized_target="Python", domain="Programming", focus_skills=["Python"],
            student_intent="Check Python basics.", difficulty_profile="Intermediate",
        )
    if schema is agent.BlueprintOut:
        return schema(
            target_label="Python", skills_covered=["Python"], planner_rationale="Core language topics.",
            concepts=[
                {"concept": name, "skill_name": "Python", "description": name}
                for name in ("Arithmetic", "Operators", "Sets", "Sequences")
            ],
        )
    if schema is agent.GeneratedQuestionOut:
        if "FORMAT: Short-answer" in prompt:
            return schema(
                prompt="Why do repeated calls to add the same value leave set size unchanged?",
                rubric=["Explain uniqueness."], explanation="Sets discard duplicates.",
            )
        if "FORMAT: Multiple-select" in prompt:
            return schema(
                prompt="Which statements about Python sets hold?",
                options=[
                    {"id": k, "text": v} for k, v in zip(
                        "ABCD", ["No duplicates", "Sets are immutable", "Members are hashable", "Support slicing"]
                    )
                ],
                correct_option_ids=["A", "C"], explanation="Sets contain unique hashable values.",
            )
        if "Concept: Sets" in prompt:
            return schema(
                prompt="Which value cannot be a set member?",
                options=[{"id": k, "text": v} for k, v in zip("ABCD", ["[1]", "1", "'a'", "(2, 3)"])],
                correct_option_ids=["A"], explanation="Lists are unhashable.",
            )
        if "Concept: Sequences" in prompt:
            return schema(
                prompt="How can you read the first element of a nonempty list x?",
                options=[{"id": k, "text": v} for k, v in zip("ABCD", ["x[0]", "x[1]", "x[-1]", "x[2]"])],
                correct_option_ids=["A"], explanation="Indexes start at zero.",
            )
        if "Concept: Operators" in prompt:
            return schema(
                prompt="Which operator computes the remainder after division?",
                options=[{"id": k, "text": v} for k, v in zip("ABCD", ["*", "/", "%", "+"])],
                correct_option_ids=["C"], explanation="The percent operator takes the remainder.",
            )
        return schema(
            prompt="What is the value of 2 + 1?",
            options=[{"id": k, "text": v} for k, v in zip("DBCA", ["4", "3", "2", "1"])],
            correct_option_ids=["B"], explanation="Adding one to two gives three.",
        )
    if schema is agent.KnowledgeGapAnalysisOut:
        return schema()
    if schema is agent.DiagnosticSynthesisOut:
        return schema(executive_summary="Review your graded answers.")
    if schema is agent.ShortAnswerEvalOut:
        return schema(score=90, is_correct=True, feedback="Identified uniqueness.")
    if schema is agent.ResumeExtractionOut:
        return schema(
            summary="Built projects with Python.", agent_note="Confirm the skills to assess.",
            skills=[{"name": "Python", "category": "Language", "confidence": 1, "evidence": "Python"}],
        )
    raise AssertionError(f"Unexpected model output type: {schema}")


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(agent, "invoke_structured", model_output)
    with TestClient(app, headers={SESSION: str(uuid.uuid4())}) as active:
        yield active


def start(client):
    response = client.post(f"{BASE}/start", json=NEW)
    assert response.status_code == 200, response.text
    session = response.json()
    return f"{BASE}/{session['id']}", session["questions"][0]


def test_per_browser_history_and_access(client):
    preflight = client.options(f"{BASE}/start", headers={
        "Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": f"{SESSION},Content-Type",
    })
    assert preflight.status_code == 200
    assert SESSION.lower() in preflight.headers["access-control-allow-headers"].lower()
    path, question = start(client)
    other = {SESSION: str(uuid.uuid4())}
    history = client.get(f"{BASE}/history")
    assert "no-store" in history.headers["cache-control"]
    assert len(history.json()["items"]) == 1
    assert client.get(f"{BASE}/history", headers=other).json()["items"] == []
    assert client.get(path, headers=other).status_code == 404
    assert client.delete(path, headers=other).status_code == 404
    for route, payload in [
        ("answer", {"question_id": question["id"]}),
        ("next", {"current_question_id": question["id"]}),
        ("submit", {}),
    ]:
        assert client.post(f"{path}/{route}", json=payload, headers=other).status_code == 404
    assert client.post(f"{path}/submit").status_code == 200
    assert client.get(f"{path}/report", headers=other).status_code == 404
    assert client.delete(path).status_code == 200
    assert client.get(f"{path}/report").status_code == 404


def test_no_session_never_creates_shared_data(client):
    del client.headers[SESSION]
    assert client.post(f"{BASE}/start", json=NEW).status_code == 400
    assert client.get(f"{BASE}/history").json()["items"] == []
    assert client.post(f"{BASE}/start", json=NEW, headers={SESSION: "invalid"}).status_code == 400


def test_public_session_and_early_report(client):
    path, question = start(client)
    assert question["options"][1] == {"id": "B", "text": "3"}
    assert "correct_option_ids" not in question and "explanation" not in question
    qid = question["id"]
    for bad in (["A", "B"], ["X"], ["A", "A"]):
        response = client.post(f"{path}/answer", json={"question_id": qid, "selected_option_ids": bad})
        assert response.status_code == 400
    answer = {"question_id": qid, "selected_option_ids": ["B"], "flagged": True}
    saved = client.post(f"{path}/answer", json=answer).json()
    assert saved["saved"] and saved["evaluated_preview_score"] is None and saved["difficulty_hint"] is None
    assert client.get(path).json()["answers"][qid]["flagged"] is True
    turn = {"current_question_id": qid, "selected_option_ids": ["B"], "flagged": True}
    generated = client.post(f"{path}/next", json=turn).json()
    assert generated["agent_state"] == {} and generated["agent_trace"] == []
    assert "%" not in generated["adaptive_transition"]
    replayed = client.post(f"{path}/next", json=turn).json()
    assert replayed["question"]["id"] == generated["question"]["id"]
    snapshot = client.get(path).json()
    assert len(snapshot["questions"]) == 2 and snapshot["agent_state"] == {}
    assert snapshot["agent_trace"] == []
    assert "score" not in snapshot["answers"][qid]
    report = client.post(f"{path}/submit").json()
    assert report["coverage_ratio"] == 0.25
    assert report["total_questions"] == 4 and report["answered_count"] == 1
    assert report["readiness_label"] == "Limited Evidence"
    assert report["overall_score"] == 100 and report["agent_trace"]
    assert report["question_reviews"][0]["correct_option_ids"] == ["B"]
    assert client.post(f"{path}/answer", json=answer).status_code == 400
    assert client.post(f"{path}/submit").json() == client.get(f"{path}/report").json() == report


def test_empty_submission_never_invents_feedback(client, monkeypatch):
    path, _ = start(client)
    monkeypatch.setattr(agent, "invoke_structured", lambda *_args, **_kwargs: pytest.fail("No evidence"))
    report = client.post(f"{path}/submit").json()
    assert report["readiness_label"] == "Insufficient Responses"
    assert report["knowledge_gaps"] == report["recommendations"] == []
    assert report["coverage_ratio"] == 0
    assert all(m["score"] is None for m in report["concept_metrics"])
    history = client.get(f"{BASE}/history").json()
    assert history["average_score"] is None and history["items"][0]["overall_score"] is None


def test_report_survives_synthesis_outage_without_fabricating_feedback(client, monkeypatch):
    path, q = start(client)
    client.post(f"{path}/answer", json={"question_id": q["id"], "selected_option_ids": ["C"]})
    monkeypatch.setattr(agent, "invoke_structured", llm.invoke_structured)  # Key is empty.
    report = client.post(f"{path}/submit").json()
    assert "AI feedback was unavailable" in report["executive_summary"]
    assert report["overall_score"] == 0
    assert report["recommendations"][0]["concept"] == q["concept"]
    assert report["misconceptions"] == [] and report["knowledge_gaps"] == []


def test_new_answer_types_and_retry_after_grading_outage(client, monkeypatch):
    session = client.post(f"{BASE}/start", json={**NEW, "total_questions": 5}).json()
    path = f"{BASE}/{session['id']}"
    q = session["questions"][0]
    for selected in (["B"], ["C"], ["A"], ["A"]):
        turn = {"current_question_id": q["id"], "selected_option_ids": selected}
        q = client.post(f"{path}/next", json=turn).json()["question"]
    assert q["question_type"] == "short_answer"
    written = {"question_id": q["id"], "short_answer_text": "Each value can only appear once."}
    assert client.post(f"{path}/answer", json=written).status_code == 200
    with monkeypatch.context() as change:
        change.setattr(agent, "invoke_structured", llm.invoke_structured)
        assert client.post(f"{path}/submit").status_code == 503
    assert client.get(path).json()["answers"][q["id"]]["short_answer_text"] == written["short_answer_text"]
    report = client.post(f"{path}/submit").json()
    assert report["coverage_ratio"] == 1.0
    assert [r["score"] for r in report["question_reviews"]] == [100, 100, 50, 100, 90]


def test_stale_generation_cannot_overwrite_a_newer_answer(client, monkeypatch):
    path, q = start(client)

    def save_while_generating(**kwargs):
        with database.get_connection() as conn:
            assert database.claim_revision(conn, kwargs["assessment"])
            database.upsert_answer_record(conn, {
                "question_id": q["id"], "assessment_id": kwargs["assessment"]["id"],
                "selected_option_ids": ["C"],
            })
        return agent.run_adaptive_turn_agent(**kwargs)

    monkeypatch.setattr(assessments, "run_adaptive_turn_agent", save_while_generating)
    turn = {"current_question_id": q["id"], "selected_option_ids": ["B"]}
    assert client.post(f"{path}/next", json=turn).status_code == 409
    state = client.get(path).json()
    assert len(state["questions"]) == 1
    assert state["answers"][q["id"]]["selected_option_ids"] == ["C"]


def test_incomplete_answer_key_is_retried_not_invented(client, monkeypatch):
    attempts = []

    def malformed(*args, **kwargs):
        value = model_output(*args, **kwargs)
        if isinstance(value, agent.GeneratedQuestionOut):
            attempts.append(value)
            value.correct_option_ids = []
        return value

    monkeypatch.setattr(agent, "invoke_structured", malformed)
    assert client.post(f"{BASE}/start", json=NEW).status_code == 502
    assert len(attempts) == 3
    assert client.get(f"{BASE}/history").json()["items"] == []


def test_resume_text_and_provider_error(client, monkeypatch):
    text = {"resume_text": "Developed a tournament dashboard in Python."}
    response = client.post("/api/resume/extract", data=text)
    assert response.json()["skills"][0]["name"] == "Python"
    assert "no-store" in response.headers["cache-control"]

    def unavailable(*args, **kwargs):
        raise RuntimeError("private upstream detail")

    monkeypatch.setattr(agent, "invoke_structured", unavailable)
    response = client.post("/api/resume/extract", data=text)
    assert response.status_code == 502 and "private upstream detail" not in response.text


def test_resume_only_includes_distinct_skills_with_source_evidence(client, monkeypatch):
    def duplicates(*args, **kwargs):
        return agent.ResumeExtractionOut(summary="Backend", agent_note="Review.", skills=[
            dict(name=" Python ", category="Language", confidence=1, evidence="Developed with Python"),
            dict(name="python", category="Language", confidence=.7, evidence="Python"),
            dict(name="Java", category="Language", confidence=.7, evidence="Java"),
            dict(name="SQL", category="Database", confidence=.8, evidence="A database expert"),
            dict(name="  ", category="Language", confidence=.3, evidence=""),
        ])

    monkeypatch.setattr(agent, "invoke_structured", duplicates)
    text = {"resume_text": "Developed with Python and JavaScript. Wrote SQL queries."}
    skills = client.post("/api/resume/extract", data=text).json()["skills"]
    assert [s["name"] for s in skills] == ["Python", "SQL"]
    assert all(s["evidence"] in text["resume_text"] for s in skills)


def test_legacy_rows_cannot_be_claimed_by_a_browser(client):
    path, _ = start(client)
    with database.get_connection() as conn:
        conn.execute("DROP INDEX idx_assessments_session")
        conn.execute("ALTER TABLE assessments DROP COLUMN session_digest")
        conn.execute("ALTER TABLE assessments DROP COLUMN revision")
    database.init_db()
    database.init_db()
    assert client.get(f"{BASE}/history").json()["items"] == []
    assert client.get(path).status_code == 404
    assert client.delete(path).status_code == 404
    with database.get_connection() as conn:
        assert conn.execute("SELECT count(*) FROM assessments").fetchone()[0] == 1


def test_revising_a_previous_answer_updates_adaptation(client):
    path, q = start(client)
    first = client.post(f"{path}/next", json={
        "current_question_id": q["id"], "selected_option_ids": ["B"],
    }).json()
    assert client.post(f"{path}/answer", json={
        "question_id": q["id"], "selected_option_ids": ["A"],
    }).status_code == 200
    after_edit = client.post(f"{path}/next", json={
        "current_question_id": first["question"]["id"], "selected_option_ids": ["C"],
    }).json()
    # One correct response after the edit, so there is no two-answer streak.
    assert after_edit["current_difficulty"] == "intermediate"


def test_two_matching_titles_do_not_mix_career_skill_or_different_resume_targets():
    runs = [
        dict(id=str(i), mode=mode, target_label="Python", skills=[skill],
             created_at=f"2026-01-0{i + 1}", overall_score=10)
        for i, (mode, skill) in enumerate([
            ("skill", "Python"), ("career", "Python"), ("resume", "Python"), ("resume", "SQL")
        ])
    ]
    reports = {run["id"]: {"weakest_concepts": ["Indexing"]} for run in runs}
    trends = assessments.analyze_history_trends(runs, reports)
    assert trends["comparison_pairs"] == [] and trends["repeated_weaknesses"] == []


def test_practice_plan_links_to_tested_concepts_only(client, monkeypatch):
    path, question = start(client)
    answer = {"question_id": question["id"], "selected_option_ids": ["A"]}
    client.post(f"{path}/answer", json=answer)

    def ungrounded(schema, *args, **kwargs):
        if schema is agent.DiagnosticSynthesisOut:
            return schema(
                executive_summary="Review arithmetic.",
                recommendations=[
                    dict(concept=c, priority="high", action="Review the example.",
                         practice_idea="Try another value.", why_it_matters="Check comprehension.")
                    for c in (" arithmetic ", "Sets", "Operating systems")
                ],
                misconceptions=[
                    dict(concept="Sets", misconception="Unsupported", evidence="No example.", correction="N/A")
                ],
            )
        return model_output(schema, *args, **kwargs)

    monkeypatch.setattr(agent, "invoke_structured", ungrounded)
    report = client.post(f"{path}/submit").json()
    assert [r["concept"] for r in report["recommendations"]] == ["Arithmetic"]
    assert report["misconceptions"] == []
