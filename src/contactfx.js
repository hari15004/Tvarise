import gsap from 'gsap'

const orb = document.getElementById('orb')
const form = document.getElementById('cform')
const formStatus = document.getElementById('form-status')
const whatsappNumber = import.meta.env.VITE_WHATSAPP_NUMBER || ''
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

if (orb && form) {
  const cv = document.createElement('canvas')
  Object.assign(cv.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '5' })
  orb.appendChild(cv)
  const ctx = cv.getContext('2d')
  let S = 0, c = 0, R = 0
  function size() {
    const d = Math.min(devicePixelRatio, innerWidth <= 768 ? 1.5 : 2)
    S = orb.clientWidth; c = S / 2; R = S * 0.26
    cv.width = cv.height = S * d
    ctx.setTransform(d, 0, 0, d, 0, 0)
  }
  size(); addEventListener('resize', size)

  let typing = false, energy = 0, timer
  let tx = 0, ty = 0, cx = 0, cy = 0
  let busy = false
  const bolts = []
  const sparks = Array.from({ length: 16 }, (_, i) => ({
    a: Math.random() * 6.28, sp: 0.5 + Math.random() * 0.7, rad: 0.4 + Math.random() * 0.08,
    tx: 1.2 + Math.random() * 0.25, tz: i % 2 ? -0.42 : 0.66
  }))

  function bolt(len, big) {
    let x = c, y = c, ang = Math.random() * 6.28
    const pts = [[x, y]], steps = big ? 14 : 7
    for (let i = 0; i < steps; i++) {
      ang += (Math.random() - 0.5) * 1.1
      x += Math.cos(ang) * len / steps; y += Math.sin(ang) * len / steps
      pts.push([x, y])
    }
    bolts.push({ pts, life: 1, big })
  }
  function drawBolts(big) {
    for (const b of bolts) {
      if (b.big !== big) continue
      const a = Math.max(0, b.life)
      ctx.beginPath()
      b.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.lineJoin = 'round'
      ctx.lineWidth = big ? 7 : 4; ctx.strokeStyle = `rgba(168,85,247,${0.35 * a})`; ctx.stroke()
      ctx.lineWidth = 1.4; ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.stroke()
      b.life -= big ? 0.05 : 0.12
    }
  }

  orb.addEventListener('pointermove', e => {
    const r = orb.getBoundingClientRect()
    tx = (e.clientX - r.left) / r.width - 0.5
    ty = (e.clientY - r.top) / r.height - 0.5
  })
  orb.addEventListener('pointerleave', () => { tx = 0; ty = 0 })

  form.addEventListener('input', () => {
    if (busy) return
    typing = true
    orb.style.setProperty('--rs', '1.6s')
    clearTimeout(timer)
    timer = setTimeout(() => { typing = false; orb.style.setProperty('--rs', '6s') }, 900)
  })

  function blackHole() {
    busy = true
    typing = true
    form.querySelector('button[type="submit"]').disabled = true
    clearTimeout(timer)
    orb.style.setProperty('--rs', '0.35s') // rings tez
    for (let i = 0; i < (innerWidth <= 768 ? 3 : 6); i++) bolt(S * 0.5, true)

    const core = orb.querySelector('.orb').getBoundingClientRect()
    const ox = core.left + core.width / 2, oy = core.top + core.height / 2, d = core.width
    const maxd = Math.hypot(Math.max(ox, innerWidth - ox), Math.max(oy, innerHeight - oy))
    const full = (maxd / (0.35 * d)) * 1.08

    // black hole (sphere ke upar, fixed)
    const bh = document.createElement('div')
    Object.assign(bh.style, {
      position: 'fixed', left: ox + 'px', top: oy + 'px', width: d + 'px', height: d + 'px',
      marginLeft: -d / 2 + 'px', marginTop: -d / 2 + 'px', zIndex: '50', pointerEvents: 'none'
    })
    const disk = document.createElement('div')
    disk.style.cssText =
      'position:absolute;inset:-25%;border-radius:50%;' +
      'background:conic-gradient(from 0deg,transparent 0,#e6b34a 20%,#a855f7 45%,transparent 60%,#ffd36b 80%,transparent 100%);' +
      '-webkit-mask:radial-gradient(circle closest-side,transparent 55%,#000 60%,#000 78%,transparent 82%);' +
      'mask:radial-gradient(circle closest-side,transparent 55%,#000 60%,#000 78%,transparent 82%)'
    const hole = document.createElement('div')
    hole.style.cssText =
      'position:absolute;inset:15%;border-radius:50%;background:#000;' +
      'box-shadow:0 0 40px 10px #a855f7cc,0 0 0 3px #e6b34a'
    bh.append(disk, hole)
    document.body.appendChild(bh)
    gsap.set([hole, disk], { scale: 0 })

    // website ke jo hisse screen par dikh rahe hain, wo sab kheenche jayenge
    const sel = 'nav, #hero > *, section:not(#hero) .reveal, footer'
    const targets = [...document.querySelectorAll(sel)].filter(el => {
      if (el.id === 'orb' || el.closest('#orb')) return false
      const r = el.getBoundingClientRect()
      if (r.width < 2 || r.height < 2) return false
      if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false
      return parseFloat(getComputedStyle(el).opacity) > 0.01
    })
    const origO = targets.map(el => el.style.opacity)
    const items = targets.map(el => {
      const r = el.getBoundingClientRect()
      const dx = r.left + r.width / 2 - ox, dy = r.top + r.height / 2 - oy
      const r0 = Math.hypot(dx, dy)
      return { el, dx, dy, r0, a0: Math.atan2(dy, dx), delay: Math.min(r0 / maxd, 1) * 0.35, spin: 2.5 + Math.random() * 2 }
    })
    document.documentElement.style.overflow = 'hidden'

    const prog = { p: 0 }
    function pull() {
      for (const it of items) {
        let t = (prog.p - it.delay) / 0.65
        t = Math.max(0, Math.min(1, t))
        const e = t * t
        const r = it.r0 * (1 - e), a = it.a0 + e * it.spin
        gsap.set(it.el, {
          x: Math.cos(a) * r - it.dx, y: Math.sin(a) * r - it.dy,
          scale: 1 - e * 0.96, rotation: e * it.spin * 57.3,
          opacity: 1 - Math.max(0, (e - 0.75) / 0.25)
        })
      }
    }

    const tl = gsap.timeline({ onComplete: finish })
    tl.to(orb, { rotation: 1440, duration: 3.6, ease: 'power1.in' }, 0)       // sphere + rings ghoomte hain
      .to(orb, { scale: 1.25, duration: 1.5, ease: 'power2.in' }, 0)
      .to(hole, { scale: 1, duration: 0.7, ease: 'back.out(1.6)' }, 0.9)       // muh khulta hai
      .to(disk, { scale: 1, duration: 0.7, ease: 'back.out(1.4)' }, 0.9)
      .to(disk, { rotation: 2160, duration: 3.4, ease: 'none' }, 0.9)
      .to(prog, { p: 1, duration: 2, ease: 'none', onUpdate: pull }, 1.5)      // sab kuch andar
      .to(bh, { scale: full, duration: 0.8, ease: 'expo.in' }, 3.2)            // poori screen
      .to(bh, { opacity: 0, duration: 0.6 }, 4.1)

    function finish() {
      bh.remove()
      gsap.set(orb, { clearProps: 'transform,opacity' })
      orb.style.setProperty('--rs', '6s')
      gsap.set(targets, { clearProps: 'transform' })
      gsap.fromTo(targets, { opacity: 0 }, {
        opacity: 1, duration: 0.7,
        onComplete: () => targets.forEach((el, i) => { el.style.opacity = origO[i] })
      })
      document.documentElement.style.overflow = ''
      typing = false; cx = 0; cy = 0
      busy = false
      form.querySelector('button[type="submit"]').disabled = false
    }
  }

  form.addEventListener('submit', e => {
    e.preventDefault()
    if (busy) return

    if (!/^\d{8,15}$/.test(whatsappNumber)) {
      formStatus.textContent = 'WhatsApp contact is not configured yet. Please try again later.'
      return
    }

    const data = new FormData(form)
    const text = `Hi Tvarise!\nName: ${data.get('name')}\nPhone: ${data.get('phone')}\nProject: ${data.get('msg')}`
    const url = new URL(`https://wa.me/${whatsappNumber}`)
    url.searchParams.set('text', text)
    window.open(url.href, '_blank', 'noopener,noreferrer')
    formStatus.textContent = 'Opening WhatsApp. If it does not open, allow pop-ups for this site.'
    if (!reduceMotion) blackHole()
  })

  let vis = true
  new IntersectionObserver(([e]) => (vis = e.isIntersecting)).observe(orb)

  function draw(ms) {
    requestAnimationFrame(draw)
    if (!vis && !busy) return
    const t = ms / 1000
    ctx.clearRect(0, 0, S, S)
    energy += ((typing ? 1 : 0) - energy) * 0.08
    cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08
    if (!busy) orb.style.transform = `perspective(900px) rotateX(${-cy * 16}deg) rotateY(${cx * 20}deg)`

    // sphere ke andar: glow + chhoti bijli
    ctx.save()
    ctx.beginPath(); ctx.arc(c, c, R, 0, 6.28); ctx.clip()
    const g = ctx.createRadialGradient(c, c, 0, c, c, R)
    g.addColorStop(0, `rgba(255,211,107,${0.18 + energy * 0.35 + Math.sin(t * 3) * 0.05})`)
    g.addColorStop(0.6, `rgba(168,85,247,${0.15 + energy * 0.2})`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S)
    ctx.globalCompositeOperation = 'lighter'
    if (Math.random() < 0.05 + energy * 0.3) bolt(R * 0.95, false)
    drawBolts(false)
    ctx.restore()

    // sphere se bahar: badi bijli + orbiting sparks
    ctx.globalCompositeOperation = 'lighter'
    drawBolts(true)
    for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].life <= 0) bolts.splice(i, 1)
    for (const s of sparks) {
      const ang = t * s.sp * (1 + energy * 2.5) + s.a
      const x = Math.cos(ang) * s.rad * S, z = Math.sin(ang) * s.rad * S
      const y2 = -z * Math.sin(s.tx), z2 = z * Math.cos(s.tx)
      const X = x * Math.cos(s.tz) - y2 * Math.sin(s.tz)
      const Y = x * Math.sin(s.tz) + y2 * Math.cos(s.tz)
      if (z2 < 0 && Math.hypot(X, Y) < R) continue // sphere ke peeche chhup
      const r = Math.max(1, 2 + z2 / (S * 0.18))
      ctx.fillStyle = 'rgba(230,179,74,.25)'
      ctx.beginPath(); ctx.arc(c + X, c + Y, r * 3, 0, 6.28); ctx.fill()
      ctx.fillStyle = '#fff3c4'
      ctx.beginPath(); ctx.arc(c + X, c + Y, r, 0, 6.28); ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'
  }
  if (!reduceMotion) requestAnimationFrame(draw)
}