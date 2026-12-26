import React, { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Background } from './components/Background'
import { Navbar } from './components/Navbar'
import { Footer } from './components/Footer'
import { LandingPage } from './pages/LandingPage'
import { SelectModePage } from './pages/SelectModePage'
import { InputPage } from './pages/InputPage'
import { AssessmentPage } from './pages/AssessmentPage'
import { ResultsPage } from './pages/ResultsPage'
import { HistoryPage } from './pages/HistoryPage'
import { api } from './lib/api'
import type { HealthResponse } from './lib/types'

const AppShell: React.FC = () => {
  const { pathname } = useLocation()
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const isExam = pathname.startsWith('/assessment/')

  useEffect(() => {
    api
      .health()
      .then(setHealth)
      .catch(() => setHealth(null))
  }, [pathname])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])

  return (
    <div className="relative flex min-h-screen flex-col">
      <Background />
      <Navbar health={health} />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage health={health} />} />
          <Route path="/select" element={<SelectModePage health={health} />} />
          <Route path="/configure/:mode" element={<InputPage health={health} />} />
          <Route path="/assessment/:id" element={<AssessmentPage />} />
          <Route path="/results/:id" element={<ResultsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      {!isExam && <Footer />}
    </div>
  )
}

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  )
}

export default App
