const loader = document.getElementById('loader')
let alreadyLoaded = false
try {
  alreadyLoaded = sessionStorage.getItem('tvl') === '1'
} catch {}

if (loader && (alreadyLoaded || matchMedia('(prefers-reduced-motion: reduce)').matches)) { loader.remove() } else if (loader) {
  const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation() }
  const keys = (e) => { if ([' ', 'PageDown', 'PageUp', 'Home', 'End', 'ArrowUp', 'ArrowDown'].includes(e.key)) stop(e) }
  const evs = ['wheel', 'touchmove']
  evs.forEach(n => addEventListener(n, stop, { passive: false, capture: true }))
  addEventListener('keydown', keys, true)
  document.documentElement.style.overflow = 'hidden'
  scrollTo(0, 0)
  const unlock = () => {
    evs.forEach(n => removeEventListener(n, stop, { capture: true }))
    removeEventListener('keydown', keys, true)
    document.documentElement.style.overflow = ''
  }
  const cv = document.getElementById('ld-cv')
  const ctx = cv.getContext('2d')
  const line = loader.querySelector('.ld-line')
  const pc = loader.querySelector('.ld-pc')
  const core = loader.querySelector('.ld-core')
  const phone = innerWidth <= 768
  const dpr = Math.min(devicePixelRatio, phone ? 1.5 : 2)
  let W = 0, H = 0
  const size = () => {
    W = innerWidth; H = innerHeight
    cv.width = W * dpr; cv.height = H * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  size()

  const fl = document.createElement('div')
  fl.style.cssText = 'position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:3'
  loader.appendChild(fl)

  const mk = (x0, y0, x1, y1, d, o) => {
    if (d < 4) { o.push([x1, y1]); return }
    const mx = (x0 + x1) / 2 + (Math.random() - 0.5) * d * 1.6
    const my = (y0 + y1) / 2 + (Math.random() - 0.5) * d * 0.6
    mk(x0, y0, mx, my, d / 2, o); mk(mx, my, x1, y1, d / 2, o)
  }
  let act = [], looping = false
  const target = () => {
    const r = core.getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  }
  const bolt = (x) => {
    const [cx, cy] = target()
    const tx = cx + (Math.random() - 0.5) * 20
    const m = [[x, 0]]
    mk(x, 0, tx, cy, 70, m)
    const br = []
    const nb = phone ? 3 : 6
    for (let k = 0; k < nb; k++) {
      const i = 2 + Math.floor(Math.random() * (m.length - 4)), p = m[i], q = [p]
      const dx = (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 70)
      mk(p[0], p[1], p[0] + dx, p[1] + 30 + Math.random() * 90, 30, q)
      br.push(q)
    }
    act.push({ m, br, t: performance.now() })
    if (!looping) { looping = true; requestAnimationFrame(draw) }
  }
  const path = (p, f) => {
    const n = Math.max(2, Math.floor(p.length * f))
    ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1])
    for (let i = 1; i < n && i < p.length; i++) ctx.lineTo(p[i][0], p[i][1])
  }
  const stroke = (p, f, a, w) => {
    ctx.lineJoin = 'round'
    path(p, f); ctx.strokeStyle = `rgba(168,85,247,${a * 0.55})`; ctx.shadowColor = '#a855f7'; ctx.shadowBlur = phone ? 16 : 28; ctx.lineWidth = w * 4; ctx.stroke()
    path(p, f); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.shadowColor = '#fff'; ctx.shadowBlur = 10; ctx.lineWidth = w; ctx.stroke()
  }
  function draw(now) {
    ctx.clearRect(0, 0, W, H)
    act = act.filter(b => now - b.t < 850)
    act.forEach(b => {
      const age = now - b.t
      const f = Math.min(1, age / 150)
      const a = age < 450 ? 0.65 + Math.random() * 0.35 : Math.max(0, 1 - (age - 450) / 400)
      stroke(b.m, f, a, 2.2)
      b.br.forEach(q => stroke(q, f, a * 0.8, 1.1))
    })
    if (act.length) requestAnimationFrame(draw); else looping = false
  }
  const shake = (ms) => {
    const s = performance.now()
    const f = (n) => {
      const p = (n - s) / ms
      if (p < 1) {
        const k = (1 - p) * 7
        loader.style.transform = `translate(${(Math.random() - 0.5) * k}px,${(Math.random() - 0.5) * k}px)`
        requestAnimationFrame(f)
      } else loader.style.transform = ''
    }
    requestAnimationFrame(f)
  }
  const hit = () => {
    fl.style.transition = 'none'; fl.style.opacity = 0.9
    core.style.filter = 'brightness(2.6) drop-shadow(0 0 22px #a855f7)'
    core.style.transform = 'scale(1.12)'
    setTimeout(() => {
      fl.style.transition = 'opacity .35s'; fl.style.opacity = 0
      core.style.filter = ''; core.style.transform = ''
    }, 70)
    shake(320)
  }
  const finish = () => {
    try {
      sessionStorage.setItem('tvl', '1')
    } catch {}
    setTimeout(() => bolt(W * 0.38), 150)
    setTimeout(hit, 270)
    setTimeout(() => bolt(W * 0.64), 420)
    setTimeout(hit, 540)
    setTimeout(() => { bolt(W * 0.5); bolt(W * 0.3) }, 650)
    setTimeout(() => { hit(); fl.style.transition = 'none'; fl.style.opacity = 1; loader.classList.add('done'); unlock() }, 780)
    setTimeout(() => { fl.style.transition = 'opacity .5s'; fl.style.opacity = 0 }, 820)
    setTimeout(() => loader.remove(), 1400)
  }

  let p = 0, loaded = document.readyState === 'complete', started = false
  const t0 = performance.now()
  addEventListener('load', () => { loaded = true })
  setTimeout(() => { loaded = true }, 6000)
  const tick = (now) => {
    const goal = loaded && now - t0 > 700 ? 100 : 88
    p += (goal - p) * 0.1
    if (goal === 100 && p > 99.4) p = 100
    line.style.setProperty('--p', p.toFixed(1))
    pc.textContent = Math.round(p) + '%'
    if (p >= 100 && !started) { started = true; finish(); return }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}