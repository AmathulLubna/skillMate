const assert = require('node:assert/strict')
const {
  practice: p,
  practiceTopics,
  isPractice,
  isAdaptive,
  sampleReport,
} = require('../.tests-build/practice.js')
const { adaptiveSets } = require('../.tests-build/practiceData.js')
Object.defineProperty(globalThis, 'localStorage', {
  value: new (class {
    getItem(k) {
      return this[k] ?? null
    }
    setItem(k, v) {
      this[k] = v
    }
    removeItem(k) {
      delete this[k]
    }
  })(),
})
const flatten = (topic) =>
  adaptiveSets[topic].flatMap((c) => [...Object.values(c.start), ...Object.values(c.followup ?? {})])
const w = { beginner: 1, intermediate: 1.25, advanced: 1.5 }
const round = (x) => Math.round(x * 10) / 10
async function drive(target, difficulty, total_questions, pattern, retain = false) {
  const session = await p.startAssessment({ target, difficulty, total_questions, adaptive: true })
  const { id } = session
  assert(isPractice(id) && isAdaptive(id))
  assert.equal(session.questions.length, 1)
  assert.equal(session.initial_difficulty, difficulty)
  assert.equal(session.agent_trace.length, 1)
  assert.equal(session.concept_blueprint.length, Math.ceil(total_questions / 2))
  let scores = [],
    weights = [],
    prompts = new Set()
  let q = session.questions[0]
  for (let i = 0; i < total_questions; i++) {
    assert.equal(q.order_index, i)
    assert(!prompts.has(q.prompt))
    prompts.add(q.prompt)
    const key = flatten(target).find((x) => x.prompt === q.prompt)
    assert(key)
    const wrong = 'ABCD'.split('').filter((x) => !key.correct.includes(x))[0]
    const choice = pattern[i]
    const ids =
      choice === '1'
        ? key.correct
        : choice === '2'
          ? []
          : choice === '3'
            ? key.correct.slice(0, 1)
            : [wrong]
    const score =
      choice === '1' ? 100 : choice === '2' ? null : choice === '3' ? 100 / key.correct.length : 0
    scores.push(score)
    weights.push(score === null ? 0 : w[q.difficulty])
    const payload = { current_question_id: q.id, selected_option_ids: ids }
    const next = await p.nextQuestion(id, payload)
    assert.equal(next.questions_generated, Math.min(i + 2, total_questions))
    assert.equal(next.agent_trace.length, next.questions_generated)
    assert.equal(next.total_questions, total_questions)
    assert.equal(next.completed_generation, i + 1 === total_questions)
    const reloaded = await p.getAssessment(id)
    assert.equal(reloaded.questions.length, next.questions_generated)
    assert.deepEqual(reloaded.agent_trace, next.agent_trace)
    assert.deepEqual((await p.nextQuestion(id, payload)).question, next.question)
    if (i + 1 < total_questions) {
      assert.equal(next.question.concept === q.concept, i % 2 === 0)
      assert.equal(
        next.current_difficulty,
        score === 100
          ? i % 2 === 0 && q.difficulty === 'intermediate'
            ? 'advanced'
            : 'intermediate'
          : 'beginner',
      )
      assert.equal(next.question.difficulty, next.current_difficulty)
      assert(next.question.adaptive_reason.length > 15)
      q = next.question
    }
  }
  const r = await p.submitAssessment(id)
  assert.equal(r.agent_trace.length, total_questions)
  assert.equal(r.question_reviews.length, total_questions)
  assert.equal(r.concept_metrics.length, Math.ceil(total_questions / 2))
  assert.deepEqual(
    r.question_reviews.map((q) => q.score),
    scores,
  )
  const weighted = scores.reduce((sum, s, i) => sum + s * weights[i], 0)
  const count = weights.reduce((n, x) => n + x, 0)
  assert.equal(r.overall_score, count ? round(weighted / count) : 0)
  assert.equal(r.coverage_ratio, scores.filter((x) => x !== null).length / total_questions)
  assert.equal(r.initial_difficulty, difficulty)
  assert.equal(new Set(r.recommendations.map((x) => x.concept)).size, r.recommendations.length)
  for (const m of r.concept_metrics) {
    const ans = r.question_reviews.filter((q) => q.concept === m.concept && q.answered)
    assert.equal(m.questions_tested, ans.length)
    assert.equal(
      m.sufficiency,
      ans.length === 2 ? 'sufficient' : ans.length === 1 ? 'limited_evidence' : 'not_tested',
    )
    assert.equal(
      m.score,
      ans.length
        ? round(
            ans.reduce((n, q) => n + q.score * w[q.difficulty], 0) /
              ans.reduce((n, q) => n + w[q.difficulty], 0),
          )
        : null,
    )
  }
  if (!retain) await p.deleteAssessment(id)
  return r
}
async function main() {
  assert.equal(sampleReport().overall_score, 56.5)
  assert.equal(localStorage.length, undefined)
  assert.equal((await p.getHistory()).items.length, 0)
  await assert.rejects(p.startAssessment({ target: 'SQL', adaptive: true, total_questions: 9 }))
  await assert.rejects(p.startAssessment({ target: 'SQL', adaptive: true, difficulty: 'advanced' }))
  let n = 0
  for (const topic of practiceTopics) {
    for (const level of ['beginner', 'intermediate']) {
      for (const size of [4, 5]) {
        for (let j = 0; j < Math.pow(3, size); j++) {
          await drive(topic, level, size, j.toString(3).padStart(size, '0'))
          n++
        }
        await drive(topic, level, size, '13131')
        n++
      }
    }
  }
  console.log('Adaptive branches checked:', n)
  const sample = await p.startAssessment({ target: 'Python', adaptive: true, total_questions: 5 })
  const follow = await p.nextQuestion(sample.id, {
    current_question_id: sample.questions[0].id,
    selected_option_ids: ['B'],
  })
  assert.equal(follow.question.difficulty, 'intermediate')
  await p.saveAnswer(sample.id, { question_id: sample.questions[0].id, selected_option_ids: ['A'] })
  assert.deepEqual((await p.getAssessment(sample.id)).questions[1], follow.question)
  const partial = await p.submitAssessment(sample.id)
  assert.equal(partial.overall_score, 0)
  assert.equal(partial.total_questions, 5)
  assert.equal(partial.coverage_ratio, 0.2)
  assert.equal(partial.question_reviews.length, 2)
  await p.deleteAssessment(sample.id)
  for (let i = 0; i < 2; i++) {
    await drive('Python', 'beginner', 5, i ? '11111' : '00000', true)
    const s = await p.startAssessment({ target: 'Python' })
    await p.saveAnswer(s.id, { question_id: s.questions[0].id, selected_option_ids: [i ? 'B' : 'A'] })
    await p.submitAssessment(s.id)
  }
  const history = await p.getHistory()
  assert.equal(history.comparison_pairs.length, 2)
  for (const pair of history.comparison_pairs) {
    assert.equal(isAdaptive(pair.previous_id), isAdaptive(pair.latest_id))
    assert.equal(pair.score_delta, 100)
  }
  console.log(
    'Sample isolation, early submission, review edits, trend separation and completion passed',
  )
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
