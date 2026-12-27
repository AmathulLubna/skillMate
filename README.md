# SkillMate AI

**Know your skills. Find your gaps.**

A student may have twenty minutes to prepare for an interview and a résumé full of broad claims. “Practice Python” gives them little direction. SkillMate checks one concept at a time and links each gap to the answer that revealed it, a correction and a short exercise.

![The SkillMate home page with three assessment paths](docs/landing.png)

[Demo guide](DEMO.md) · [Design system](DESIGN.md) · [Product brief](PRODUCT.md)

## Try it

The standalone **SkillMate.html** file opens directly in a modern browser. It bundles fonts, artwork and practice questions. It uses local storage and makes no requests to Gemini. To build it yourself, run `npm ci` and `npm run portable` in `frontend`. Open `frontend/portable/index.html` from disk.

- Choose **By skill → Python → Begin assessment**. Answer the first question, move on and open **Why this question?** to see why the next prompt was selected.
- Flag a question, leave with **Save & exit** and resume it from **My progress**.
- Submit and open a concept to see the answer, reasoning and exercise. **Practice plan** groups the next steps. **Decision log** charts question difficulty during adaptive sessions. Select a numbered point to jump to the evidence. In a connected report, use **Test this concept** below a recommended exercise to set up a focused assessment. Use **Print / Save PDF** for a copy.
- **Retry questions** lets you practice missed or skipped choice questions again. Check an answer to see the explanation. Retry results stay separate from the original score and history. Written answers stay in the detailed review.
- **Sample report** demonstrates a Python attempt in which two missed answers point to a shared list. It uses illustrative answers, calculated by the practice scorer, and never enters your history.

| Path | What chooses the questions | Coverage |
| --- | --- | --- |
| Connected AI | Gemini and LangGraph create a concept plan, adapt difficulty and check generated questions | Custom skills and roles, PDF, TXT, Markdown or pasted résumé, 4–15 prompts, including written responses when selected |
| Local adaptive | Rules select a follow-up from curated questions based on the last answer | 4 or 5 prompts for Python, SQL or JavaScript. Role presets or text matches help choose one skill. Text and Markdown files only |
| Quick check | Fixed five-question set with local grading | Untimed Python, SQL or JavaScript practice |

Local practice and the standalone preview demonstrate product behavior without the model. **Use the connected version for a live AI demonstration.** Connected setup requires a working server-side Gemini key, a model your project can access and available quota. Health checks only verify configuration. A service error offers an explicit local alternative.

## Run the connected app

Use Python 3.12 and Node 22 or newer. From an extracted copy, create `backend/.env` from `backend/.env.example`. Add your own `GEMINI_API_KEY` there and select an available `GEMINI_MODEL`. Keep both in the backend environment. Restart the server after editing them. Leave `VITE_API_BASE_URL` unset for the single-server setup.

**On Windows**, double-click `Start-SkillMate.cmd` in the extracted folder. It creates a Python environment, installs requirements and uses the bundled web build if present. Open [localhost on port 8000](http://127.0.0.1:8000) when the server is ready. Stop it with Ctrl+C. The launcher never retrieves a key from another project.

**Manual setup** from the project root on macOS or Linux follows. In PowerShell use `.venv\Scripts\python.exe` inside the backend folder instead of `.venv/bin/python`.

```sh
cd frontend
npm ci
npm run build
cd ../backend
python -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

The server checks for `frontend/dist` on startup. After changing the frontend, rebuild it and restart the server. During development, run `npm run dev` in `frontend` for live reload on port 5173. Vite forwards `/api` to the local API. The [health endpoint](http://127.0.0.1:8000/api/health) and [interactive API docs](http://127.0.0.1:8000/docs) are available on port 8000.

## How the agent works

1. **Understand and plan.** SkillMate identifies the target and prerequisites. In résumé mode, the server extracts text and asks Gemini for technical skills supported by excerpts. Students choose what to test.
2. **Decide.** A LangGraph workflow uses answer history, concept coverage, question similarity and difficulty streaks to choose the next concept and level. It may reinforce a prerequisite, probe a weakness, increase difficulty or cover a new concept.
3. **Generate and check.** Gemini returns structured data. Question checks reject invalid option keys and evaluate repetition and quality. Answers autosave. The browser never receives the connected answer key before submission.
4. **Explain.** Choice grading is deterministic. Written answers use a model rubric. With all grades present, the report can fall back to transparent metrics if AI synthesis is unavailable. A written answer that still needs grading remains retryable.
5. **Compare.** Reports distinguish untested concepts, one-question signals and stronger evidence. Repeated attempts surface changes and recurring difficulties. This tool supports learning. A score is not a credential.

The score averages graded answers with weights of 1, 1.25 and 1.5 by difficulty. On multi-select questions each incorrect choice cancels a correct choice and credit cannot fall below zero. Skipped items reduce coverage. The report shows the number answered alongside the score. A session with no answers shows no score.

## Deployment

The root `Dockerfile` builds React and serves it with FastAPI on one origin. The root `render.yaml` describes this single service. Keep the repository layout intact, provide `GEMINI_API_KEY` as a secret on the host and check the deployed URL and a real four-question run. For Docker locally, after configuring the backend environment, run these commands.

```sh
docker build -t skillmate .
docker run --rm --env-file backend/.env -p 127.0.0.1:8000:8000 skillmate
```

For separate hosting, use `backend/` for FastAPI and `frontend/` for Vite. Set `VITE_API_BASE_URL` to the HTTPS backend origin before building. Set backend `CORS_ORIGINS` to the exact frontend origin. The frontend includes a Vercel route rewrite. Set secrets on the server only.

SQLite is intended for a single server. Provide writable persistent storage and set `DATABASE_PATH` for history to survive replacement of a container. On an ephemeral host, connected history can disappear. Set provider quotas and service rate limits before a public AI demo. The project does not include user accounts, per-user billing controls or cross-device sync.

## Data and controls

- The connected API uses an opaque browser token in `X-SkillMate-Session` on assessment requests. Only its digest is stored with attempts. Keep this token private. Clearing site data loses access. Earlier unscoped records remain on disk if an existing database is reused and are hidden from new browser sessions. Back up an existing database before migration.
- A shared browser profile still shares progress. Use a separate profile on a shared device. Local practice stays in browser storage. Opening a portable file from a different path or browser can give it separate storage.
- Connected résumé text is sent to Gemini for extraction. Remove sensitive details and use synthetic examples for public demos. Selected skills and a filename can be associated with the session. Never commit a real résumé, database, `.env` file or API key.
- Use number keys to select options, or turn shortcuts off in the question map. Escape closes dialogs. The map allows review before submission. A timer continues while away. Expired sessions submit when the assessment is open or resumed. Reduced motion disables the trail and scroll effects.

## Tests

```sh
cd frontend
npm test
npm run build
npm run portable
cd ../backend
.venv/bin/python -m pytest -q
```

The browser engine tests cover grading, recovery, history and 1,956 adaptive branches. Backend tests isolate SQLite and replace external model responses. Building the frontend before running pytest enables the combined web-route test. No model key is required for these tests.

## Design references

The assessment adopts the [GOV.UK question-page pattern](https://design-system.service.gov.uk/patterns/question-pages/). Its answer review draws on the [Microsoft Learn practice assessment approach](https://learn.microsoft.com/en-us/credentials/certifications/practice-assessments-for-microsoft-certifications) and [Pluralsight’s domain review](https://help.pluralsight.com/hc/en-us/articles/24394168699796-Skill-IQ-Prep). The animated summit uses separate planes, following [web.dev’s guidance on parallax](https://web.dev/articles/speed-parallax) and [W3C guidance on motion preferences](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html).

The retry flow applies [IES guidance on retrieval practice and corrective feedback](https://ies.ed.gov/ncee/WWC/PracticeGuide/1/Published). The decision log connects difficulty changes to the actual evidence, following [Google PAIR guidance on explainability](https://pair.withgoogle.com/guidebook-v2/chapter/explainability-trust/).

The alpine illustrations were generated for this redesign. The interface uses DM Sans, Source Serif 4 and Lucide icons. See [frontend notices](frontend/NOTICES.txt) for bundled licenses.


