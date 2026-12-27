import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ChartColumn,
  Route,
  Flag,
  Compass,
  Zap,
  ShieldCheck,
} from 'lucide-react'
import { modes, modeKeys, Back } from '../components/Common'
import { Trail } from '../components/Trail'
import { FieldNote } from '../components/AgentPreview'
import '../components/agent-preview.css'

const modeMeta = {
  skill: '01 · Single topic',
  career: '02 · Target role',
  resume: '03 · PDF or text',
}

function Paths() {
  return (
    <div className="paths">
      {modeKeys.map((k) => {
        const m = modes[k]
        return (
          <Link key={k} to={'/configure/' + k} className={'path ' + k}>
            <div>
              <span className="path-kicker">{modeMeta[k]}</span>
              <h3>{m.name}</h3>
              <p>{m.summary}</p>
            </div>
            <span className="path-action">
              Get started <ArrowRight />
            </span>
            <img src={m.art} alt="" />
          </Link>
        )
      })}
    </div>
  )
}

function QuickStart() {
  return (
    <section className="quick">
      <div>
        <h2>Just want to practice?</h2>
        <p>Five fixed questions, untimed. Choose a topic and get instant feedback.</p>
      </div>
      <div className="topics">
        {['Python', 'SQL', 'JavaScript'].map((t) => (
          <Link key={t} className="btn secondary" to={'/configure/skill?quick=1&target=' + t}>
            {t}
            <ChevronRight />
          </Link>
        ))}
      </div>
    </section>
  )
}

export function LandingPage() {
  return (
    <>
      <section className="hero">
        <Trail />
        <div className="wrap hero-inner">
          <h1>
            Know your skills.
            <br />
            <em>Find your gaps.</em>
          </h1>
          <p>
            Take an adaptive AI assessment to discover what you know, where you’re stuck, and what to
            learn next.
          </p>
          <div className="actions">
            <Link className="btn primary" to="/select">
              Start assessment <ArrowRight />
            </Link>
            <Link className="btn secondary" to="/results/practice-sample">
              <ChartColumn />
              Sample report
            </Link>
          </div>
        </div>
      </section>
      <div className="lower-wash">
        <div className="contour-bridge" aria-hidden="true" />
        <div className="wrap home">
          <div className="between heading-row">
            <h2>Choose your path</h2>
            <Link className="plain" to="/how">
              How it works <ArrowUpRight />
            </Link>
          </div>
          <Paths />
          <FieldNote />
          <QuickStart />
        </div>
      </div>
    </>
  )
}

export function SelectModePage() {
  return (
    <div className="wrap section">
      <Back to="/">Home</Back>
      <h1>What would you like to test?</h1>
      <p className="lede">Start with a skill, a job you want, or the experience on your résumé.</p>
      <Paths />
      <QuickStart />
      <Link className="plain" to="/results/practice-sample">
        Explore a sample report <ArrowUpRight />
      </Link>
    </div>
  )
}

export function HowPage() {
  return (
    <div className="wrap section reading">
      <Back to="/">Home</Back>
      <h1>How SkillMate works</h1>
      <p className="lede">
        A score is only useful if you know what to do with it. Follow one concept from the first
        question to your next exercise.
      </p>
      <ol className="guide">
        <li>
          <Compass />
          <div>
            <h2>Pick a starting point</h2>
            <p>
              Choose a skill or a target role, or select skills from your résumé. Set your starting
              level, question count and optional timer.
            </p>
          </div>
        </li>
        <li>
          <Route />
          <div>
            <h2>Follow the evidence</h2>
            <p>
              The AI agent maps your topic into concepts. It checks your answers, looks for gaps in
              coverage and decides whether to explore a related idea or revisit a prerequisite. It also
              checks new questions for repetition.
            </p>
            <p>
              For example, if you struggle to predict how a Python list changes, a follow-up can check
              whether you understand how two names refer to the same list.
            </p>
          </div>
        </li>
        <li>
          <Flag />
          <div>
            <h2>Review before you submit</h2>
            <p>
              Flag anything you’re unsure of. Revisit a question using its number. Skipped questions
              reduce coverage and stay out of the score. The optional timer submits your saved answers
              when time runs out.
            </p>
          </div>
        </li>
        <li>
          <ChartColumn />
          <div>
            <h2>See what to practice</h2>
            <p>
              Open a concept in your report to see your answer, the reasoning and a practice task.
              Harder questions carry more weight. A single answer is an early signal. Try similar
              problems before drawing conclusions.
            </p>
            <Link className="plain" to="/results/practice-sample">
              Explore a sample report <ArrowUpRight />
            </Link>
          </div>
        </li>
      </ol>
      <div className="note">
        <Zap />
        <div>
          <h3>Three ways to practice</h3>
          <p>
            Connected assessments use Gemini and LangGraph to create questions. Local adaptive checks
            use rules to select follow-ups from a question bank. Quick checks use the same five prompts
            on every attempt.
          </p>
        </div>
      </div>
      <div className="note">
        <ShieldCheck />
        <div>
          <h3>Your data</h3>
          <p>
            Local answers stay in this browser. Connected assessments save your attempts on the server
            and send relevant content to Gemini. Remove contact details before sharing résumé text. You
            can delete attempts from My progress. Clearing site data removes local attempts and access
            to connected history.
          </p>
        </div>
      </div>
      <Link className="btn primary" to="/select">
        Start assessment <ArrowRight />
      </Link>
    </div>
  )
}
