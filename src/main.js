import './contactfx.js'
import './footerfx.js'
import './svclink.js'
import './menufx.js'
import './navfx.js'
import './soundfx.js'
import './headfx.js'
import './loaderfx.js'
import './servicesfx.js'
import './scrollfx.js'
import './team-list.js'
import './style.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { applySiteContent, getSiteContent } from './site-content.js'
gsap.registerPlugin(ScrollTrigger)

getSiteContent()
  .then(applySiteContent)
  .catch((error) => console.error(error.message))

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

if (!reduceMotion && document.getElementById('scene')) {
  import('./scene.js').catch((error) => {
    console.error('Decorative scene failed to load.', error)
  })
}

// smooth scroll
if (!reduceMotion) {
  const lenis = new Lenis()
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add(t => lenis.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)

  gsap.from('.hero-text > *', { y: 60, opacity: 0, stagger: 0.2, duration: 1.2, ease: 'power3.out' })
  gsap.utils.toArray('.reveal').forEach(el =>
    gsap.from(el, { y: 80, opacity: 0, duration: 1, scrollTrigger: { trigger: el, start: 'top 88%' } })
  )
}

// mouse parallax (3D depth feel)
const bg = document.getElementById('bg')
const mx = gsap.quickTo(bg, 'x', { duration: 1 })
const my = gsap.quickTo(bg, 'y', { duration: 1 })
if (!reduceMotion) {
  addEventListener('mousemove', e => {
    mx((e.clientX / innerWidth - 0.5) * -30)
    my((e.clientY / innerHeight - 0.5) * -20)
  })
}

// touch + gyro parallax (phone only)
if (!reduceMotion && matchMedia('(pointer:coarse)').matches) {
  addEventListener('deviceorientation', e => {
    if (e.gamma == null) return
    mx(Math.max(-30, Math.min(30, e.gamma)) / 30 * -15)
    my(Math.max(-30, Math.min(30, (e.beta || 0) - 45)) / 30 * -10)
  })
  addEventListener('touchmove', e => {
    const t = e.touches[0]
    mx((t.clientX / innerWidth - 0.5) * -30)
    my((t.clientY / innerHeight - 0.5) * -20)
  }, { passive: true })
}

// smoke / dust
const sm = document.getElementById('smoke')
const sc = sm.getContext('2d')
let P = [], D = []
const fitSmoke = () => { sm.width = sm.offsetWidth; sm.height = sm.offsetHeight }
fitSmoke(); addEventListener('resize', fitSmoke)
function smokeLoop() {
  sc.clearRect(0, 0, sm.width, sm.height)
  sc.globalCompositeOperation = 'lighter'
  // low mist over water
  if (Math.random() < 0.06 && P.length < (innerWidth <= 768 ? 8 : 22))
    P.push({ x: -150, y: sm.height * (0.66 + Math.random() * 0.12), r: 120 + Math.random() * 120, vx: 0.25 + Math.random() * 0.3 })
  P = P.filter(p => p.x < sm.width + 200)
  P.forEach(p => {
    p.x += p.vx
    const a = 0.06 * Math.sin(Math.PI * Math.max(0, Math.min(1, p.x / sm.width)))
    const g = sc.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r)
    g.addColorStop(0, `rgba(150,110,220,${a})`)
    g.addColorStop(1, 'rgba(150,110,220,0)')
    sc.fillStyle = g
    sc.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2)
  })
  // golden dust rising near the statue base
  if (Math.random() < 0.3 && D.length < (innerWidth <= 768 ? 25 : 70))
    D.push({ x: sm.width * (0.5 + Math.random() * 0.35), y: sm.height * (0.62 + Math.random() * 0.1), r: 0.8 + Math.random() * 1.6, a: 0.8, vx: (Math.random() - 0.5) * 0.3, vy: -0.2 - Math.random() * 0.5 })
  D = D.filter(d => d.a > 0.02)
  D.forEach(d => {
    d.x += d.vx; d.y += d.vy; d.a *= 0.99
    sc.fillStyle = `rgba(255,200,100,${d.a})`
    sc.beginPath(); sc.arc(d.x, d.y, d.r, 0, 7); sc.fill()
  })
  sc.globalCompositeOperation = 'source-over'
  requestAnimationFrame(smokeLoop)
}
if (!reduceMotion) smokeLoop()

// lightning
const bolt = document.getElementById('bolt')
const bc = bolt.getContext('2d')
const flash = document.getElementById('flash')
function seg(x, y, ang, len, w) {
  const pts = [[x, y]], br = []
  let cx = x, cy = y
  for (let i = 0; i < len; i += 14) {
    ang += (Math.random() - 0.5) * 0.7
    cx += Math.sin(ang) * 14; cy += Math.cos(ang) * 14
    pts.push([cx, cy])
    if (w > 1.5 && Math.random() < 0.07) br.push([cx, cy, ang + (Math.random() - 0.5) * 1.4, (len - i) * 0.5, w * 0.5])
  }
  bc.beginPath()
  pts.forEach(([a, b], i) => (i ? bc.lineTo(a, b) : bc.moveTo(a, b)))
  bc.lineWidth = w; bc.stroke()
  br.forEach(b => seg(...b))
}
function strike() {
  bolt.width = bolt.offsetWidth; bolt.height = bolt.offsetHeight
  bc.strokeStyle = '#e4d4ff'; bc.shadowColor = '#a855f7'; bc.shadowBlur = 25
  seg(bolt.width * (0.45 + Math.random() * 0.45), 0, 0, bolt.height * 0.65, 3)
  gsap.timeline()
    .set(flash, { opacity: 0.6 }).to(flash, { opacity: 0, duration: 0.5 })
    .set(bolt, { opacity: 1 }, 0).to(bolt, { opacity: 0, duration: 0.35 }, 0.1)
  setTimeout(strike, 2500 + Math.random() * 4500)
}
if (!reduceMotion) setTimeout(strike, 1500)
