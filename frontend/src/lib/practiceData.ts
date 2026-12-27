import type { Difficulty } from './types'

/** Keep option IDs stable for saved attempts. */
export interface Exercise {
  concept: string
  difficulty: Difficulty
  prompt: string
  code: string
  options: [string, string, string, string]
  correct: string[]
  /** One specific distractor can illustrate a common error. Leave ambiguous guesses alone. */
  pitfall?: { option: string; title: string }
  explanation: string
  action: string
  drill: string
  why: string
}

export const bank: Record<string, Exercise[]> = {
  Python: [
    {
      concept: 'List slicing',
      difficulty: 'beginner',
      prompt: 'Which scores does this slice print?',
      code: 'scores = [10, 20, 30, 40, 50]\nprint(scores[1:4])',
      options: ['[10, 20, 30]', '[20, 30, 40]', '[20, 30, 40, 50]', '[10, 20, 30, 40]'],
      correct: ['B'],
      pitfall: { option: 'C', title: 'Including the stop index in a slice' },
      explanation:
        'Python starts counting at 0. The slice includes index 1 and stops before index 4, so it keeps 20, 30 and 40.',
      action: 'Mark the start and stop of a slice',
      drill:
        'Label the five scores with indexes 0–4. Predict scores[:2] and scores[2:], then join the two slices to recover the original list.',
      why: 'The same boundary can split a list into batches without skipping or repeating an item.',
    },
    {
      concept: 'Dictionary lookups',
      difficulty: 'beginner',
      prompt: 'A brand new player wins a round. What does this print?',
      code: 'wins = {"Sam": 2}\nwins["Kai"] = wins.get("Kai", 0) + 1\nprint(wins["Kai"])',
      options: ['0', '2', 'KeyError', '1'],
      correct: ['D'],
      pitfall: { option: 'C', title: 'Expecting a missing key to raise an error with get' },
      explanation:
        'The key "Kai" is missing, so get returns its fallback value of 0. The assignment stores 0 + 1 under "Kai".',
      action: 'Count events as they arrive',
      drill:
        'Start with an empty dictionary. Use get to count the names Kai, Sam, Kai. Check that Kai has 2 wins and Sam has 1.',
      why: 'Providing a fallback keeps the first event for a new key from raising a KeyError.',
    },
    {
      concept: 'List references',
      difficulty: 'intermediate',
      prompt: 'After the edit, what does the original playlist contain?',
      code: 'songs = ["Rain", "Sky"]\nqueue = songs\nqueue.append("Dawn")\nprint(songs)',
      options: ["['Rain', 'Sky', 'Dawn']", "['Rain', 'Sky']", "['Dawn']", 'None'],
      correct: ['A'],
      pitfall: { option: 'B', title: 'Treating assignment as a list copy' },
      explanation:
        'Both names point to the same list. Calling append changes that list in place, so both names show the new song.',
      action: 'Separate a copy from the original',
      drill:
        'Replace queue = songs with queue = songs.copy(). Append a song and print both lists. Compare queue is songs before and after the change.',
      why: 'An independent queue lets you edit what plays next without changing the saved playlist.',
    },
    {
      concept: 'Comprehensions',
      difficulty: 'intermediate',
      prompt: 'Which expressions produce [4, 8] with these inputs?',
      code: 'nums = [1, 2, 3, 4]',
      options: [
        '[n * 2 for n in nums if n > 2]',
        '[n * 2 for n in nums if n % 2 == 0]',
        '[n * 2 for n in nums[1::2]]',
        '[n ** 2 for n in nums if n % 2 == 0]',
      ],
      correct: ['B', 'C'],
      pitfall: { option: 'A', title: 'Filtering by size instead of evenness' },
      explanation:
        'Filtering even values keeps 2 and 4. In this list, taking every second value from index 1 also keeps 2 and 4. Both expressions then double those values.',
      action: 'Trace filtering before transformation',
      drill:
        'Change nums to [2, 1, 4, 3]. Run both correct expressions again and explain why only one still gives [4, 8].',
      why: 'A filter tests values. A slice selects positions. Their results can diverge when the data changes order.',
    },
    {
      concept: 'Default arguments',
      difficulty: 'intermediate',
      prompt: 'What does the second call to save return?',
      code: 'def save(tag, tags=[]):\n    tags.append(tag)\n    return tags\n\nsave("red")\nprint(save("blue"))',
      options: ["['blue']", "['red']", "['red', 'blue']", 'TypeError'],
      correct: ['C'],
      pitfall: { option: 'A', title: 'Expecting a fresh default list on every call' },
      explanation:
        'Python creates the default list when it defines save. Both calls use that same list. The first adds "red" and the second adds "blue".',
      action: 'Give each call a fresh list',
      drill:
        'Change the default to None. Inside save, create a new list when tags is None. Run the two calls again and check that only blue appears.',
      why: 'Reusing mutable defaults can accidentally carry one user’s data into another call.',
    },
  ],
  SQL: [
    {
      concept: 'Row filters',
      difficulty: 'beginner',
      prompt: 'A table holds scores of 70, 80, 85 and 90. Which scores does this query return?',
      code: 'SELECT score FROM results\nWHERE score >= 80 AND score < 90\nORDER BY score;',
      options: ['85', '80, 85, 90', '80, 85', '70, 80, 85'],
      correct: ['C'],
      pitfall: { option: 'B', title: 'Including the upper limit in a strict comparison' },
      explanation:
        'Both conditions must hold. The lower bound includes 80 and the upper bound excludes 90. The matching scores are 80 and 85.',
      action: 'Test the edges of a range',
      drill:
        'Compare the original filter with score BETWEEN 80 AND 90. Predict which extra row appears, then check it.',
      why: 'Clear boundaries prevent overlapping score bands and double counts.',
    },
    {
      concept: 'Counting NULLs',
      difficulty: 'beginner',
      prompt: 'Four orders have coupon values of SAVE, NULL, SAVE and NULL. Which counts come back?',
      code: 'SELECT COUNT(*), COUNT(coupon)\nFROM orders;',
      options: ['4, 2', '4, 1', '2, 2', '4, 4'],
      correct: ['A'],
      pitfall: { option: 'B', title: 'Counting only distinct coupon values' },
      explanation:
        'COUNT(*) includes all four rows. COUNT(coupon) counts the two non-NULL values, including both appearances of SAVE.',
      action: 'Compare three ways to count',
      drill:
        'Add COUNT(DISTINCT coupon) to the query. With the same data, check that it returns 1 alongside 4 and 2.',
      why: 'Counting rows, filled fields and unique values answers three different reporting questions.',
    },
    {
      concept: 'Outer joins',
      difficulty: 'intermediate',
      prompt:
        'Mira has two orders. Jay has none. They are the only customers. How many rows does the query return?',
      code: 'SELECT c.name, o.id\nFROM customers AS c\nLEFT JOIN orders AS o\n  ON c.id = o.customer_id;',
      options: ['1', '2', '4', '3'],
      correct: ['D'],
      explanation:
        'Mira matches two order rows. LEFT JOIN also keeps Jay with NULL in the order column. That makes three rows.',
      action: 'Draw the matching rows',
      drill:
        'Write out (Mira, 101), (Mira, 102) and (Jay, NULL). Switch to INNER JOIN and cross out the row that disappears.',
      why: 'A left join keeps customers with no orders while still repeating customers who have multiple matches.',
    },
    {
      concept: 'Group filters',
      difficulty: 'intermediate',
      prompt:
        'The table has one row per sale. Which clauses can finish this query to keep only regions with at least three sales?',
      code: 'SELECT region, COUNT(*)\nFROM sales\nGROUP BY region',
      options: [
        'HAVING COUNT(*) >= 3',
        'WHERE COUNT(*) >= 3',
        'HAVING COUNT(*) > 3',
        'HAVING COUNT(*) > 2',
      ],
      correct: ['A', 'D'],
      pitfall: { option: 'B', title: 'Filtering a group count with WHERE' },
      explanation:
        'HAVING filters groups after counting. A count is a whole number, so > 2 and >= 3 mean the same thing. Using > 3 drops groups with exactly three sales.',
      action: 'Filter groups after counting',
      drill:
        'Sketch regions with 2, 3 and 4 sales. Test each HAVING condition and check which ones keep both 3 and 4.',
      why: 'Aggregate filters let you select groups by totals while preserving every row that contributes to those totals.',
    },
    {
      concept: 'Window functions',
      difficulty: 'intermediate',
      prompt: 'Four players scored 100, 90, 90 and 70. What rank does the player with 70 receive?',
      code: 'SELECT player, DENSE_RANK() OVER (\n  ORDER BY score DESC\n) AS place\nFROM players;',
      options: ['2', '3', '4', '1'],
      correct: ['B'],
      pitfall: { option: 'C', title: 'Leaving a gap after a tie in DENSE_RANK' },
      explanation:
        'DENSE_RANK assigns one rank per distinct score, with no gaps. The players receive ranks 1, 2, 2 and 3.',
      action: 'Rank a leaderboard with ties',
      drill:
        'Add RANK() next to DENSE_RANK() using the same window. Check why 70 gets rank 4 in one column and 3 in the other.',
      why: 'The choice of ranking function changes who qualifies for the top three places when scores tie.',
    },
  ],
  JavaScript: [
    {
      concept: 'Array mapping',
      difficulty: 'beginner',
      prompt: 'After the points are doubled, which two numbers appear in the console?',
      code: 'const points = [2, 4, 6]\nconst bonus = points.map(n => n * 2)\nconsole.log(points[1], bonus[1])',
      options: ['8 8', '2 4', '4 4', '4 8'],
      correct: ['D'],
      pitfall: { option: 'A', title: 'Expecting map to replace values in the original array' },
      explanation:
        'Index 1 holds 4 in points. map builds a new array with the doubled numbers, so index 1 in bonus holds 8.',
      action: 'Trace the output of map',
      drill:
        'Replace n * 2 with n + 3. Write out points and bonus side by side, then compare your predictions with the console.',
      why: 'Keeping original values available lets you show a before-and-after comparison.',
    },
    {
      concept: 'Default values',
      difficulty: 'beginner',
      prompt: 'Zero is a valid volume setting. What does this code log?',
      code: 'const volume = 0\nconsole.log(volume || 5, volume ?? 5)',
      options: ['0 0', '5 0', '0 5', '5 5'],
      correct: ['B'],
      pitfall: { option: 'D', title: 'Treating zero as a missing value with ??' },
      explanation:
        'Zero is falsy, so || uses 5. The ?? operator uses a fallback only for null or undefined, so it keeps 0.',
      action: 'Preserve valid falsy settings',
      drill:
        'Repeat the expression with false, an empty string, null and undefined. Mark where the two operators disagree.',
      why: 'The right fallback can preserve a user’s choice to mute a player or disable a feature.',
    },
    {
      concept: 'Shallow copies',
      difficulty: 'intermediate',
      prompt: 'A draft gets a new tag. How many tags does the original have now?',
      code: 'const post = { tags: ["web"] }\nconst draft = { ...post }\ndraft.tags.push("css")\nconsole.log(post.tags.length)',
      options: ['1', '0', '2', 'TypeError'],
      correct: ['C'],
      pitfall: { option: 'A', title: 'Expecting an object spread to copy nested arrays' },
      explanation:
        'Spreading post copies its top-level properties. Both objects still refer to the same tags array, so push changes what both objects see.',
      action: 'Copy the nested array',
      drill:
        'Create the draft with { ...post, tags: [...post.tags] }. Push another tag and check that the original still has one.',
      why: 'Copying the nested value keeps draft edits from leaking into saved content.',
    },
    {
      concept: 'Array mutation',
      difficulty: 'intermediate',
      prompt: 'Run each line separately on a fresh queue. Which lines change the original array?',
      code: 'const queue = ["a", "b", "c"]',
      options: [
        'queue.slice(1)',
        'queue.shift()',
        'queue.filter(x => x !== "b")',
        'queue.splice(1, 1)',
      ],
      correct: ['B', 'D'],
      pitfall: { option: 'A', title: 'Confusing slice with splice' },
      explanation:
        'shift removes the first item and splice removes the item at index 1. These calls to slice and filter return new arrays while leaving queue intact.',
      action: 'Check which operations change state',
      drill:
        'Run each expression on a fresh queue. Log its return value and queue itself. Compare the results of slice and splice.',
      why: 'Knowing when an array changes in place helps you keep shared application state predictable.',
    },
    {
      concept: 'Promise timing',
      difficulty: 'intermediate',
      prompt: 'In a browser, what order do the three messages appear in?',
      code: 'console.log("A")\nsetTimeout(() => console.log("B"), 0)\nPromise.resolve().then(() => console.log("C"))',
      options: ['A C B', 'A B C', 'C A B', 'B A C'],
      correct: ['A'],
      pitfall: { option: 'B', title: 'Running a zero-delay timer before a queued microtask' },
      explanation:
        'A logs immediately. The resolved promise queues C as a microtask, which runs after the script finishes and before the timer task logs B.',
      action: 'Separate immediate work from callbacks',
      drill:
        'Add console.log("D") at the end. Predict where D appears relative to C, then run it in the browser console.',
      why: 'Understanding callback order helps explain why a screen can update before a timer runs.',
    },
  ],
}

type Variant = Omit<Exercise, 'concept' | 'difficulty' | 'action' | 'why'>
export type StartLevel = 'beginner' | 'intermediate'
interface AdaptiveConcept {
  start: Record<StartLevel, Exercise>
  followup?: Record<Difficulty, Exercise>
}

// Variants share the learning goal, with a dedicated example and drill for each branch.
function variant(base: Exercise, difficulty: Difficulty, example: Variant): Exercise {
  return { concept: base.concept, action: base.action, why: base.why, difficulty, ...example }
}

function pair(
  base: Exercise,
  cases: {
    intermediate: Variant
    support: Variant
    challenge: Variant
    stretch: Variant
  },
): AdaptiveConcept {
  return {
    start: { beginner: base, intermediate: variant(base, 'intermediate', cases.intermediate) },
    followup: {
      beginner: variant(base, 'beginner', cases.support),
      intermediate: variant(base, 'intermediate', cases.challenge),
      advanced: variant(base, 'advanced', cases.stretch),
    },
  }
}

function transfer(base: Exercise, easier: Variant): AdaptiveConcept {
  return { start: { beginner: variant(base, 'beginner', easier), intermediate: base } }
}

export const adaptiveSets: Record<string, AdaptiveConcept[]> = {
  Python: [
    pair(bank.Python[0], {
      intermediate: {
        prompt: 'Which three stops remain in the middle of the route?',
        code: 'route = ["A", "B", "C", "D", "E", "F"]\nprint(route[-4:-1])',
        options: ["['B', 'C', 'D']", "['C', 'D', 'E', 'F']", "['C', 'D', 'E']", '[]'],
        correct: ['C'],
        explanation:
          'Count back from F at index −1. C is at −4, and the slice stops before F. The result is C, D and E.',
        drill:
          'Write the negative indexes under each stop and convert route[-4:-1] to a slice with positive indexes.',
      },
      support: {
        prompt: 'Which names are in this two-person team?',
        code: 'names = ["Ana", "Bo", "Cy"]\nprint(names[:2])',
        options: ["['Ana', 'Bo']", "['Ana', 'Bo', 'Cy']", "['Bo', 'Cy']", "['Cy']"],
        correct: ['A'],
        explanation:
          'Without a start index, Python starts at 0. The stop index 2 is excluded, so the team has the names at 0 and 1.',
        drill: 'Try names[:1], names[:2] and names[:3]. Count the names each slice keeps.',
      },
      challenge: {
        prompt: 'A runner records every second lap starting at index 1. Which times are printed?',
        code: 'times = [30, 29, 28, 27, 26, 25]\nprint(times[1:5:2])',
        options: ['[29, 28, 27, 26]', '[30, 28, 26]', '[29, 27, 25]', '[29, 27]'],
        correct: ['D'],
        explanation:
          'The step is 2. Python takes indexes 1 and 3, then reaches the excluded stop index 5.',
        drill: 'Remove the stop index to get times[1::2]. Identify which lap now appears.',
      },
      stretch: {
        prompt: 'Which slices return [50, 30, 10] in that order?',
        code: 'scores = [10, 20, 30, 40, 50, 60]',
        options: ['scores[-2::-2]', 'scores[4:0:-2]', 'scores[4::-2]', 'scores[-2:-1:-2]'],
        correct: ['A', 'C'],
        explanation:
          'Both −2 and 4 point to 50. With step −2 and an omitted stop, the slice visits indexes 4, 2 and 0. An explicit stop at 0 would exclude 10.',
        drill: 'Compare scores[4::-2] and scores[4:0:-2]. Trace the last visited index for each.',
      },
    }),
    pair(bank.Python[1], {
      intermediate: {
        prompt: 'An item has a saved price of zero. Which value is printed?',
        code: 'prices = {"sample": 0}\nprint(prices.get("sample", 9))',
        options: ['9', '0', 'None', 'KeyError'],
        correct: ['B'],
        explanation:
          'get returns the stored value whenever the key exists, even when that value is zero. The default applies only to missing keys.',
        drill: 'Replace 0 with None, then remove the key entirely. Compare the return values.',
      },
      support: {
        prompt: 'What is the score for the team that has no entry yet?',
        code: 'scores = {"blue": 5}\nprint(scores.get("red", 1))',
        options: ['5', '0', '1', 'KeyError'],
        correct: ['C'],
        explanation:
          'There is no red entry. The second argument to get supplies the value 1 for this lookup.',
        drill: 'Add a red entry with value 3. Repeat the lookup to see when the fallback applies.',
      },
      challenge: {
        prompt: 'Which two statements are true after this code runs?',
        code: 'counts = {"red": 2}\nvalue = counts.get("blue", 0)',
        options: [
          'value is 0',
          'counts now has two keys',
          'value is None',
          'counts still has just one key',
        ],
        correct: ['A', 'D'],
        explanation:
          'get returns the fallback of 0 for the missing blue key. The lookup leaves the dictionary unchanged.',
        drill: 'Use setdefault in place of get. Compare the keys in counts before and after the call.',
      },
      stretch: {
        prompt: 'The same fallback list is used twice. What is printed?',
        code: 'teams = {}\nempty = []\nteams.setdefault("A", empty).append(1)\nteams.setdefault("B", empty).append(2)\nprint(teams["A"])',
        options: ['[]', '[1, 2]', '[1]', '[2]'],
        correct: ['B'],
        explanation:
          'Each missing key receives the very same list object. Both append calls change it, so both keys show [1, 2].',
        drill:
          'Use a fresh [] in each setdefault call. Check whether teams["A"] is teams["B"] afterward.',
      },
    }),
    transfer(bank.Python[2], {
      prompt: 'Which list is printed after the last track is added?',
      code: 'queue = ["Sky"]\nqueue.append("Rain")\nprint(queue)',
      options: ["['Rain']", "['Sky', 'Rain']", "['Rain', 'Sky']", 'None'],
      correct: ['B'],
      explanation: 'append changes the existing list in place. It adds Rain after Sky.',
      drill:
        'Add a second name for the list with songs = queue. Append one more item and inspect both names.',
    }),
  ],
  SQL: [
    pair(bank.SQL[0], {
      intermediate: {
        prompt: 'Scores are 70, 80, 85 and 90. Which rows pass this filter?',
        code: 'SELECT score FROM results\nWHERE score < 80 OR score >= 85 AND score < 90\nORDER BY score;',
        options: ['70, 85, 90', '85', '70, 80, 85', '70, 85'],
        correct: ['D'],
        explanation:
          'SQL evaluates AND before OR. The first condition matches 70. The other two together match 85.',
        drill: 'Add parentheses around the AND terms. Rewrite the query using two explicit ranges.',
      },
      support: {
        prompt: 'Scores are 70, 80, 85 and 90. Which values meet the minimum?',
        code: 'SELECT score FROM results\nWHERE score >= 85\nORDER BY score;',
        options: ['90', '85, 90', '70, 80', '80, 85, 90'],
        correct: ['B'],
        explanation:
          'The operator >= includes 85 itself as well as larger values. Only 85 and 90 qualify.',
        drill: 'Replace >= with >. Check the one row that changes.',
      },
      challenge: {
        prompt: 'Scores are 70, 80, 85 and 90. Which filters keep exactly 80 and 85?',
        code: 'SELECT score FROM results',
        options: [
          'WHERE score BETWEEN 80 AND 85',
          'WHERE score > 80 AND score < 90',
          'WHERE score BETWEEN 80 AND 90',
          'WHERE score IN (80, 85)',
        ],
        correct: ['A', 'D'],
        explanation:
          'BETWEEN includes both endpoints. IN lists the two values explicitly. Both match exactly the two target rows in this data.',
        drill: 'Insert a score of 82 and compare both correct filters. Which one includes it?',
      },
      stretch: {
        prompt: 'The scores are 70, 80, 85 and 90. How many rows survive this exclusion?',
        code: 'SELECT COUNT(*) FROM results\nWHERE score NOT IN (80, NULL);',
        options: ['3', '4', '0', '1'],
        correct: ['C'],
        explanation:
          'For 80 the condition is false. For every other score the comparison against NULL leaves the condition unknown. WHERE keeps only true rows.',
        drill:
          'Remove NULL from the exclusion list, then compare the count. For a subquery, try filtering out NULL first.',
      },
    }),
    pair(bank.SQL[1], {
      intermediate: {
        prompt: 'The coupon values are SAVE, NULL, SAVE and NULL. What does this query return?',
        code: 'SELECT COUNT(DISTINCT coupon), COUNT(coupon)\nFROM orders;',
        options: ['2, 4', '1, 1', '2, 2', '1, 2'],
        correct: ['D'],
        explanation:
          'There is one distinct non-NULL coupon and two non-NULL occurrences. Both counts ignore missing coupons.',
        drill:
          'Add an order with coupon DEAL. Predict the two new counts before running the query again.',
      },
      support: {
        prompt: 'Two orders have a coupon and two have NULL. How many orders does this count?',
        code: 'SELECT COUNT(*) FROM orders;',
        options: ['2', '4', '1', '0'],
        correct: ['B'],
        explanation: 'COUNT(*) counts every row, including both rows that have no coupon.',
        drill: 'Add WHERE coupon IS NOT NULL and count the remaining rows.',
      },
      challenge: {
        prompt:
          'The coupon values are SAVE, NULL, SAVE and NULL. Which expressions count the two missing coupons for any such table?',
        code: 'SELECT ... FROM orders;',
        options: [
          'COUNT(*) - COUNT(coupon)',
          'COUNT(coupon IS NULL)',
          'COUNT(CASE WHEN coupon IS NULL THEN 1 END)',
          'COUNT(*)',
        ],
        correct: ['A', 'C'],
        explanation:
          'Subtracting the non-NULL count leaves the missing rows. The CASE expression returns 1 only for a missing coupon and NULL otherwise. Counting a true-or-false expression counts both outcomes.',
        drill: 'Add another missing coupon and see which counts rise from 2 to 3.',
      },
      stretch: {
        prompt:
          'The coupon values are SAVE, NULL, SAVE and NULL. How many rows does this expression count?',
        code: "SELECT COUNT(CASE WHEN coupon = 'SAVE'\n  THEN 1 ELSE 0 END) FROM orders;",
        options: ['2', '1', '0', '4'],
        correct: ['D'],
        explanation:
          'Both 1 and 0 are non-NULL, so COUNT includes all four rows. SUM would add just the two matching values of 1.',
        drill: 'Compare COUNT with SUM on this same CASE expression. Then omit ELSE 0 and repeat.',
      },
    }),
    transfer(bank.SQL[2], {
      prompt:
        'A report must keep every customer, including people with no orders. Which join belongs in the blank?',
      code: 'SELECT c.name, o.id\nFROM customers AS c\n___ orders AS o ON c.id = o.customer_id;',
      options: ['INNER JOIN', 'RIGHT JOIN', 'LEFT JOIN', 'CROSS JOIN'],
      correct: ['C'],
      explanation:
        'Customers are on the left. A LEFT JOIN keeps each customer and supplies NULL for order columns when no order matches.',
      drill: 'Draw one customer with no orders and one with an order. Write out both result rows.',
    }),
  ],
  JavaScript: [
    pair(bank.JavaScript[0], {
      intermediate: {
        prompt: 'What does the index add to each value?',
        code: 'const nums = [3, 3, 3]\nconsole.log(nums.map((n, i) => n + i))',
        options: ['[4, 5, 6]', '[3, 4, 5]', '[3, 3, 3]', '[0, 1, 2]'],
        correct: ['B'],
        explanation:
          'The callback receives the current value and its zero-based index. Adding 0, 1 and 2 to 3 gives 3, 4 and 5.',
        drill: 'Use n * i in the callback and trace the three products.',
      },
      support: {
        prompt: 'Which values are in the new array?',
        code: 'const counts = [1, 2]\nconsole.log(counts.map(n => n + 1))',
        options: ['[2, 3]', '[1, 2]', '[2, 4]', '[3]'],
        correct: ['A'],
        explanation:
          'map calls the function once for each number. Adding 1 to 1 and 2 produces 2 and 3.',
        drill: 'Add 3 to the input array and predict the third result.',
      },
      challenge: {
        prompt: 'What does this callback produce for each item?',
        code: 'const nums = [2, 4]\nconst out = nums.map(n => { n * 2 })\nconsole.log(out)',
        options: ['[4, 8]', '[2, 4]', '[]', '[undefined, undefined]'],
        correct: ['D'],
        explanation:
          'The braces create a function body. Without a return statement each call returns undefined, and map records both results.',
        drill: 'Add return before n * 2. Then try an expression body without braces and compare.',
      },
      stretch: {
        prompt: 'Which statements are true after mapping this sparse array?',
        code: 'const nums = [1, , 3]\nconst out = nums.map(n => n * 2)',
        options: ['out.length is 2', 'out.length is 3', '1 in out is false', 'out[2] is 3'],
        correct: ['B', 'C'],
        explanation:
          'map skips the empty slot at index 1 but preserves the length and position of that hole. The last element doubles to 6.',
        drill: 'Put undefined in the empty slot. Compare 1 in out and out[1] for both inputs.',
      },
    }),
    pair(bank.JavaScript[1], {
      intermediate: {
        prompt: 'An empty title is intentional. What length does this code log?',
        code: 'const card = { title: "" }\nconst title = card?.title ?? "Draft"\nconsole.log(title.length)',
        options: ['5', 'undefined', '0', 'TypeError'],
        correct: ['C'],
        explanation:
          'The empty string is a defined value. The nullish fallback leaves it intact, so the length is 0.',
        drill: 'Change card to null and then to {}. Which title appears in each case?',
      },
      support: {
        prompt: 'A player has no saved setting yet. What number appears?',
        code: 'const volume = null\nconsole.log(volume ?? 7)',
        options: ['0', 'null', 'undefined', '7'],
        correct: ['D'],
        explanation:
          'The value on the left is null, so the nullish operator returns the fallback value 7.',
        drill: 'Set volume to 0, then undefined. Check when 7 appears.',
      },
      challenge: {
        prompt: 'Which expressions give exactly the boolean value false?',
        code: 'const enabled = false',
        options: ['enabled ?? true', 'enabled || true', 'enabled ?? false', 'enabled || "false"'],
        correct: ['A', 'C'],
        explanation:
          'Both nullish expressions keep the boolean false. With || the right side runs instead, producing true or the string "false".',
        drill: 'Log each expression with typeof. Compare the boolean false with the string "false".',
      },
      stretch: {
        prompt: 'How many times does the fallback function run?',
        code: 'let calls = 0\nconst load = () => ++calls\nconst a = 0 ?? load()\nconst b = false || load()\nconst c = null ?? load()\nconsole.log(calls)',
        options: ['3', '1', '2', '0'],
        correct: ['C'],
        explanation:
          'The first expression keeps 0 without calling load. The second calls load because false is falsy. The third calls load because null is nullish.',
        drill: 'Replace the middle || with ??. Check which assignment changes the final count.',
      },
    }),
    transfer(bank.JavaScript[2], {
      prompt: 'A copy gets a new top-level title. What is the original title?',
      code: 'const post = { title: "Rain" }\nconst draft = { ...post }\ndraft.title = "Sky"\nconsole.log(post.title)',
      options: ['Rain', 'Sky', 'undefined', 'TypeError'],
      correct: ['A'],
      explanation:
        'The spread creates a new object with its own title property. Writing that property leaves the source title unchanged.',
      drill:
        'Replace the spread with const draft = post. Predict which title the original will have after the edit.',
    }),
  ],
}
