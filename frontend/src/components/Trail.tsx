import { useEffect, useRef } from 'react'
import distance from '../art/distance.webp'
import ridge from '../art/ridge.webp'

// Coordinates follow the switchbacks in the printed landscape.
const line =
  'M1215 515 Q1276 485 1394 461 C1462 437 1359 431 1291 406 Q1250 391 1362 367 L1441 346 C1482 327 1380 324 1393 300 C1404 285 1527 276 1522 257 C1516 238 1442 234 1447 220 Q1456 211 1540 203 C1606 196 1515 186 1471 181 Q1440 177 1496 151 C1513 140 1458 138 1463 122 L1467 85'
export function Trail() {
  const scene = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const group = scene.current!,
      hero = group.closest('section')!
    const far = group.querySelector<HTMLElement>('.distance')!
    const near = group.querySelector<HTMLElement>('.ridge')!
    const veil = group.querySelector<HTMLElement>('.valley')!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0,
      distance = 1,
      height = 1
    // Three separate planes, projected onto a common horizon at rest.
    // No layout reads or React renders in the scroll handler.
    function draw() {
      frame = 0
      const t = reduced.matches ? 0 : Math.min(1, Math.max(0, window.scrollY / distance))
      far.style.transform = 'translate3d(0,' + height * 0.29 * t + 'px,' + 34 * t + 'px)'
      veil.style.transform = 'translate3d(0,' + height * 0.145 * t + 'px,' + 47 * t + 'px)'
      near.style.transform = 'translate3d(0,' + height * 0.022 * t + 'px,' + 70 * t + 'px)'
    }
    function update() {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    function measure() {
      height = group.offsetHeight
      distance = hero.getBoundingClientRect().bottom + scrollY
      update()
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(hero)
    window.addEventListener('scroll', update, { passive: true })
    reduced.addEventListener('change', update)
    return () => {
      window.removeEventListener('scroll', update)
      observer.disconnect()
      reduced.removeEventListener('change', update)
      cancelAnimationFrame(frame)
    }
  }, [])
  const marker = useRef<SVGGElement>(null)
  const brush = useRef<SVGPathElement>(null)
  const ripple = useRef<SVGCircleElement>(null)
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const path = brush.current!,
      head = marker.current!,
      wave = ripple.current!
    const length = path.getTotalLength()
    let frame = 0,
      start = 0
    const tick = (now: number) => {
      if (!start) start = now
      const t = Math.min((now - start) / 4100, 1)
      const run = Math.min(1, t / 0.81)
      const pos = length * (run - 0.1 * Math.sin(2 * Math.PI * run))
      const { x, y } = path.getPointAtLength(pos)
      const tail = Math.min(84, pos)
      path.setAttribute('stroke-dasharray', tail + ' ' + length)
      path.setAttribute('stroke-dashoffset', String(tail - pos))
      path.style.opacity = String(0.94 * Math.min(1, (1 - run) * 9))
      head.setAttribute('transform', 'translate(' + x + ' ' + y + ')')
      head.style.opacity = String(Math.min(1, t * 14, (1 - t) * 9))
      const pulse = run < 1 ? ((now - start) % 840) / 840 : (t - 0.81) / 0.19
      wave.setAttribute('r', String(11 + pulse * (run < 1 ? 18 : 38)))
      wave.style.opacity = String(1 - pulse)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    function play() {
      cancelAnimationFrame(frame)
      head.style.opacity = path.style.opacity = '0'
      if (!reduced.matches && !document.hidden) {
        start = 0
        frame = requestAnimationFrame(tick)
      }
    }
    const img = path.parentElement!.previousElementSibling as HTMLImageElement
    if (img.complete) play()
    else img.addEventListener('load', play)
    reduced.addEventListener('change', play)
    return () => {
      cancelAnimationFrame(frame)
      reduced.removeEventListener('change', play)
      img.removeEventListener('load', play)
    }
  }, [])
  return (
    <div className="scenery" aria-hidden="true">
      <div className="panorama" ref={scene}>
        <div className="distance">
          <img src={distance} width="1942" height="809" alt="" />
          <svg viewBox="0 0 1942 809" preserveAspectRatio="none" fill="none">
            <path
              ref={brush}
              d={line}
              stroke="white"
              strokeWidth={6}
              strokeLinecap="round"
              opacity="0"
            />
            <g ref={marker} opacity="0">
              <circle ref={ripple} stroke="white" strokeWidth="2.5" />
              <circle r="10.5" fill="#ff7925" stroke="white" strokeWidth={4} />
            </g>
          </svg>
        </div>
        <div className="valley">
          <img src={distance} width="1942" height="809" alt="" />
        </div>
        <img className="ridge" src={ridge} width="1942" height="809" alt="" />
      </div>
    </div>
  )
}
