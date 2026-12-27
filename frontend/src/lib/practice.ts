import { adaptiveSets, bank, type Exercise, type StartLevel } from './practiceData'
import type {
  AgentTraceItem,
  AssessmentSession,
  ConceptMetric,
  ConceptTrendDelta,
  CreateAssessmentPayload,
  DiagnosticReport,
  Difficulty,
  HistoryItem,
  HistoryOverview,
  NextQuestionResponse,
  PublicAnswerState,
  PublicQuestion,
  QuestionReviewItem,
  RecommendationItem,
} from './types'

/** Explicit practice checks and rules-based paths. No AI calls, external storage or synthetic scores. */
export const practiceTopics = Object.keys(bank)
export const isPractice = (id?: string | null) => Boolean(id?.startsWith('practice-'))
export const isAdaptive = (id?: string | null) => Boolean(id?.startsWith('practice-adaptive-'))

// Store answers and branch decisions, never question text or keys. Version this namespace on changes.
const namespace = 'skillmate:practice:v1:'
const letters = ['A', 'B', 'C', 'D']
const weights = { beginner: 1, intermediate: 1.25, advanced: 1.5 }
const rounded = (n: number) => Math.round(n * 10) / 10
const now = () => new Date().toISOString()

interface Attempt {
  id: string
  topic: string
  created: string
  completed: string | null
  answers: Record<string, PublicAnswerState>
  name?: string
  timer?: number | null
  path?: {
    total: 4 | 5
    steps: { level: Difficulty; reason: string; time: string }[]
  }
}

type Answer = Pick<PublicAnswerState, 'question_id' | 'selected_option_ids'> &
  Partial<Pick<PublicAnswerState, 'flagged' | 'short_answer_text'>>

function store<T>(fn: (storage: Storage) => T): T {
  try {
    return fn(localStorage)
  } catch {
    throw new Error(
      'Practice needs browser storage. Allow site data or free up some space, then try again.',
    )
  }
}

function persist(run: Attempt) {
  store((s) => s.setItem(namespace + run.id, JSON.stringify(run)))
}

function read(id: string): Attempt {
  const raw = store((s) => s.getItem(namespace + id))
  if (!raw)
    throw new Error(
      'This practice check isn’t saved in this browser. Start another check to try again.',
    )
  try {
    const run: Attempt = JSON.parse(raw)
    if (run.id !== id || !practiceTopics.includes(run.topic) || !run.answers || !run.created)
      throw new Error()
    return run
  } catch {
    throw new Error('This saved practice check could not be read. Please start a new one.')
  }
}

function exercises(run: Attempt): Exercise[] {
  if (!run.path) return bank[run.topic]
  return run.path.steps.map(({ level }, i) => {
    const set = adaptiveSets[run.topic][Math.floor(i / 2)]
    return i % 2 ? set.followup![level] : set.start[level as StartLevel]
  })
}

function trace(run: Attempt): AgentTraceItem[] {
  if (!run.path) return []
  const items = exercises(run)
  return run.path.steps.map(({ time, reason, level }, i) => ({
    timestamp: time,
    step: 'Question ' + (i + 1),
    node: 'local_rules',
    detail: `${items[i].concept} · ${level}. ${reason}`,
  }))
}

function questions(run: Attempt): PublicQuestion[] {
  return exercises(run).map((item, index) => ({
    id: run.id + '-' + index,
    order_index: index,
    skill_name: run.topic,
    concept: item.concept,
    difficulty: item.difficulty,
    question_type: item.correct.length === 1 ? 'mcq' : 'multi_select',
    prompt: item.prompt,
    code_snippet: item.code,
    options: item.options.map((text, i) => ({ id: letters[i], text })),
    adaptive_reason:
      run.path?.steps[index].reason ?? 'This practice check uses a fixed set of five questions.',
    generated_by_node: run.path ? 'local_rules' : 'local_practice',
  }))
}

function session(run: Attempt): AssessmentSession {
  const items = questions(run)
  const current =
    (!run.path && items.find((q) => !run.answers[q.id]?.selected_option_ids.length)) ||
    items[items.length - 1]
  const plan = run.path
    ? adaptiveSets[run.topic].slice(0, Math.ceil(run.path.total / 2)).map((set) => set.start.beginner)
    : bank[run.topic]
  return {
    id: run.id,
    mode: 'skill',
    target_label: run.topic,
    student_name: run.name,
    initial_difficulty: items[0].difficulty,
    current_difficulty: current.difficulty,
    total_questions: run.path?.total ?? items.length,
    timer_minutes: run.timer,
    skills: [run.topic],
    status: run.completed ? 'completed' : 'in_progress',
    concept_blueprint: plan.map((item) => ({
      concept: item.concept,
      skill_name: run.topic,
      description: item.action,
      weight: weights[item.difficulty],
    })),
    questions: items,
    answers: run.answers,
    agent_trace: trace(run),
    created_at: run.created,
    completed_at: run.completed,
  }
}

// Keep earlier branches intact when reviewing answers. Only the most recent question can extend the path.
function advance(run: Attempt, current: string | null) {
  if (!run.path || run.path.steps.length >= run.path.total) return
  const i = run.path.steps.length
  const last = questions(run)[i - 1]
  if (last.id !== current) return
  const { score } = review(last, exercises(run)[i - 1], run.answers[last.id]?.selected_option_ids ?? [])
  const followup = i % 2 === 1
  let level: Difficulty
  let reason: string
  if (followup) {
    if (score === 100) {
      level = last.difficulty === 'beginner' ? 'intermediate' : 'advanced'
      reason = 'A correct answer unlocked a harder example of the same concept.'
    } else {
      level = 'beginner'
      reason =
        score === null
          ? 'A skipped question led to a shorter example of the same concept.'
          : 'This follow-up isolates one part of the previous problem for another try.'
    }
  } else {
    level = score === 100 ? 'intermediate' : 'beginner'
    reason =
      score === 100
        ? 'You solved the follow-up. Try the next concept at intermediate level.'
        : score === null
          ? 'You skipped the follow-up. The next concept starts with a short example.'
          : 'The follow-up left room to practice. The next concept starts with the basics.'
  }
  run.path.steps.push({ level, reason, time: now() })
}

function save(run: Attempt, answer: Answer) {
  if (run.completed)
    throw new Error('This check is complete. Start a new attempt to change your answers.')
  const q = questions(run).find((item) => item.id === answer.question_id)
  if (!q) throw new Error('This question belongs to a different practice check.')
  const ids = [...new Set(answer.selected_option_ids)]
  if (ids.some((id) => !letters.includes(id)) || (q.question_type === 'mcq' && ids.length > 1)) {
    throw new Error('Choose a valid answer before continuing.')
  }
  run.answers[q.id] = {
    question_id: q.id,
    selected_option_ids: ids,
    answered_at: now(),
    flagged: answer.flagged ?? run.answers[q.id]?.flagged ?? false,
  }
}

// Same net partial credit and difficulty weights as app/services/scoring.py.
function review(q: PublicQuestion, key: Exercise, selected: string[]): QuestionReviewItem {
  const hits = selected.filter((id) => key.correct.includes(id)).length
  const misses = selected.length - hits
  const score = selected.length
    ? rounded((Math.max(0, hits - misses) * 100) / key.correct.length)
    : null
  const feedback =
    score === null
      ? 'Skipped. This question did not affect your score.'
      : score === 100
        ? 'Correct.'
        : q.question_type === 'multi_select'
          ? `You found ${hits} of ${key.correct.length} correct choices and selected ${misses} incorrect ${misses === 1 ? 'choice' : 'choices'}.`
          : 'Check the reasoning below and try the example again.'
  const {
    id,
    order_index,
    skill_name,
    concept,
    difficulty,
    question_type,
    prompt,
    code_snippet,
    options,
  } = q
  return {
    question_id: id,
    order_index,
    skill_name,
    concept,
    difficulty,
    question_type,
    prompt,
    code_snippet,
    options,
    correct_option_ids: [...key.correct],
    selected_option_ids: selected,
    score,
    feedback,
    answered: score !== null,
    is_correct: score === null ? null : score === 100,
    explanation: key.explanation,
    misconception: key.pitfall && selected.includes(key.pitfall.option) ? key.pitfall.title : null,
  }
}

function metric(reviews: QuestionReviewItem[], concept: string): ConceptMetric {
  const group = reviews.filter((q) => q.concept === concept)
  const tested = group.filter((q) => q.answered)
  const weight = tested.reduce((n, q) => n + weights[q.difficulty], 0)
  const score = weight
    ? rounded(tested.reduce((n, q) => n + q.score! * weights[q.difficulty], 0) / weight)
    : null
  return {
    concept,
    skill_name: group[0].skill_name,
    score,
    questions_planned: group.length,
    questions_tested: tested.length,
    weight_sum: weight,
    sufficiency: tested.length > 1 ? 'sufficient' : tested.length ? 'limited_evidence' : 'not_tested',
    mastery_level:
      score === null ? 'not_tested' : score >= 80 ? 'strong' : score >= 50 ? 'partial' : 'weak',
    note:
      tested.length > 1
        ? 'Based on the first answer and a follow-up, weighted by difficulty.'
        : tested.length
          ? 'One question sampled this concept. Try another example to confirm.'
          : 'Skipped in this check.',
  }
}

function report(run: Attempt): DiagnosticReport {
  if (!run.completed) throw new Error('Finish the practice check to see your report.')
  const items = exercises(run)
  const reviews = questions(run).map((q, i) =>
    review(q, items[i], run.answers[q.id]?.selected_option_ids || []),
  )
  const metrics = [...new Set(reviews.map((q) => q.concept))].map((concept) => metric(reviews, concept))
  const count = reviews.filter((q) => q.answered).length
  const weight = metrics.reduce((n, m) => n + m.weight_sum, 0)
  const score = weight
    ? rounded(reviews.reduce((n, q) => n + (q.score ?? 0) * weights[q.difficulty], 0) / weight)
    : 0
  const concepts = (level: ConceptMetric['mastery_level']) =>
    metrics.filter((m) => m.mastery_level === level).map((m) => m.concept)
  const gaps = reviews.filter((q) => q.answered && !q.is_correct).sort((a, b) => a.score! - b.score!)
  const skipped = reviews.filter((q) => !q.answered)
  const next = [...gaps, ...skipped].filter(
    (q, i, list) => list.findIndex((r) => r.concept === q.concept) === i,
  )
  // A perfect run still earns a concrete stretch task, never an invented gap.
  const recommendations = (next.length ? next : reviews.slice(-1)).map<RecommendationItem>((q) => {
    const item = items[q.order_index]
    return {
      priority: q.score === null || q.score === 100 ? 'low' : q.score < 50 ? 'high' : 'medium',
      concept: q.concept,
      action: item.action,
      practice_idea: item.drill,
      why_it_matters: item.why,
    }
  })
  const sharedLists =
    !run.path &&
    run.topic === 'Python' &&
    gaps.length === 2 &&
    reviews[2].misconception &&
    reviews[4].misconception
  const total = run.path?.total ?? items.length
  const summary = !count
    ? 'No questions were answered. Try another check to see which concepts to practice.'
    : !next.length && count < total
      ? 'Your submitted answers were correct. Finish a full check to cover more ground.'
      : !next.length
        ? 'Every answer was correct. Try the extension below with different inputs to check your reasoning.'
        : sharedLists
          ? 'Both missed questions involve a shared list. Trace which names and function calls use the same list, then try making a fresh copy.'
          : gaps.length
            ? `Start with question ${gaps[0].order_index + 1}. ${items[gaps[0].order_index].why}`
            : `Every answer you gave was correct. Try question ${skipped[0].order_index + 1} next to check a concept you skipped.`
  return {
    assessment_id: run.id,
    mode: 'skill',
    target_label: run.topic,
    student_name: run.name,
    initial_difficulty: items[0].difficulty,
    final_difficulty: items[items.length - 1].difficulty,
    created_at: run.created,
    completed_at: run.completed,
    answered_count: count,
    total_questions: total,
    overall_score: score,
    coverage_ratio: count / total,
    readiness_label: !count
      ? 'No answers'
      : count < total
        ? 'Partial check'
        : score >= 85
          ? 'Strong start'
          : score >= 70
            ? 'Solid foundation'
            : score >= 50
              ? 'Building confidence'
              : 'Review the basics',
    executive_summary: summary,
    scoring_methodology:
      (run.path
        ? 'Local rules choose each next question from a curated set. Beginner questions carry weight 1, intermediate 1.25 and advanced 1.5. The path records choices at the time you moved forward. Editing an earlier answer changes the score but keeps the questions you saw.'
        : 'This browser scores five fixed practice questions. Each beginner question has weight 1 and each intermediate question 1.25.') +
      ' Single choices earn all or no credit. On multi-select questions, each wrong selection cancels one correct choice. The minimum is zero. Skipped questions are excluded from the weighted average.',
    concept_metrics: metrics,
    strongest_concepts: concepts('strong'),
    partial_concepts: concepts('partial'),
    weakest_concepts: concepts('weak'),
    insufficient_evidence_concepts: metrics
      .filter((m) => m.sufficiency !== 'sufficient')
      .map((m) => m.concept),
    knowledge_gaps: [...new Set(gaps.map((q) => items[q.order_index].action))],
    misconceptions: gaps.flatMap((q) =>
      q.misconception
        ? [
            {
              concept: q.concept,
              misconception: q.misconception,
              correction: q.explanation,
              evidence: `Question ${q.order_index + 1} · Selected ${q.options
                .filter((o) => q.selected_option_ids.includes(o.id))
                .map((o) => o.text)
                .join(', ')}`,
            },
          ]
        : [],
    ),
    recommendations,
    question_reviews: reviews,
    agent_trace: trace(run),
  }
}

/** An illustrative Python run, scored identically to real practice and never saved. */
export function sampleReport(): DiagnosticReport {
  const run: Attempt = {
    id: 'practice-sample',
    topic: 'Python',
    created: '2026-04-08T10:00:00.000Z',
    completed: '2026-04-08T10:03:00.000Z',
    answers: {},
  }
  const choices = [['B'], ['D'], ['B'], ['B', 'C'], ['A']]
  questions(run).forEach((q, i) => {
    run.answers[q.id] = {
      question_id: q.id,
      selected_option_ids: choices[i],
      flagged: false,
      answered_at: run.completed!,
    }
  })
  return report(run)
}

function compare(previous: DiagnosticReport, latest: DiagnosticReport) {
  const deltas = latest.concept_metrics.map<ConceptTrendDelta>((m) => {
    const earlier = previous.concept_metrics.find((p) => p.concept === m.concept)?.score ?? null
    const delta = earlier === null || m.score === null ? null : rounded(m.score - earlier)
    return {
      concept: m.concept,
      target_label: latest.target_label,
      previous_score: earlier,
      latest_score: m.score,
      delta,
      status:
        delta === null
          ? 'new'
          : delta > 0
            ? 'improved'
            : delta < 0
              ? 'declined'
              : m.mastery_level === 'weak'
                ? 'repeated_weakness'
                : 'unchanged',
    }
  })
  return {
    target_label: latest.target_label,
    previous_id: previous.assessment_id,
    latest_id: latest.assessment_id,
    previous_date: previous.completed_at,
    latest_date: latest.completed_at,
    previous_score: previous.overall_score,
    latest_score: latest.overall_score,
    score_delta: rounded(latest.overall_score - previous.overall_score),
    concept_deltas: deltas,
  }
}

function overview(): HistoryOverview {
  const ids = store((s) =>
    Object.keys(s)
      .filter((k) => k.startsWith(namespace))
      .reverse()
      .map((k) => k.slice(namespace.length)),
  )
  const items: HistoryItem[] = []
  const reports: DiagnosticReport[] = []
  for (const id of ids) {
    try {
      const run = read(id)
      const r = run.completed ? report(run) : null
      if (r) reports.push(r)
      items.push({
        id,
        mode: 'skill',
        target_label: run.topic,
        skills: [run.topic],
        initial_difficulty: run.path?.steps[0].level ?? bank[run.topic][0].difficulty,
        total_questions: run.path?.total ?? bank[run.topic].length,
        created_at: run.created,
        completed_at: run.completed,
        status: r ? 'completed' : 'in_progress',
        overall_score: r?.overall_score ?? null,
        coverage_ratio: r?.coverage_ratio ?? null,
        strongest_concepts: r?.strongest_concepts ?? [],
        weakest_concepts: r?.weakest_concepts ?? [],
      })
    } catch {
      // One damaged local record should never hide all the others.
    }
  }
  items.sort((a, b) => (b.completed_at || b.created_at).localeCompare(a.completed_at || a.created_at))
  reports.sort((a, b) => b.completed_at.localeCompare(a.completed_at))
  const scored = reports.filter((r) => r.answered_count)
  const pairs = practiceTopics.flatMap((topic) =>
    [false, true].flatMap((adaptive) => {
      const [latest, previous] = scored.filter(
        (r) => r.target_label === topic && isAdaptive(r.assessment_id) === adaptive,
      )
      return previous ? [compare(previous, latest)] : []
    }),
  )
  const deltas = pairs.flatMap((p) => p.concept_deltas)
  return {
    items,
    total_completed: reports.length,
    average_score: scored.length
      ? rounded(scored.reduce((n, r) => n + r.overall_score, 0) / scored.length)
      : null,
    comparison_pairs: pairs,
    concepts_improved: deltas.filter((d) => d.status === 'improved'),
    repeated_weaknesses: deltas.filter((d) => d.status === 'repeated_weakness').map((d) => d.concept),
  }
}

export const practice = {
  async startAssessment(
    payload: Pick<CreateAssessmentPayload, 'target'> &
      Partial<CreateAssessmentPayload> & { adaptive?: boolean },
  ) {
    const topic = practiceTopics.find((t) => t.toLowerCase() === payload.target.trim().toLowerCase())
    if (!topic || (payload.mode && payload.mode !== 'skill')) {
      throw new Error('Choose Python, SQL or JavaScript for a practice check.')
    }
    const prefix = payload.adaptive ? 'practice-adaptive-' : 'practice-'
    const run: Attempt = {
      id:
        prefix +
        (globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random().toString(36).slice(2)),
      topic,
      name: payload.student_name?.trim() || undefined,
      timer: payload.timer_minutes ?? null,
      created: now(),
      completed: null,
      answers: {},
    }
    if (payload.adaptive) {
      const total = payload.total_questions ?? 5
      const level = payload.difficulty ?? 'beginner'
      if ((total !== 4 && total !== 5) || level === 'advanced') {
        throw new Error('Choose 4 or 5 questions and a beginner or intermediate starting level.')
      }
      run.path = {
        total,
        steps: [
          {
            level,
            time: run.created,
            reason: `Local rules start at your chosen ${level} level. Your answer determines the follow-up.`,
          },
        ],
      }
    }
    persist(run)
    return session(run)
  },
  async getAssessment(id: string) {
    return session(read(id))
  },
  async saveAnswer(id: string, payload: Answer) {
    const run = read(id)
    save(run, payload)
    persist(run)
    return {
      saved: true,
      question_id: payload.question_id,
      evaluated_preview_score: null,
      difficulty_hint: null,
    }
  },
  async nextQuestion(
    id: string,
    payload: Omit<Answer, 'question_id'> & { current_question_id: string | null },
  ): Promise<NextQuestionResponse> {
    const run = read(id)
    const current = payload.current_question_id
    if (current) {
      save(run, { ...payload, question_id: current })
      advance(run, current)
      persist(run)
    }
    const items = questions(run)
    const next = items[items.findIndex((q) => q.id === current) + 1]
    return {
      completed_generation: !next,
      question: next ?? null,
      current_difficulty: (next || items[items.length - 1]).difficulty,
      adaptive_transition: run.path && next ? next.adaptive_reason : '',
      questions_generated: items.length,
      total_questions: run.path?.total ?? items.length,
      agent_trace: trace(run),
    }
  },
  async submitAssessment(id: string) {
    const run = read(id)
    if (!run.completed) {
      run.completed = now()
      persist(run)
    }
    return report(run)
  },
  async getReport(id: string) {
    return report(read(id))
  },
  async getHistory() {
    return overview()
  },
  async deleteAssessment(id: string) {
    store((s) => s.removeItem(namespace + id))
    return { deleted: true }
  },
}
