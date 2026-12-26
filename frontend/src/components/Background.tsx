import React from 'react'

export const Background: React.FC = () => {
  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#06080F]"
      aria-hidden="true"
    >
      {/* Top atmospheric indigo spotlight */}
      <div
        className="absolute -top-[280px] left-1/2 h-[660px] w-[1180px] -translate-x-1/2 rounded-full opacity-35 blur-[135px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(99,102,241,0.58) 0%, rgba(34,211,238,0.2) 45%, transparent 72%)',
        }}
      />

      {/* Secondary cyan corner ambient glow */}
      <div
        className="animate-float-slow absolute top-[18%] -right-[220px] h-[520px] w-[520px] rounded-full opacity-22 blur-[140px]"
        style={{
          background: 'radial-gradient(circle, rgba(34,211,238,0.6) 0%, transparent 70%)',
        }}
      />

      {/* Subtle emerald bottom ambient */}
      <div
        className="animate-float-delayed absolute -bottom-[240px] -left-[160px] h-[540px] w-[660px] rounded-full opacity-18 blur-[145px]"
        style={{
          background: 'radial-gradient(circle, rgba(16,185,129,0.52) 0%, transparent 70%)',
        }}
      />

      {/* Precision grid with soft radial fade mask */}
      <div
        className="bg-precision-grid absolute inset-0"
        style={{
          maskImage:
            'radial-gradient(ellipse 80% 62% at 50% 18%, black 35%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 62% at 50% 18%, black 35%, transparent 100%)',
        }}
      />

      {/* 3D receding perspective horizon grid at bottom */}
      <div
        className="absolute bottom-0 left-1/2 h-[42vh] w-[160vw] -translate-x-1/2 overflow-hidden opacity-45"
        style={{
          maskImage: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.2) 55%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.2) 55%, transparent 100%)',
        }}
      >
        <div className="bg-horizon-grid h-full w-full" />
      </div>

      {/* Subtle ambient drifting starlight particles */}
      <div className="absolute inset-0">
        {[
          { left: '12%', top: '24%', size: 2.5, delay: '0s', col: 'bg-cyan-300/45' },
          { left: '26%', top: '62%', size: 2, delay: '1.8s', col: 'bg-indigo-300/40' },
          { left: '44%', top: '16%', size: 2, delay: '0.9s', col: 'bg-white/35' },
          { left: '68%', top: '28%', size: 2.5, delay: '2.5s', col: 'bg-cyan-200/40' },
          { left: '84%', top: '54%', size: 2, delay: '1.2s', col: 'bg-emerald-300/40' },
          { left: '78%', top: '14%', size: 3, delay: '3.1s', col: 'bg-indigo-300/45' },
          { left: '18%', top: '78%', size: 2, delay: '0.4s', col: 'bg-cyan-300/35' },
          { left: '56%', top: '74%', size: 2.5, delay: '2.1s', col: 'bg-indigo-200/35' },
        ].map((p, idx) => (
          <span
            key={idx}
            className={`animate-subtle-pulse absolute rounded-full ${p.col}`}
            style={{
              left: p.left,
              top: p.top,
              width: p.size,
              height: p.size,
              animationDelay: p.delay,
              boxShadow: '0 0 12px currentColor',
            }}
          />
        ))}
      </div>
    </div>
  )
}
