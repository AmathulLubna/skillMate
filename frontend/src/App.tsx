import { useEffect, useRef, useState } from 'react'
import {
  BrowserRouter,
  HashRouter,
  Navigate,
  NavLink,
  Link,
  Routes,
  Route,
  useLocation,
} from 'react-router-dom'
import { ChartNoAxesCombined, Menu, X, ArrowUpRight } from 'lucide-react'
import { Logo } from './components/Common'
import { LandingPage, SelectModePage, HowPage } from './pages/LandingPage'
import { InputPage } from './pages/InputPage'
import { AssessmentPage } from './pages/AssessmentPage'
import { ResultsPage } from './pages/ResultsPage'
import { HistoryPage } from './pages/HistoryPage'
import { api, standalone } from './lib/api'
import type { HealthResponse } from './lib/types'

function Header() {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLElement>(null)
  useEffect(() => {
    if (open) menu.current?.querySelector('a')?.focus()
  }, [open])
  const { pathname } = useLocation()
  useEffect(() => {
    setOpen(false)
  }, [pathname])
  return (
    <header
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          setOpen(false)
          toggle.current?.focus()
        }
      }}
    >
      <div className="wrap head">
        <Logo />
        <nav
          ref={menu}
          id="menu"
          aria-label="Main navigation"
          className={open ? 'expanded' : ''}
          onClick={() => setOpen(false)}
        >
          <NavLink end to="/">
            Home
          </NavLink>
          <NavLink
            to="/select"
            className={({ isActive }) =>
              isActive || pathname.startsWith('/configure') ? 'active' : ''
            }
          >
            Assessments
          </NavLink>
          <NavLink to="/how">How it works</NavLink>
        </nav>
        <NavLink to="/history" className="btn progress-link">
          <ChartNoAxesCombined />
          My progress
        </NavLink>
        <button
          ref={toggle}
          className="square menu"
          aria-label="Navigation menu"
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  )
}
function Shell() {
  const { pathname } = useLocation()
  const [health, setHealth] = useState<HealthResponse | null | undefined>(standalone ? null : undefined)
  const exam = pathname.startsWith('/assessment/')
  useEffect(() => {
    if (standalone || exam) return
    let alive = true
    api
      .health()
      .then((h) => {
        if (alive) setHealth(h)
      })
      .catch(() => {
        if (alive) setHealth(null)
      })
    return () => {
      alive = false
    }
  }, [pathname, exam])
  useEffect(() => {
    document.title =
      (pathname === '/'
        ? 'Know your skills'
        : pathname.startsWith('/results')
          ? 'Skill report'
          : pathname === '/history'
            ? 'My progress'
            : pathname === '/how'
              ? 'How it works'
              : 'Assessment') + ' · SkillMate AI'
    window.scrollTo(0, 0)
    document.getElementById('main')?.focus({ preventScroll: true })
  }, [pathname])
  return (
    <div className="shell">
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to content
      </a>
      {!exam && <Header />}
      <main tabIndex={-1} id="main" key={pathname}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/select" element={<SelectModePage />} />
          <Route path="/how" element={<HowPage />} />
          <Route path="/configure/:mode" element={<InputPage health={health} />} />
          <Route path="/assessment/:id" element={<AssessmentPage />} />
          <Route path="/results/:id" element={<ResultsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!exam && (
        <footer>
          <div className="wrap">
            <Logo />
            <Link to="/how">How it works</Link>
            <Link to="/results/practice-sample">
              Sample report <ArrowUpRight />
            </Link>
          </div>
        </footer>
      )}
    </div>
  )
}
const Router = standalone ? HashRouter : BrowserRouter
export default function App() {
  return (
    <Router>
      <Shell />
    </Router>
  )
}
