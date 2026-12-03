import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
gsap.registerPlugin(ScrollTrigger)

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
const hero = document.getElementById('hero')

// ---------- toofan canvas: baadal + zigzag bijli ----------
const cv = document.createElement('canvas')
Object.assign(cv.style, {
  position: 'absolute', inset: '0', width: '100%', height: '100%',
  pointerEvents: 'none', zIndex: '6', opacity: '0'
})
hero.appendChild(cv)
const ctx = cv.getContext('2d')

const flash = document.createElement('div')
Object.assign(flash.style, {
  position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '7', opacity: '0',
  background: 'radial-gradient(ellipse at 65% 30%, rgba(235,215,255,.95), rgba(168,85,247,.45) 40%, transparent 75%)',
  mixBlendMode: 'screen'
})
hero.appendChild(flash)

let W = 0, H = 0
function size() {
  const dpr = Math.min(devicePixelRatio, innerWidth <= 768 ? 1.5 : 2)
  W = hero.clientWidth; H = hero.clientHeight
  cv.width = W * dpr; cv.height = H * dpr
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}
size(); addEventListener('resize', size)

// baadal ke gole
const puffs = Array.from({ length: innerWidth <= 768 ? 8 : 16 }, () => ({
  x: Math.random(), y: 0.55 + Math.random() * 0.5,
  r: 0.18 + Math.random() * 0.22, sp: 0.02 + Math.random() * 0.04, ph: Math.random() * 6.28,
  c: Math.random() > 0.5 ? '70,50,110' : '28,20,48'
}))

// zigzag bijli ki list
let bolts = []
function makeBolt() {
  const sx = W * (0.15 + Math.random() * 0.7)
  const pts = [[sx, 0]]
  let x = sx, y = 0
  while (y < H * (0.6 + Math.random() * 0.4)) {
    y += 18 + Math.random() * 40
    x += (Math.random() - 0.5) * 70
    pts.push([x, y])
  }
  const branches = []
  for (let i = 3; i < pts.length - 2; i += 2 + Math.floor(Math.random() * 3)) {
    let bx = pts[i][0], by = pts[i][1]
    const bp = [[bx, by]]
    const dir = Math.random() > 0.5 ? 1 : -1
    for (let k = 0; k < 4 + Math.random() * 4; k++) {
      bx += dir * (12 + Math.random() * 28); by += 10 + Math.random() * 26
      bp.push([bx, by])
    }
    branches.push(bp)
  }
  bolts.push({ pts, branches, life: 1 })
}

let progress = 0, glitch = 0
function draw(t) {
  requestAnimationFrame(draw)
  if (progress < 0.01) return
  ctx.clearRect(0, 0, W, H)
  // baadal
  puffs.forEach(p => {
    const cx = (p.x + Math.sin(t * 0.0002 + p.ph) * 0.05) * W
    const cy = (p.y - progress * 0.55) * H
    const r = p.r * Math.max(W, H) * 0.6
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, `rgba(${p.c},${0.85 * Math.min(1, progress * 1.6)})`)
    g.addColorStop(1, `rgba(${p.c},0)`)
    ctx.fillStyle = g
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  })
  // bijli
  ctx.globalCompositeOperation = 'lighter'
  bolts = bolts.filter(b => b.life > 0)
  bolts.forEach(b => {
    const a = Math.max(0, b.life)
    const stroke = (pts, w, col) => {
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke()
    }
    ctx.lineJoin = 'round'
    stroke(b.pts, 9, `rgba(168,85,247,${0.25 * a})`)
    stroke(b.pts, 3, `rgba(220,190,255,${0.9 * a})`)
    stroke(b.pts, 1.2, `rgba(255,255,255,${a})`)
    b.branches.forEach(bp => { stroke(bp, 2, `rgba(200,150,255,${0.7 * a})`); stroke(bp, 0.8, `rgba(255,255,255,${0.9 * a})`) })
    b.life -= 0.06
  })
  ctx.globalCompositeOperation = 'source-over'
}
requestAnimationFrame(draw)

function strike() {
  makeBolt(); if (Math.random() > 0.4) makeBolt()
  gsap.timeline()
    .to(flash, { opacity: 1, duration: 0.04 })
    .to(flash, { opacity: 0.15, duration: 0.06 })
    .to(flash, { opacity: 0.8, duration: 0.04 })
    .to(flash, { opacity: 0, duration: 0.35 })
  doGlitch()
}

// glitch: RGB split + jhatke
function doGlitch() {
  const tl = gsap.timeline({ onComplete: () => { hero.style.filter = ''; hero.style.transform = '' } })
  for (let i = 0; i < 6; i++) {
    tl.call(() => {
      const dx = (Math.random() - 0.5) * 18
      hero.style.transform = `translate(${dx}px, ${(Math.random() - 0.5) * 6}px) skewX(${(Math.random() - 0.5) * 3}deg)`
      if (innerWidth > 768) hero.style.filter =
        `drop-shadow(${dx * 0.6}px 0 0 rgba(255,0,80,.7)) drop-shadow(${-dx * 0.6}px 0 0 rgba(0,220,255,.7)) hue-rotate(${(Math.random() - 0.5) * 40}deg)`
    }, null, i * 0.05)
  }
}

const fired = [false, false, false]
ScrollTrigger.create({
  trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.5,
  onUpdate: (self) => {
    progress = self.progress
    cv.style.opacity = Math.min(1, progress * 2.5)
    ;[0.12, 0.35, 0.6].forEach((th, i) => {
      if (progress > th && !fired[i]) { fired[i] = true; strike() }
      if (progress < th - 0.06) fired[i] = false
    })
  }
})
}