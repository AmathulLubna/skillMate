from __future__ import annotations

from typing import Any

DIFFICULTY_WEIGHTS: dict[str, float] = {
    "beginner": 1.0,
    "intermediate": 1.25,
    "advanced": 1.5,
}

DIFFICULTY_ORDER = ["beginner", "intermediate", "advanced"]


def grade_mcq(
    selected_option_ids: list[str], correct_option_ids: list[str]
) -> tuple[float, bool]:
    if not selected_option_ids or not correct_option_ids:
        return 0.0, False
    is_correct = selected_option_ids[0] == correct_option_ids[0]
    return (100.0 if is_correct else 0.0), is_correct


def grade_multi_select(
    selected_option_ids: list[str], correct_option_ids: list[str]
) -> tuple[float, bool]:
    if not correct_option_ids:
        return 0.0, False
    correct_set = set(correct_option_ids)
    selected_set = set(selected_option_ids)
    if not selected_set:
        return 0.0, False
    true_positives = len(selected_set & correct_set)
    false_positives = len(selected_set - correct_set)
    raw = (true_positives - false_positives) / len(correct_set)
    score = round(max(0.0, min(1.0, raw)) * 100.0, 1)
    is_correct = selected_set == correct_set
    return score, is_correct


def step_difficulty(current: str, last_score: float | None) -> tuple[str, str]:
    """Single-step helper kept for backwards compatibility and previews."""
    idx = DIFFICULTY_ORDER.index(current) if current in DIFFICULTY_ORDER else 1
    if last_score is None:
        return current, "Maintained difficulty while establishing baseline."
    if last_score >= 85 and idx < len(DIFFICULTY_ORDER) - 1:
        next_diff = DIFFICULTY_ORDER[idx + 1]
        return next_diff, f"Stepped up from {current} to {next_diff} after strong answer ({last_score:.0f}%)."
    if last_score < 45 and idx > 0:
        next_diff = DIFFICULTY_ORDER[idx - 1]
        return next_diff, f"Stepped down from {current} to {next_diff} to probe fundamentals ({last_score:.0f}%)."
    return current, f"Maintained {current} difficulty after score of {last_score:.0f}%."


def compute_adaptive_difficulty(
    *,
    initial_difficulty: str,
    current_difficulty: str,
    last_score: float | None,
    correct_streak: int,
    wrong_streak: int,
    questions_asked: int,
) -> tuple[str, str]:
    """
    Gradual, streak-aware adaptive difficulty policy that respects the chosen starting level.
    - Never gives advanced questions right away to a beginner student.
    - Requires 2 consecutive strong answers (>=80%) to step up one tier.
    - Steps down gently after 2 consecutive weak answers (<50%), or a 0% miss on non-beginner start.
    - Beginner sessions cap at 'intermediate' unless the student has already mastered >=3
      intermediate-level questions in a row (enforced by caller streak + questions_asked >= 5).
    """
    idx = DIFFICULTY_ORDER.index(current_difficulty) if current_difficulty in DIFFICULTY_ORDER else 1
    if questions_asked == 0:
        return initial_difficulty, f"Started at chosen {initial_difficulty} difficulty."
    if last_score is None:
        return current_difficulty, "Kept the same level after a skipped question."

    # Guardrail: beginner students stay within beginner/intermediate unless thoroughly proven
    max_idx = 2
    if initial_difficulty == "beginner" and (correct_streak < 4 or questions_asked < 5):
        max_idx = 1

    if correct_streak >= 2 and idx < max_idx:
        next_diff = DIFFICULTY_ORDER[idx + 1]
        return (
            next_diff,
            f"Gradually stepped up {current_difficulty} → {next_diff} after {correct_streak} strong answers in a row.",
        )

    if wrong_streak >= 2 and idx > 0:
        next_diff = DIFFICULTY_ORDER[idx - 1]
        return (
            next_diff,
            f"Stepped down {current_difficulty} → {next_diff} after {wrong_streak} missed answers to reinforce fundamentals.",
        )

    if last_score >= 80 and idx == max_idx and initial_difficulty == "beginner" and max_idx == 1:
        return current_difficulty, f"Maintained {current_difficulty} (capped gently to respect Beginner starting level)."

    return current_difficulty, f"Maintained {current_difficulty} difficulty (score {last_score:.0f}%, streak +{correct_streak}/-{wrong_streak})."


def compute_transparent_metrics(
    concept_blueprint: list[dict[str, Any]],
    questions: list[dict[str, Any]],
    answers_by_qid: dict[str, dict[str, Any]],
    planned_questions: int | None = None,
) -> dict[str, Any]:
    """
    Transparent, deterministic scoring engine.
    - Weighted average by question difficulty (beginner=1.0, intermediate=1.25, advanced=1.5).
    - Clearly separates evaluated concepts from limited_evidence (1 question) and not_tested (0 questions).
    """
    blueprint_map: dict[str, dict[str, Any]] = {}
    for item in concept_blueprint:
        blueprint_map[item["concept"]] = {
            "concept": item["concept"],
            "skill_name": item.get("skill_name", ""),
            "planned": 0,
            "tested": 0,
            "weighted_score_sum": 0.0,
            "weight_sum": 0.0,
        }

    overall_weighted_sum = 0.0
    overall_weight_total = 0.0
    answered_count = 0

    for q in questions:
        concept = q["concept"]
        if concept not in blueprint_map:
            blueprint_map[concept] = {
                "concept": concept,
                "skill_name": q.get("skill_name", ""),
                "planned": 0,
                "tested": 0,
                "weighted_score_sum": 0.0,
                "weight_sum": 0.0,
            }
        entry = blueprint_map[concept]
        entry["planned"] += 1

        ans = answers_by_qid.get(q["id"])
        is_answered = False
        if ans is not None:
            has_choice = bool(ans.get("selected_option_ids"))
            has_text = bool((ans.get("short_answer_text") or "").strip())
            is_answered = (has_choice or has_text) and ans.get("score") is not None

        if is_answered and ans is not None:
            weight = DIFFICULTY_WEIGHTS.get(q.get("difficulty", "intermediate"), 1.25)
            score = float(ans["score"])
            entry["tested"] += 1
            entry["weighted_score_sum"] += score * weight
            entry["weight_sum"] += weight

            overall_weighted_sum += score * weight
            overall_weight_total += weight
            answered_count += 1

    # Early submission still counts against the original assessment length.
    total_questions = max(len(questions), planned_questions or 0)
    coverage_ratio = round(answered_count / total_questions, 3) if total_questions > 0 else 0.0
    overall_score = (
        round(overall_weighted_sum / overall_weight_total, 1)
        if overall_weight_total > 0
        else 0.0
    )

    concept_metrics: list[dict[str, Any]] = []
    strongest: list[str] = []
    partial: list[str] = []
    weakest: list[str] = []
    insufficient: list[str] = []

    for entry in blueprint_map.values():
        tested = entry["tested"]
        if tested == 0:
            score_val = None
            sufficiency = "not_tested"
            mastery = "not_tested"
            note = "You did not answer a question on this concept."
            insufficient.append(entry["concept"])
        else:
            score_val = round(entry["weighted_score_sum"] / entry["weight_sum"], 1)
            if tested == 1:
                sufficiency = "limited_evidence"
                note = "This score comes from one answer. Try another question to check your understanding."
                insufficient.append(entry["concept"])
            else:
                sufficiency = "sufficient"
                note = f"Based on {tested} answers, weighted by difficulty."

            if score_val >= 80:
                mastery = "strong"
                strongest.append(entry["concept"])
            elif score_val >= 50:
                mastery = "partial"
                partial.append(entry["concept"])
            else:
                mastery = "weak"
                weakest.append(entry["concept"])

        concept_metrics.append(
            {
                "concept": entry["concept"],
                "skill_name": entry["skill_name"],
                "score": score_val,
                "questions_tested": tested,
                "questions_planned": entry["planned"],
                "weight_sum": round(entry["weight_sum"], 2),
                "sufficiency": sufficiency,
                "mastery_level": mastery,
                "note": note,
            }
        )

    # Sort tested concepts descending by score, untested last
    concept_metrics.sort(
        key=lambda c: (c["score"] is None, -(c["score"] if c["score"] is not None else -1))
    )

    if answered_count == 0:
        readiness = "Insufficient Responses"
    elif answered_count < 2 or coverage_ratio < 0.5:
        readiness = "Limited Evidence"
    elif overall_score >= 85 and coverage_ratio >= 0.75:
        readiness = "Strong Mastery"
    elif overall_score >= 70:
        readiness = "Solid Foundation"
    elif overall_score >= 50:
        readiness = "Developing — Targeted Gaps"
    else:
        readiness = "Foundational Gaps Detected"

    methodology = (
        "Your score uses answered questions only. Beginner questions count once, intermediate "
        "questions count 1.25 times and advanced questions count 1.5 times. Single choices earn "
        "0 or 100%. For multiple selections, subtract wrong picks from correct picks, divide by "
        "the number of correct choices and round negative scores up to zero. Gemini grades written "
        "answers against a rubric. Coverage shows how many planned questions you answered. "
        "A concept tested just once has limited evidence."
    )

    return {
        "overall_score": overall_score,
        "coverage_ratio": coverage_ratio,
        "answered_count": answered_count,
        "total_questions": total_questions,
        "readiness_label": readiness,
        "scoring_methodology": methodology,
        "concept_metrics": concept_metrics,
        "strongest_concepts": strongest,
        "partial_concepts": partial,
        "weakest_concepts": weakest,
        "insufficient_evidence_concepts": insufficient,
    }


def analyze_history_trends(
    completed_assessments: list[dict[str, Any]],
    reports_by_id: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """Compare assessments targeting the same skill/role over time to highlight progress and repeated gaps."""
    grouped: dict[tuple[str, ...], list[dict[str, Any]]] = {}
    for item in completed_assessments:
        mode = item.get("mode", "skill")
        # A résumé title can change between runs or refer to entirely different
        # skills. Compare its selections independently of their order.
        if mode == "resume" and item.get("skills"):
            key = (mode, *sorted({s.strip().casefold() for s in item["skills"]}))
        else:
            key = (mode, " ".join(item["target_label"].casefold().split()))
        grouped.setdefault(key, []).append(item)

    concepts_improved: list[dict[str, Any]] = []
    repeated: dict[str, int] = {}
    comparison_pairs: list[dict[str, Any]] = []

    for runs in grouped.values():
        # Sort chronological ascending
        runs_sorted = sorted(runs, key=lambda r: r.get("completed_at") or r["created_at"])
        weakness_counter: dict[str, int] = {}
        for run in runs_sorted:
            rep = reports_by_id.get(run["id"])
            if not rep:
                continue
            for wk in set(rep.get("weakest_concepts", [])):
                weakness_counter[wk] = weakness_counter.get(wk, 0) + 1
                if weakness_counter[wk] >= 2:
                    repeated[wk] = max(repeated.get(wk, 0), weakness_counter[wk])

        if len(runs_sorted) >= 2:
            prev_run = runs_sorted[-2]
            latest_run = runs_sorted[-1]
            prev_rep = reports_by_id.get(prev_run["id"], {})
            latest_rep = reports_by_id.get(latest_run["id"], {})

            prev_concepts = {
                m["concept"]: m["score"]
                for m in prev_rep.get("concept_metrics", [])
                if m.get("score") is not None
            }
            latest_concepts = {
                m["concept"]: m["score"]
                for m in latest_rep.get("concept_metrics", [])
                if m.get("score") is not None
            }

            # A previously scored concept absent in the latest run is not "new".
            all_concepts = sorted(latest_concepts)
            concept_deltas: list[dict[str, Any]] = []
            for concept in all_concepts:
                p_score = prev_concepts.get(concept)
                l_score = latest_concepts.get(concept)
                if p_score is not None and l_score is not None:
                    delta = round(l_score - p_score, 1)
                    if delta >= 5:
                        status = "improved"
                    elif delta <= -5:
                        status = "declined"
                    elif l_score < 50:
                        status = "repeated_weakness"
                    else:
                        status = "unchanged"
                else:
                    delta = None
                    status = "new"

                delta_entry = {
                    "concept": concept,
                    "target_label": latest_run["target_label"],
                    "previous_score": p_score,
                    "latest_score": l_score,
                    "delta": delta,
                    "status": status,
                }
                concept_deltas.append(delta_entry)
                if status == "improved":
                    concepts_improved.append(delta_entry)

            comparison_pairs.append(
                {
                    "target_label": latest_run["target_label"],
                    "previous_id": prev_run["id"],
                    "latest_id": latest_run["id"],
                    "previous_score": prev_run["overall_score"],
                    "latest_score": latest_run["overall_score"],
                    "score_delta": round(
                        (latest_run["overall_score"] or 0)
                        - (prev_run["overall_score"] or 0),
                        1,
                    ),
                    "previous_date": prev_run.get("completed_at") or prev_run["created_at"],
                    "latest_date": latest_run.get("completed_at") or latest_run["created_at"],
                    "concept_deltas": concept_deltas,
                }
            )

    repeated_weaknesses = sorted(repeated, key=lambda concept: (-repeated[concept], concept))

    return {
        "concepts_improved": concepts_improved,
        "repeated_weaknesses": repeated_weaknesses,
        "comparison_pairs": comparison_pairs,
    }
