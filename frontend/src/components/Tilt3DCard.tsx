import React, { useRef, useState } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'

interface Tilt3DCardProps {
  children: React.ReactNode
  className?: string
  maxTilt?: number
  glowColor?: string
  lift?: number
}

/**
 * GPU-accelerated 3D perspective card with cursor-tracked tilt and specular glare.
 */
export const Tilt3DCard: React.FC<Tilt3DCardProps> = ({
  children,
  className = '',
  maxTilt = 8,
  glowColor = 'rgba(99, 102, 241, 0.22)',
  lift = 0,
}) => {
  const ref = useRef<HTMLDivElement | null>(null)
  const [hovered, setHovered] = useState(false)
  const [spot, setSpot] = useState({ x: 50, y: 50 })

  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)

  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-maxTilt, maxTilt]), {
    stiffness: 240,
    damping: 24,
    mass: 0.5,
  })
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [maxTilt, -maxTilt]), {
    stiffness: 240,
    damping: 24,
    mass: 0.5,
  })

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    mouseX.set(px - 0.5)
    mouseY.set(py - 0.5)
    setSpot({ x: px * 100, y: py * 100 })
  }

  const handleMouseLeave = () => {
    setHovered(false)
    mouseX.set(0)
    mouseY.set(0)
  }

  return (
    <div className={`perspective-1200 ${className.includes('h-full') ? 'h-full' : ''}`}>
      <motion.div
        ref={ref}
        onMouseEnter={() => setHovered(true)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
        }}
        animate={{ y: hovered && lift ? -lift : 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className={`relative will-change-transform ${className}`}
      >
        {/* Dynamic specular cursor spotlight overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
          style={{
            opacity: hovered ? 1 : 0,
            background: `radial-gradient(360px circle at ${spot.x}% ${spot.y}%, ${glowColor}, transparent 68%)`,
          }}
        />
        {children}
      </motion.div>
    </div>
  )
}
