const assert = require('node:assert/strict')
const { practice: p, practiceTopics, isPractice } = require('../.tests-build/practice.js')
const { bank } = require('../.tests-build/practiceData.js')
const keys = {
  Python: ['B', 'D', 'A', 'BC', 'C'],
  SQL: ['C', 'A', 'D', 'AD', 'B'],
  JavaScript: ['D', 'B', 'C', 'BD', 'A'],
}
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
async function main() {
  assert.deepEqual(practiceTopics, Object.keys(keys))
  await assert.rejects(p.startAssessment({ target: 'CSS' }))
  assert.deepEqual((await p.getHistory()).items, [])
  for (const topic of practiceTopics) {
    const { id, questions } = await p.startAssessment({ target: topic })
    assert(isPractice(id))
    assert.equal(questions.length, 5)
    assert.equal(new Set(questions.map((q) => q.concept)).size, 5)
    assert.equal(new Set(questions.map((q) => q.id)).size, 5)
    assert.equal((await p.getHistory()).items[0].status, 'in_progress')
    await assert.rejects(p.getReport(id))
    await assert.rejects(
      p.saveAnswer(id, { question_id: questions[0].id, selected_option_ids: ['A', 'B'] }),
    )
    await assert.rejects(p.saveAnswer(id, { question_id: 'invalid', selected_option_ids: [] }))
    await assert.rejects(p.saveAnswer(id, { question_id: questions[0].id, selected_option_ids: ['Z'] }))
    for (const [i, q] of questions.entries()) {
      assert.equal(q.order_index, i)
      assert.equal(q.question_type, i === 3 ? 'multi_select' : 'mcq')
      assert.equal(q.options.length, 4)
      assert.equal(new Set(q.options.map((x) => x.text)).size, 4)
      const out = await p.nextQuestion(id, {
        current_question_id: q.id,
        selected_option_ids:
          i === 0
            ? keys[topic][i].split('')
            : i === 3
              ? [keys[topic][3][0]]
              : i === 1
                ? ['B', 'D'].filter((k) => k !== keys[topic][i]).slice(0, 1)
                : [],
        flagged: i === 4,
      })
      assert.equal(out.question?.id, questions[i + 1]?.id)
      assert.equal(out.completed_generation, i === 4)
    }
    assert((await p.getAssessment(id)).answers[questions[4].id].flagged)
    const out = await p.submitAssessment(id)
    assert.equal(out.total_questions, 5)
    assert.equal(out.answered_count, 3)
    assert.equal(out.coverage_ratio, 0.6)
    assert.equal(out.overall_score, 50)
    assert.equal(out.recommendations.length, 4)
    assert.equal(out.weakest_concepts.length, 1)
    assert.equal(out.partial_concepts.length, 1)
    assert.equal(out.strongest_concepts.length, 1)
    assert.deepEqual(
      out.question_reviews.map((q) => q.score),
      [100, 0, null, 50, null],
    )
    assert.deepEqual(out, await p.submitAssessment(id))
    assert.deepEqual(out, await p.getReport(id))
    await assert.rejects(p.saveAnswer(id, { question_id: questions[0].id, selected_option_ids: ['C'] }))
    await new Promise((resolve) => setTimeout(resolve, 10))
    const retake = await p.startAssessment({ target: topic })
    for (const [i, q] of retake.questions.entries()) {
      await p.saveAnswer(retake.id, {
        question_id: q.id,
        selected_option_ids: keys[topic][i].split(''),
      })
    }
    const perfect = await p.submitAssessment(retake.id)
    assert.equal(perfect.overall_score, 100)
    assert.equal(perfect.strongest_concepts.length, 5)
    assert.equal(perfect.weakest_concepts.length, 0)
    assert.equal(perfect.recommendations[0].priority, 'low')
    const overview = await p.getHistory()
    const pair = overview.comparison_pairs.find((p) => p.target_label === topic)
    assert.equal(pair.previous_id, id)
    assert.equal(pair.latest_id, retake.id)
    assert.equal(pair.score_delta, 50)
    assert.equal(pair.concept_deltas.filter((d) => d.status === 'improved').length, 2)
    console.log(topic, 'ok')
  }
  localStorage.setItem('skillmate:practice:v1:practice-corrupt', 'nonsense')
  localStorage.setItem('another_app', 'do not delete')
  const history = await p.getHistory()
  assert.equal(history.items.length, 6)
  assert.equal(history.total_completed, 6)
  assert.equal(history.average_score, 75)
  for (const old of history.items) {
    await p.deleteAssessment(old.id)
    await assert.rejects(p.getReport(old.id))
  }
  assert.equal((await p.getHistory()).items.length, 0)
  assert.equal(localStorage.getItem('another_app'), 'do not delete')
  const blank = await p.startAssessment({ target: 'python' })
  const empty = await p.submitAssessment(blank.id)
  assert.equal(empty.answered_count, 0)
  assert.equal(empty.weakest_concepts.length, 0)
  assert.equal(empty.knowledge_gaps.length, 0)
  assert.equal((await p.getHistory()).average_score, null)
  const { questions, id } = await p.startAssessment({ target: 'SQL' })
  await p.saveAnswer(id, {
    question_id: questions[3].id,
    selected_option_ids: ['A', 'A', 'B', 'C', 'D'],
  })
  const maxGuess = await p.submitAssessment(id)
  assert.equal(maxGuess.overall_score, 0)
  localStorage.setItem = () => {
    throw Error('Quota full')
  }
  await assert.rejects(p.startAssessment({ target: 'SQL' }), /storage/)
  console.log('Persistence, validation, history, scoring and error checks passed')
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
