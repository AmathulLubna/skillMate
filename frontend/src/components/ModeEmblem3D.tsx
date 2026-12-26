import React from 'react'

interface ModeEmblem3DProps {
  mode: 'skill' | 'career' | 'resume'
}

/**
 * Pure CSS 3D floating sculptural emblems unique to each assessment mode.
 */
export const ModeEmblem3D: React.FC<ModeEmblem3DProps> = ({ mode }) => {
  if (mode === 'skill') {
    // Rotating 3D wireframe glass cube
    return (
      <div className="perspective-1200 flex h-14 w-14 items-center justify-center" aria-hidden="true">
        <div className="preserve-3d animate-cube-spin relative h-8 w-8">
          {[
            'translateZ(16px)',
            'rotateY(180deg) translateZ(16px)',
            'rotateY(90deg) translateZ(16px)',
            'rotateY(-90deg) translateZ(16px)',
            'rotateX(90deg) translateZ(16px)',
            'rotateX(-90deg) translateZ(16px)',
          ].map((tf, i) => (
            <div
              key={i}
              style={{ transform: tf }}
              className="absolute inset-0 rounded-[4px] border border-indigo-400/70 bg-indigo-500/12 shadow-[inset_0_0_10px_rgba(99,102,241,0.35)]"
            />
          ))}
        </div>
      </div>
    )
  }

  if (mode === 'career') {
    // Dual gyroscopic orbital rings around a luminous cyan sphere
    return (
      <div className="perspective-1200 relative flex h-14 w-14 items-center justify-center" aria-hidden="true">
        <div className="h-4 w-4 rounded-full bg-gradient-to-br from-cyan-200 via-cyan-400 to-indigo-600 shadow-[0_0_20px_rgba(34,211,238,0.8)]" />
        <div className="animate-orbit-spin absolute h-12 w-12 rounded-full border border-cyan-300/75" />
        <div className="animate-orbit-spin-reverse absolute h-10 w-10 rounded-full border border-indigo-300/65" />
      </div>
    )
  }

  // Layered floating 3D holographic resume cards
  return (
    <div className="perspective-1200 relative flex h-14 w-14 items-center justify-center" aria-hidden="true">
      <div className="preserve-3d relative h-10 w-8" style={{ transform: 'rotateX(16deg) rotateY(-24deg)' }}>
        <div
          className="absolute inset-0 rounded-md border border-emerald-500/35 bg-emerald-500/10"
          style={{ transform: 'translateZ(-10px) translateX(-5px) translateY(3px)' }}
        />
        <div
          className="absolute inset-0 rounded-md border border-emerald-400/50 bg-emerald-500/15"
          style={{ transform: 'translateZ(0px)' }}
        />
        <div
          className="animate-float-slow absolute inset-0 flex flex-col justify-center gap-1 rounded-md border border-emerald-300/80 bg-[#071a16]/90 p-1.5 shadow-[0_0_16px_rgba(16,185,129,0.35)]"
          style={{ transform: 'translateZ(12px) translateX(4px) translateY(-2px)' }}
        >
          <span className="h-1 w-4 rounded-full bg-emerald-300" />
          <span className="h-0.5 w-full rounded-full bg-emerald-400/60" />
          <span className="h-0.5 w-3/4 rounded-full bg-cyan-300/60" />
        </div>
      </div>
    </div>
  )
}
