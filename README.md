# SKILLMATE AI

**Discover Your Gaps. Master Your Skills.**

SKILLMATE AI is a free, AI-powered student skill assessment and concept-level knowledge-gap detection platform built with **React + Vite + Tailwind CSS**, **FastAPI**, **Google Gemini**, **LangGraph**, **PyMuPDF**, and **SQLite**.

It is **not** a job portal, ATS checker, or generic chatbot. Every feature is laser-focused on verifying genuine conceptual understanding and surfacing exactly what a student knows, partially grasps, and needs to improve.

---

## Key Features

- **Three Assessment Modes**
  - **Skill-Based:** Enter or pick any skill (Python, Java, C++, SQL, DSA, ML, DBMS, HTML/CSS, etc.).
  - **Career-Based:** Enter a target role (Full Stack Developer, Data Analyst, AI Engineer, Software Developer, etc.) and let the agent map its core technical skills.
  - **Resume-Based:** Upload a PDF/TXT resume (parsed via **PyMuPDF**) or paste text. Gemini extracts claimed technical skills with evidence quotes so you can verify actual mastery vs. surface familiarity.
- **Real LangGraph Adaptive Agent**
  - `blueprint_graph`: Decomposes the target into weighted, distinct core concepts.
  - `question_graph`: Uses tool calling (`calculate_concept_coverage`, `check_question_similarity`) to select untested/weak concepts, adapt difficulty dynamically (`beginner` ↔ `intermediate` ↔ `advanced`), avoid repetition, and generate practical **MCQ**, **multi-select**, and **short-answer** questions.
  - `report_graph`: Combines deterministic scoring (`scoring.py`) with Gemini rubric grading and misconception synthesis.
- **Transparent Diagnostic Reports**
  - Difficulty-weighted concept scoring (`beginner=1.0x`, `intermediate=1.25x`, `advanced=1.5x`).
  - Net partial-credit multi-select grading (`max(0, (TP − FP) / |correct|) × 100`).
  - Explicit evidence sufficiency tags (`sufficient`, `limited_evidence`, `not_tested`).
  - Interactive **Recharts** bar and radar visualizations, misconceptions with corrections, prioritized improvement plan, question-by-question explanations, and a collapsible LangGraph execution trace.
- **Distraction-Free Exam UX & History**
  - One question at a time, keyboard shortcuts (`1–4`), flag for review, question map, optional timer, submit confirmation modal, and smooth AI evaluation overlay.
  - SQLite-backed history with trend chart, concept-level improvement deltas, repeated weakness alerts, and one-click retakes.

---

## Project Structure

```text
skillgap/
├── backend/
│   ├── app/
│   │   ├── main.py                    # FastAPI app, CORS, health check
│   │   ├── config.py                  # Env configuration
│   │   ├── database.py                # SQLite schema & CRUD
│   │   ├── schemas.py                 # Pydantic v2 schemas
│   │   ├── routers/
│   │   │   ├── assessments.py         # Assessment lifecycle, history, reports
│   │   │   └── resume.py              # PyMuPDF + Gemini skill extraction
│   │   └── services/
│   │       ├── llm.py                 # Google Gemini structured-output client
│   │       ├── resume_parser.py       # PyMuPDF PDF extraction
│   │       ├── scoring.py             # Transparent deterministic scoring & trends
│   │       └── assessment_agent.py    # LangGraph workflows & AI tool calling
│   ├── tests/test_core.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── Procfile
│   └── render.yaml
├── frontend/
│   ├── src/
│   │   ├── components/                # Navbar, Logo, Background, Modal, Overlay
│   │   ├── pages/                     # Landing, Select, Input, Assessment, Results, History
│   │   ├── lib/                       # Typed API client & interfaces
│   │   ├── App.tsx
│   │   └── index.css
│   ├── package.json
│   ├── vite.config.ts
│   ├── vercel.json
│   └── .env.example
└── README.md
```

---

## Local Setup

### 1. Backend (FastAPI + LangGraph + Gemini)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` and add your free Google Gemini API key (from [Google AI Studio](https://aistudio.google.com/apikey)):

```env
GEMINI_API_KEY=your_real_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
DATABASE_PATH=./data/skillmate.db
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Start the API server:

```bash
uvicorn app.main:app --reload --port 8000
```

Verify health: `http://localhost:8000/api/health` · Interactive docs: `http://localhost:8000/docs`

### 2. Frontend (React + Vite + Tailwind CSS)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. In local dev, Vite proxies `/api` requests straight to `http://127.0.0.1:8000`.

### 3. Run Automated Tests

```bash
cd backend
.venv\Scripts\python.exe -m pytest -v
```

---

## Deployment

### Backend on Render
1. Push this repository to GitHub.
2. Create a **New Web Service** on [Render](https://render.com) pointing to the `backend/` root directory (or use `backend/render.yaml` Blueprint).
3. Build command: `pip install -r requirements.txt`
4. Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. Set environment variables:
   - `GEMINI_API_KEY` (your Gemini key)
   - `GEMINI_MODEL=gemini-3.5-flash-lite`
   - `CORS_ORIGINS=https://your-vercel-app.vercel.app`

### Frontend on Vercel
1. Import the GitHub repository into [Vercel](https://vercel.com) with Root Directory set to `frontend`.
2. Set environment variable:
   - `VITE_API_BASE_URL=https://your-render-backend.onrender.com`
3. Deploy — `frontend/vercel.json` handles SPA client-side routing automatically.

---

## Security & Integrity Notes

- **API keys stay strictly server-side** inside `backend/.env` / Render environment variables.
- **No hardcoded or fake assessment results.** If `GEMINI_API_KEY` is missing, the UI clearly reports it instead of simulating fake AI scores.
