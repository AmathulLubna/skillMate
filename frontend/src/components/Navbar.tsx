import React, { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, History, Menu, Sparkles, X } from 'lucide-react'
import { Logo } from './Logo'
import type { HealthResponse } from '../lib/types'

interface NavbarProps {
  health: HealthResponse | null
}

export const Navbar: React.FC<NavbarProps> = ({ health }) => {
  const { pathname } = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const isExam = pathname.startsWith('/assessment/')

  // Minimal distraction-free bar during live assessment
  if (isExam) return null

  const navLinks = [
    { to: '/', label: 'Overview' },
    { to: '/select', label: 'Assessments' },
    { to: '/history', label: 'History', icon: History },
  ]

  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.06] bg-[#06080F]/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="focus:outline-none" onClick={() => setMobileOpen(false)}>
          <Logo />
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.025] p-1 md:flex">
          {navLinks.map((item) => {
            const active =
              item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)
            const Icon = item.icon
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-medium transition-all ${
                  active
                    ? 'bg-white/[0.09] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {Icon && <Icon className="h-3.5 w-3.5" />}
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3">
          {health && (
            <div
              title={health.message}
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-mono font-medium sm:inline-flex ${
                health.ai_configured
                  ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/25 bg-amber-500/10 text-amber-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  health.ai_configured ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                }`}
              />
              {health.ai_configured ? 'Gemini Live' : 'API Key Needed'}
            </div>
          )}

          <Link
            to="/select"
            className="btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold text-white"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Start Assessment</span>
            <span className="sm:hidden">Start</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="border-t border-white/[0.06] bg-[#06080F]/95 px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => {
              const active =
                item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                    active
                      ? 'bg-white/[0.09] text-white'
                      : 'text-slate-400 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  {Icon && <Icon className="h-4 w-4" />}
                  {item.label}
                </Link>
              )
            })}
          </div>
        </nav>
      )}
    </header>
  )
}
