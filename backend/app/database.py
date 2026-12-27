from __future__ import annotations

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

from .config import get_settings


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def get_db_path() -> Path:
    return get_settings().database_path


@contextmanager
def get_connection() -> Iterator[sqlite3.Connection]:
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), timeout=20.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS assessments (
                id TEXT PRIMARY KEY,
                session_digest TEXT,
                revision INTEGER NOT NULL DEFAULT 0,
                mode TEXT NOT NULL,                 -- skill | career | resume
                target_label TEXT NOT NULL,         -- e.g. "Python", "Full Stack Developer", "Resume Verification"
                student_name TEXT,
                initial_difficulty TEXT NOT NULL,   -- beginner | intermediate | advanced
                current_difficulty TEXT NOT NULL,
                total_questions INTEGER NOT NULL,
                timer_minutes INTEGER,              -- nullable optional timer
                status TEXT NOT NULL,               -- in_progress | completed
                skills_json TEXT NOT NULL,          -- selected/extracted skills list
                concept_blueprint_json TEXT NOT NULL, -- list of concepts with descriptions & weights
                agent_trace_json TEXT NOT NULL,     -- LangGraph workflow trace steps
                agent_state_json TEXT NOT NULL DEFAULT '{}', -- Persistent adaptive memory
                resume_filename TEXT,
                overall_score REAL,
                coverage_ratio REAL,
                created_at TEXT NOT NULL,
                completed_at TEXT
            );

            CREATE TABLE IF NOT EXISTS questions (
                id TEXT PRIMARY KEY,
                assessment_id TEXT NOT NULL,
                order_index INTEGER NOT NULL,
                skill_name TEXT NOT NULL,
                concept TEXT NOT NULL,
                difficulty TEXT NOT NULL,           -- beginner | intermediate | advanced
                question_type TEXT NOT NULL,        -- mcq | multi_select | short_answer
                prompt TEXT NOT NULL,
                code_snippet TEXT,
                options_json TEXT NOT NULL,         -- [{id, text}]
                correct_option_ids_json TEXT NOT NULL,
                rubric_json TEXT NOT NULL,          -- short answer rubric criteria
                explanation TEXT NOT NULL,
                distractor_misconceptions_json TEXT NOT NULL DEFAULT '{}',
                adaptive_reason TEXT NOT NULL,
                generated_by_node TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE,
                UNIQUE(assessment_id, order_index)
            );

            CREATE TABLE IF NOT EXISTS answers (
                question_id TEXT PRIMARY KEY,
                assessment_id TEXT NOT NULL,
                selected_option_ids_json TEXT NOT NULL,
                short_answer_text TEXT,
                flagged INTEGER NOT NULL DEFAULT 0,
                score REAL,                         -- 0..100
                is_correct INTEGER,                 -- 1 correct, 0 incorrect, NULL unevaluated
                evaluation_status TEXT NOT NULL,    -- pending | evaluated
                feedback TEXT,
                misconception TEXT,
                rubric_breakdown_json TEXT,
                answered_at TEXT NOT NULL,
                FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE,
                FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS reports (
                assessment_id TEXT PRIMARY KEY,
                report_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_questions_assessment ON questions(assessment_id, order_index);
            CREATE INDEX IF NOT EXISTS idx_answers_assessment ON answers(assessment_id);
            CREATE INDEX IF NOT EXISTS idx_assessments_created ON assessments(created_at DESC);
            """
        )
        # Safe migrations for pre-existing local SQLite databases
        # Unowned legacy rows stay in the database and never appear in a new browser's history.
        _ensure_column(conn, "assessments", "session_digest", "TEXT")
        _ensure_column(conn, "assessments", "revision", "INTEGER NOT NULL DEFAULT 0")
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_assessments_session ON assessments(session_digest, created_at DESC)"
        )
        _ensure_column(conn, "assessments", "agent_state_json", "TEXT NOT NULL DEFAULT '{}'")
        _ensure_column(conn, "questions", "distractor_misconceptions_json", "TEXT NOT NULL DEFAULT '{}'")


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str) -> None:
    cols = {row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def _row_to_assessment(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "revision": row["revision"],
        "mode": row["mode"],
        "target_label": row["target_label"],
        "student_name": row["student_name"],
        "initial_difficulty": row["initial_difficulty"],
        "current_difficulty": row["current_difficulty"],
        "total_questions": row["total_questions"],
        "timer_minutes": row["timer_minutes"],
        "status": row["status"],
        "skills": json.loads(row["skills_json"]),
        "concept_blueprint": json.loads(row["concept_blueprint_json"]),
        "agent_trace": json.loads(row["agent_trace_json"]),
        "agent_state": json.loads(row["agent_state_json"]) if "agent_state_json" in row.keys() and row["agent_state_json"] else {},
        "resume_filename": row["resume_filename"],
        "overall_score": row["overall_score"],
        "coverage_ratio": row["coverage_ratio"],
        "created_at": row["created_at"],
        "completed_at": row["completed_at"],
    }


def _row_to_question(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "assessment_id": row["assessment_id"],
        "order_index": row["order_index"],
        "skill_name": row["skill_name"],
        "concept": row["concept"],
        "difficulty": row["difficulty"],
        "question_type": row["question_type"],
        "prompt": row["prompt"],
        "code_snippet": row["code_snippet"],
        "options": json.loads(row["options_json"]),
        "correct_option_ids": json.loads(row["correct_option_ids_json"]),
        "rubric": json.loads(row["rubric_json"]),
        "explanation": row["explanation"],
        "distractor_misconceptions": (
            json.loads(row["distractor_misconceptions_json"])
            if "distractor_misconceptions_json" in row.keys() and row["distractor_misconceptions_json"]
            else {}
        ),
        "adaptive_reason": row["adaptive_reason"],
        "generated_by_node": row["generated_by_node"],
        "created_at": row["created_at"],
    }


def _row_to_answer(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "question_id": row["question_id"],
        "assessment_id": row["assessment_id"],
        "selected_option_ids": json.loads(row["selected_option_ids_json"]),
        "short_answer_text": row["short_answer_text"],
        "flagged": bool(row["flagged"]),
        "score": row["score"],
        "is_correct": bool(row["is_correct"]) if row["is_correct"] is not None else None,
        "evaluation_status": row["evaluation_status"],
        "feedback": row["feedback"],
        "misconception": row["misconception"],
        "rubric_breakdown": json.loads(row["rubric_breakdown_json"]) if row["rubric_breakdown_json"] else None,
        "answered_at": row["answered_at"],
    }


def create_assessment_record(conn: sqlite3.Connection, data: dict[str, Any]) -> None:
    conn.execute(
        """
        INSERT INTO assessments (
            id, session_digest, mode, target_label, student_name, initial_difficulty,
            current_difficulty, total_questions, timer_minutes, status,
            skills_json, concept_blueprint_json, agent_trace_json,
            agent_state_json, resume_filename, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            data["id"],
            data["session_digest"],
            data["mode"],
            data["target_label"],
            data.get("student_name"),
            data["initial_difficulty"],
            data["current_difficulty"],
            data["total_questions"],
            data.get("timer_minutes"),
            data.get("status", "in_progress"),
            json.dumps(data["skills"]),
            json.dumps(data["concept_blueprint"]),
            json.dumps(data.get("agent_trace", [])),
            json.dumps(data.get("agent_state", {})),
            data.get("resume_filename"),
            data.get("created_at", utc_now_iso()),
        ),
    )


def get_assessment_record(assessment_id: str, session_digest: str) -> dict[str, Any] | None:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM assessments WHERE id = ? AND session_digest = ?", (assessment_id, session_digest)
        ).fetchone()
        return _row_to_assessment(row) if row else None


def claim_revision(conn: sqlite3.Connection, assessment: dict[str, Any]) -> bool:
    """Commit generated work only against the exact session snapshot that produced it."""
    changed = conn.execute(
        """
        UPDATE assessments SET revision = revision + 1
        WHERE id = ? AND status = 'in_progress' AND revision = ?
        """,
        (assessment["id"], assessment["revision"]),
    )
    return changed.rowcount == 1


def update_assessment_state(
    conn: sqlite3.Connection,
    assessment_id: str,
    *,
    current_difficulty: str | None = None,
    status: str | None = None,
    agent_trace: list[dict[str, Any]] | None = None,
    agent_state: dict[str, Any] | None = None,
    overall_score: float | None = None,
    coverage_ratio: float | None = None,
    completed_at: str | None = None,
) -> None:
    fields: list[str] = []
    values: list[Any] = []
    if current_difficulty is not None:
        fields.append("current_difficulty = ?")
        values.append(current_difficulty)
    if status is not None:
        fields.append("status = ?")
        values.append(status)
    if agent_trace is not None:
        fields.append("agent_trace_json = ?")
        values.append(json.dumps(agent_trace))
    if agent_state is not None:
        fields.append("agent_state_json = ?")
        values.append(json.dumps(agent_state))
    if overall_score is not None:
        fields.append("overall_score = ?")
        values.append(overall_score)
    if coverage_ratio is not None:
        fields.append("coverage_ratio = ?")
        values.append(coverage_ratio)
    if completed_at is not None:
        fields.append("completed_at = ?")
        values.append(completed_at)
    if not fields:
        return
    values.append(assessment_id)
    conn.execute(
        f"UPDATE assessments SET {', '.join(fields)} WHERE id = ?", values
    )


def insert_question_record(conn: sqlite3.Connection, data: dict[str, Any]) -> None:
    conn.execute(
        """
        INSERT INTO questions (
            id, assessment_id, order_index, skill_name, concept,
            difficulty, question_type, prompt, code_snippet, options_json,
            correct_option_ids_json, rubric_json, explanation,
            distractor_misconceptions_json, adaptive_reason,
            generated_by_node, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            data["id"],
            data["assessment_id"],
            data["order_index"],
            data["skill_name"],
            data["concept"],
            data["difficulty"],
            data["question_type"],
            data["prompt"],
            data.get("code_snippet"),
            json.dumps(data.get("options", [])),
            json.dumps(data.get("correct_option_ids", [])),
            json.dumps(data.get("rubric", [])),
            data["explanation"],
            json.dumps(data.get("distractor_misconceptions", {})),
            data["adaptive_reason"],
            data.get("generated_by_node", "question_generation_agent"),
            data.get("created_at", utc_now_iso()),
        ),
    )


def get_questions_for_assessment(assessment_id: str) -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM questions WHERE assessment_id = ? ORDER BY order_index ASC",
            (assessment_id,),
        ).fetchall()
        return [_row_to_question(row) for row in rows]


def get_question_record(question_id: str) -> dict[str, Any] | None:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM questions WHERE id = ?", (question_id,)
        ).fetchone()
        return _row_to_question(row) if row else None


def upsert_answer_record(conn: sqlite3.Connection, data: dict[str, Any]) -> None:
    conn.execute(
        """
        INSERT INTO answers (
            question_id, assessment_id, selected_option_ids_json,
            short_answer_text, flagged, score, is_correct,
            evaluation_status, feedback, misconception,
            rubric_breakdown_json, answered_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(question_id) DO UPDATE SET
            selected_option_ids_json = excluded.selected_option_ids_json,
            short_answer_text = excluded.short_answer_text,
            flagged = excluded.flagged,
            score = excluded.score,
            is_correct = excluded.is_correct,
            evaluation_status = excluded.evaluation_status,
            feedback = excluded.feedback,
            misconception = excluded.misconception,
            rubric_breakdown_json = excluded.rubric_breakdown_json,
            answered_at = excluded.answered_at
        """,
        (
            data["question_id"],
            data["assessment_id"],
            json.dumps(data.get("selected_option_ids", [])),
            data.get("short_answer_text"),
            1 if data.get("flagged") else 0,
            data.get("score"),
            (1 if data["is_correct"] else 0) if data.get("is_correct") is not None else None,
            data.get("evaluation_status", "pending"),
            data.get("feedback"),
            data.get("misconception"),
            json.dumps(data["rubric_breakdown"]) if data.get("rubric_breakdown") is not None else None,
            data.get("answered_at", utc_now_iso()),
        ),
    )


def get_answers_for_assessment(assessment_id: str) -> dict[str, dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM answers WHERE assessment_id = ?", (assessment_id,)
        ).fetchall()
        return {row["question_id"]: _row_to_answer(row) for row in rows}


def save_report_record(conn: sqlite3.Connection, assessment_id: str, report: dict[str, Any]) -> None:
    conn.execute(
        """
        INSERT INTO reports (assessment_id, report_json, created_at)
        VALUES (?, ?, ?)
        ON CONFLICT(assessment_id) DO UPDATE SET
            report_json = excluded.report_json,
            created_at = excluded.created_at
        """,
        (assessment_id, json.dumps(report), utc_now_iso()),
    )


def get_report_record(assessment_id: str) -> dict[str, Any] | None:
    with get_connection() as conn:
        row = conn.execute(
            "SELECT report_json FROM reports WHERE assessment_id = ?", (assessment_id,)
        ).fetchone()
        return json.loads(row["report_json"]) if row else None


def list_assessments(session_digest: str, limit: int = 50) -> list[dict[str, Any]]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM assessments WHERE session_digest = ? ORDER BY created_at DESC LIMIT ?",
            (session_digest, limit),
        ).fetchall()
        return [_row_to_assessment(row) for row in rows]


def delete_assessment_record(assessment_id: str, session_digest: str) -> bool:
    with get_connection() as conn:
        cur = conn.execute(
            "DELETE FROM assessments WHERE id = ? AND session_digest = ?", (assessment_id, session_digest)
        )
        return cur.rowcount > 0
