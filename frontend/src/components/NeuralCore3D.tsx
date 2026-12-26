import React, { useEffect, useRef } from 'react'

interface NeuralCore3DProps {
  size?: number
  accent?: 'brand' | 'emerald' | 'amber' | 'rose' | 'cyan'
  speed?: number
  className?: string
  showRings?: boolean
}

const PALETTES = {
  brand: {
    primary: [129, 140, 248],
    secondary: [34, 211, 238],
    core: 'rgba(99, 102, 241, 0.32)',
  },
  emerald: {
    primary: [52, 211, 153],
    secondary: [34, 211, 238],
    core: 'rgba(16, 185, 129, 0.32)',
  },
  amber: {
    primary: [251, 191, 36],
    secondary: [249, 115, 22],
    core: 'rgba(245, 158, 11, 0.3)',
  },
  rose: {
    primary: [251, 113, 133],
    secondary: [168, 85, 247],
    core: 'rgba(244, 63, 94, 0.3)',
  },
  cyan: {
    primary: [34, 211, 238],
    secondary: [129, 140, 248],
    core: 'rgba(34, 211, 238, 0.32)',
  },
} as const

type Vec3 = [number, number, number]

// Precomputed golden-ratio icosahedron vertices
const PHI = (1 + Math.sqrt(5)) / 2
const RAW_VERTS: Vec3[] = [
  [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
  [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
  [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1],
]
const VERTS: Vec3[] = RAW_VERTS.map(([x, y, z]) => {
  const len = Math.hypot(x, y, z)
  return [x / len, y / len, z / len]
})

// Edges connecting closest icosahedron neighbors
const EDGES: Array<[number, number]> = []
for (let i = 0; i < VERTS.length; i++) {
  for (let j = i + 1; j < VERTS.length; j++) {
    const d = Math.hypot(
      VERTS[i][0] - VERTS[j][0],
      VERTS[i][1] - VERTS[j][1],
      VERTS[i][2] - VERTS[j][2],
    )
    if (d < 1.15) {
      EDGES.push([i, j])
    }
  }
}

// Orbiting satellite skill-node points
const ORBIT_NODES: Array<{ angle: number; tilt: number; radius: number; speed: number }> = [
  { angle: 0.4, tilt: 0.65, radius: 1.38, speed: 0.7 },
  { angle: 2.3, tilt: -0.5, radius: 1.48, speed: -0.52 },
  { angle: 4.1, tilt: 1.05, radius: 1.32, speed: 0.85 },
  { angle: 1.2, tilt: -0.95, radius: 1.56, speed: 0.44 },
  { angle: 3.4, tilt: 0.25, radius: 1.42, speed: -0.68 },
  { angle: 5.5, tilt: -0.25, radius: 1.52, speed: 0.58 },
]

/**
 * Real-time DPR-aware 3D rotating geodesic neural core rendered on Canvas 2D
 * with mouse-parallax tilt, depth-sorted edges, and orbiting concept nodes.
 */
export const NeuralCore3D: React.FC<NeuralCore3DProps> = ({
  size = 240,
  accent = 'brand',
  speed = 1,
  className = '',
  showRings = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const pointerRef = useRef({ tx: 0, ty: 0, cx: 0, cy: 0 })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = size * dpr
    canvas.height = size * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const palette = PALETTES[accent]
    const cx = size / 2
    const cy = size / 2
    const baseRadius = size * 0.285
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    let rafId = 0
    let t = 0

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect()
      const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2
      const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2
      pointerRef.current.tx = Math.max(-1.2, Math.min(1.2, nx)) * 0.45
      pointerRef.current.ty = Math.max(-1.2, Math.min(1.2, ny)) * 0.45
    }
    window.addEventListener('mousemove', onMove, { passive: true })

    const project = (v: Vec3, rx: number, ry: number): [number, number, number] => {
      // Rotate Y
      const cosY = Math.cos(ry)
      const sinY = Math.sin(ry)
      const x1 = v[0] * cosY - v[2] * sinY
      const z1 = v[0] * sinY + v[2] * cosY
      // Rotate X
      const cosX = Math.cos(rx)
      const sinX = Math.sin(rx)
      const y2 = v[1] * cosX - z1 * sinX
      const z2 = v[1] * sinX + z1 * cosX

      const fov = 3.2
      const scale = fov / (fov + z2)
      return [cx + x1 * baseRadius * scale, cy + y2 * baseRadius * scale, z2]
    }

    const render = () => {
      if (!reduced) {
        t += 0.0085 * speed
      }
      pointerRef.current.cx += (pointerRef.current.tx - pointerRef.current.cx) * 0.05
      pointerRef.current.cy += (pointerRef.current.ty - pointerRef.current.cy) * 0.05

      const ry = t + pointerRef.current.cx
      const rx = t * 0.58 + 0.35 + pointerRef.current.cy

      ctx.clearRect(0, 0, size, size)

      // Ambient radial core glow
      const glow = ctx.createRadialGradient(cx, cy, baseRadius * 0.1, cx, cy, baseRadius * 1.65)
      glow.addColorStop(0, palette.core)
      glow.addColorStop(0.55, `rgba(${palette.secondary[0]},${palette.secondary[1]},${palette.secondary[2]},0.08)`)
      glow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(cx, cy, baseRadius * 1.65, 0, Math.PI * 2)
      ctx.fill()

      // Orbital tilted rings
      if (showRings) {
        const ringConfigs = [
          { r: baseRadius * 1.38, tilt: 0.65, spin: t * 0.5, col: palette.primary, alpha: 0.25 },
          { r: baseRadius * 1.54, tilt: -0.9, spin: -t * 0.35, col: palette.secondary, alpha: 0.18 },
        ]
        for (const rc of ringConfigs) {
          ctx.save()
          ctx.translate(cx, cy)
          ctx.rotate(rc.spin * 0.35 + rc.tilt)
          ctx.strokeStyle = `rgba(${rc.col[0]},${rc.col[1]},${rc.col[2]},${rc.alpha})`
          ctx.lineWidth = 1.1
          ctx.beginPath()
          ctx.ellipse(0, 0, rc.r, rc.r * 0.34, 0, 0, Math.PI * 2)
          ctx.stroke()
          ctx.restore()
        }
      }

      // Project icosahedron vertices
      const projected = VERTS.map((v) => project(v, rx, ry))

      // Inner pulsing mini-core
      const innerPulse = 0.85 + Math.sin(t * 2.4) * 0.15
      const innerProj = VERTS.map((v) =>
        project([v[0] * 0.42 * innerPulse, v[1] * 0.42 * innerPulse, v[2] * 0.42 * innerPulse], -rx * 0.9, -ry * 1.1),
      )

      // Draw inner wireframe edges
      ctx.lineWidth = 0.8
      for (const [i, j] of EDGES) {
        const a = innerProj[i]
        const b = innerProj[j]
        ctx.strokeStyle = `rgba(${palette.secondary[0]},${palette.secondary[1]},${palette.secondary[2]},0.22)`
        ctx.beginPath()
        ctx.moveTo(a[0], a[1])
        ctx.lineTo(b[0], b[1])
        ctx.stroke()
      }

      // Sort outer edges back-to-front
      const sortedEdges = EDGES.map(([i, j]) => ({
        i,
        j,
        depth: (projected[i][2] + projected[j][2]) / 2,
      })).sort((a, b) => b.depth - a.depth)

      for (const edge of sortedEdges) {
        const a = projected[edge.i]
        const b = projected[edge.j]
        const frontness = Math.max(0.15, Math.min(1, (1.2 - edge.depth) / 2.2))
        const grad = ctx.createLinearGradient(a[0], a[1], b[0], b[1])
        grad.addColorStop(
          0,
          `rgba(${palette.primary[0]},${palette.primary[1]},${palette.primary[2]},${0.18 + frontness * 0.68})`,
        )
        grad.addColorStop(
          1,
          `rgba(${palette.secondary[0]},${palette.secondary[1]},${palette.secondary[2]},${0.14 + frontness * 0.62})`,
        )
        ctx.strokeStyle = grad
        ctx.lineWidth = 0.9 + frontness * 1.1
        ctx.beginPath()
        ctx.moveTo(a[0], a[1])
        ctx.lineTo(b[0], b[1])
        ctx.stroke()
      }

      // Draw glowing vertex nodes
      for (const p of projected) {
        const frontness = Math.max(0.2, Math.min(1, (1.2 - p[2]) / 2.2))
        const nr = 1.8 + frontness * 2.3
        ctx.fillStyle = `rgba(255,255,255,${0.35 + frontness * 0.65})`
        ctx.beginPath()
        ctx.arc(p[0], p[1], nr, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = `rgba(${palette.secondary[0]},${palette.secondary[1]},${palette.secondary[2]},${frontness * 0.35})`
        ctx.beginPath()
        ctx.arc(p[0], p[1], nr * 2.4, 0, Math.PI * 2)
        ctx.fill()
      }

      // Draw orbiting satellite nodes
      if (showRings) {
        for (const node of ORBIT_NODES) {
          const ang = node.angle + t * node.speed * 1.6
          const vx = Math.cos(ang) * node.radius
          const vy = Math.sin(ang) * node.radius * Math.sin(node.tilt)
          const vz = Math.sin(ang) * node.radius * Math.cos(node.tilt)
          const [px, py, pz] = project([vx, vy, vz], pointerRef.current.cy * 0.6, pointerRef.current.cx * 0.6)
          const frontness = Math.max(0.2, Math.min(1, (1.5 - pz) / 3))
          ctx.fillStyle = `rgba(${palette.secondary[0]},${palette.secondary[1]},${palette.secondary[2]},${0.3 + frontness * 0.7})`
          ctx.beginPath()
          ctx.arc(px, py, 2 + frontness * 1.8, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      rafId = window.requestAnimationFrame(render)
    }

    render()
    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('mousemove', onMove)
    }
  }, [size, accent, speed, showRings])

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    />
  )
}
