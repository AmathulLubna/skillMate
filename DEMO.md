# SkillMate AI · 2:35 demo

**Follow one Python mistake from the first question to the next exercise.** Keep the same attempt on screen throughout. The last 25 seconds of the three-minute limit are a buffer.

## Before recording

1. Follow the [setup guide](README.md) to connect a working server-side `GEMINI_API_KEY`. Open the deployed site over HTTPS in a fresh browser profile. Choose **By skill** and confirm **AI assessment** appears.
2. Complete a full rehearsal. We did not run a live Gemini assessment during this redesign. The health check confirms configuration only. Verify that questions, explanations and the final report actually load.
3. Record one real run, then add narration. Trim waiting time and briefly label the cut “Waiting time shortened.” Replace the bracketed phrases below with the actual details in your recording. Keep the question, response, follow-up and explanation legible.

## Shot list and narration

| Time | Show | Say |
|---|---|---|
| 0:00–0:14 | Open the public app. Pause on the three paths. | “I’ve put Python on my résumé. My interview is tomorrow and I have twenty minutes to study. Which part of Python should I spend that time on?” |
| 0:14–0:32 | Select **By skill → AI → Python**. Choose **Beginner**, **4** questions, timer **Off**. Click **Begin assessment**. | “I can start with a job, a résumé or a single skill. I’ll pick Python. Gemini maps it into concepts, and the agent uses that plan to choose my first question.” |
| 0:32–0:55 | Point at the first prompt. Pick a plausible wrong answer with a number key. Select **Flag for review**, then **Next question**. | “The first question is about [concept]. I’ll choose [wrong answer] because I’m assuming [mistaken rule]. I can flag the question and keep going. Watch what happens after that decision.” |
| 0:55–1:17 | Expand **Why this question?** on the follow-up. Hold the reason on screen. | “The agent weighs my last answer against the concepts it still needs to check. Here it chose [actual action and concept]. I can see why. LangGraph coordinates the decision, Gemini writes the question, and a separate check looks for repetition.” |
| 1:17–1:34 | Finish the remaining questions. Open **Review & submit**, point to the flag, then **Submit**. | “I can see what I’ve answered and jump straight back to anything I flagged. I’ll leave that first answer in place so we can trace it through the report.” |
| 1:34–2:00 | Pause on score and completion. Open the first missed concept in **Concepts**, then its evidence in **Answers**. | “Here’s what I got wrong. I thought [assumption], but [actual explanation]. That’s the exact answer behind the result. Harder questions carry more weight, and I can see how much evidence there is for each concept. One answer is an early clue.” |
| 2:00–2:20 | Choose a numbered point in **Decision log**, open **View answer**, then show one **Practice plan** exercise. | “I can trace how the agent chose its questions. Now I have something specific to try. I’ll [actual exercise] and predict the result before I run it. That’s how I’ll check whether I understood the correction.” |
| 2:20–2:35 | Open **My progress**. Reopen the same attempt and end on its recommended practice. | “Tomorrow I can come back to this attempt and test myself again. I started with twenty minutes and an entire language to review. Now I know exactly where to start.” |

If the next question broadens coverage, say so. Only describe a prerequisite check or a harder question when the displayed reason supports it.

**Optional interaction.** If you have a missed choice question, tap **Retry** in the report. Check your new answer and show how the explanation appears immediately. The original score stays intact. This runs in the browser and needs no extra Gemini call.

**Offline backup.** Use **Local adaptive** for a rule-based walkthrough, or **Quick check** for five fixed prompts. Label either one as local practice. If connectivity fails, play the recorded connected run to demonstrate the AI agent. The sample report and local modes alone cannot demonstrate Gemini.

## What the jury should see

The [Cosmicraft Labs brief](https://api.unstop.com/hackathons/ai-agent-hackathon-2026-cosmicraft-labs-1852831) asks teams to solve an overlooked problem using an agent that makes decisions and completes multiple steps. The open innovation track allows education projects. The event runs online on 26–27 December, with teams of one to four and a 30-hour development period starting at 2 PM IST on 26 December. The listed prize pools are worth ₹25,000 for the winner, ₹15,000 for the runner-up and ₹10,000 for Best UI/UX Designer.

| Criterion | Evidence to show |
| --- | --- |
| Idea, development and feasibility · 40% | A broad résumé claim becomes a testable concept. Show the agent choosing a follow-up and linking a real mistake to an exercise. |
| UI/UX · 25% | One task at a time, flagged review, accessible controls and a report that shows where each conclusion came from. |
| Deployment and implementation · 15% | Open a working HTTPS link in a fresh browser, submit a real assessment and reopen the result. |
| Explanation and presentation · 10% | Return to the student's opening question and point to the specific next exercise. |
| Opening quiz · 10% | These points come from the event quiz. |

## Submission checklist

**Deadline · 27 December 2026, 8:00 PM IST.** Confirm any organizer updates on the [official listing](https://api.unstop.com/hackathons/ai-agent-hackathon-2026-cosmicraft-labs-1852831) and Discord.

- [ ] Confirm every teammate joined the event Discord. [Cosmicraft Labs](https://www.cosmicraftlabs.com/) links to its community.
- [ ] Publish the source and a README explaining the problem, solution and implementation in a public GitHub repository. Exclude secrets, databases, personal files and private history.
- [ ] Supply the working public app URL. Test the AI path from a signed-out window. Share the homepage, since individual reports are tied to a browser session.
- [ ] Supply a publicly viewable video of **at most three minutes** showing actual AI agent behavior. Check audio, captions and viewing permissions.
- [ ] Test all three links while signed out, then submit through the [Unstop event page](https://unstop.com/hackathons/ai-agent-hackathon-2026-cosmicraft-labs-1852831) before the deadline.


