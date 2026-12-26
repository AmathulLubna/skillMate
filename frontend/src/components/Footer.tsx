import React from 'react'
import { Link } from 'react-router-dom'
import { Logo } from './Logo'

export const Footer: React.FC = () => {
  return (
    <footer className="mt-24 border-t border-white/[0.06] bg-[#06080F]/60">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2">
          <Logo />
          <p className="text-xs text-slate-500">
            Discover Your Gaps. Master Your Skills. Free AI-powered concept diagnostics for students.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
          <Link to="/select" className="hover:text-white transition-colors">
            Assessments
          </Link>
          <Link to="/history" className="hover:text-white transition-colors">
            History
          </Link>
          <span className="font-mono text-[11px] text-slate-500">
            Powered by Gemini + LangGraph
          </span>
        </div>
      </div>
    </footer>
  )
}
