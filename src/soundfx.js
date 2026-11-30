const btn = document.createElement('button')
btn.id = 'snd'
btn.setAttribute('aria-label', 'Sound')
btn.setAttribute('aria-pressed', 'false')
btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path class="w1" d="M15.5 8.5a5 5 0 0 1 0 7"/><path class="w2" d="M18.5 5.5a9 9 0 0 1 0 13"/><path class="mute" d="M16 9l5 6M21 9l-5 6"/></svg>'

const st = document.createElement('style')
st.textContent = `
#snd{position:fixed;right:18px;bottom:18px;z-index:25;width:44px;height:44px;border-radius:50%;border:1px solid rgba(230,179,74,.5);background:rgba(5,3,10,.55);color:#e6b34a;display:grid;place-items:center;cursor:pointer;padding:0;transition:box-shadow .3s,transform .3s}
#snd svg{width:20px;height:20px}
#snd:hover{transform:scale(1.08);box-shadow:0 0 18px rgba(230,179,74,.6)}
#snd .w1,#snd .w2{display:none}
#snd.on .w1,#snd.on .w2{display:inline}
#snd.on .mute{display:none}
#snd.on{animation:sndp 2s ease-in-out infinite}
@keyframes sndp{50%{box-shadow:0 0 22px rgba(168,85,247,.75)}}
@media (max-width:768px){#snd{right:14px;bottom:14px;width:40px;height:40px}}
`
document.head.appendChild(st)
document.body.appendChild(btn)

let ac, master, timer, nodes = [], on = false

const noise = (sec) => {
  const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return b
}

const thunderSound = () => {
  if (!on) return
  const t = ac.currentTime
  const n = ac.createBufferSource(); n.buffer = noise(4)
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'
  lp.frequency.setValueAtTime(700, t); lp.frequency.exponentialRampToValueAtTime(60, t + 3)
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.8, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + 3.2)
  n.connect(lp); lp.connect(g); g.connect(master)
  n.start(t); n.stop(t + 3.6)
}

const start = () => {
  ac = ac || new (window.AudioContext || window.webkitAudioContext)()
  if (ac.state === 'suspended') ac.resume()
  master = ac.createGain(); master.gain.value = 0.0001; master.connect(ac.destination)
  master.gain.linearRampToValueAtTime(0.5, ac.currentTime + 1.5)
  ;[55, 55.7, 82.4].forEach(f => {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180
    const g = ac.createGain(); g.gain.value = 0.05
    o.connect(lp); lp.connect(g); g.connect(master); o.start(); nodes.push(o)
  })
  timer = setTimeout(thunder, 4000)
}

const stop = () => {
  clearTimeout(timer)
  const m = master, ns = nodes
  nodes = []
  m.gain.setTargetAtTime(0, ac.currentTime, 0.2)
  setTimeout(() => { ns.forEach(n => { try { n.stop() } catch (e) {} }); m.disconnect() }, 900)
}

btn.addEventListener('click', () => {
  on = !on
  btn.classList.toggle('on', on)
  btn.setAttribute('aria-pressed', String(on))
  on ? start() : stop()
})

document.addEventListener('visibilitychange', () => {
  if (!ac || !on) return
  document.hidden ? ac.suspend() : ac.resume()
})

// ===== extra sounds (FX mein true/false karke test karo) =====
const FX = { choir: true, zap: false, whisper: true }
let gen = 0

const choir = () => {
  const t = ac.currentTime, g = ac.createGain()
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.04, t + 2.5); g.gain.linearRampToValueAtTime(0.0001, t + 6)
  g.connect(master)
  ;[110, 165, 220].forEach((f, i) => {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f * (1 + i * 0.002)
    ;[700, 1150].forEach(fr => {
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = 6
      o.connect(bp); bp.connect(g)
    })
    o.start(t); o.stop(t + 6.2)
  })
}

const zap = () => {
  const t = ac.currentTime
  const n = ac.createBufferSource(); n.buffer = noise(1)
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t)
  for (let i = 0; i < 7; i++) { const s = t + i * 0.04 + Math.random() * 0.02; g.gain.setValueAtTime(0.5, s); g.gain.setValueAtTime(0.02, s + 0.015) }
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
  n.connect(hp); hp.connect(g); g.connect(master); n.start(t); n.stop(t + 0.5)
}

const whisper = () => {
  const t = ac.currentTime
  const n = ac.createBufferSource(); n.buffer = noise(4)
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(900, t); bp.frequency.linearRampToValueAtTime(1500, t + 3.5); bp.Q.value = 9
  const p = ac.createStereoPanner(); p.pan.setValueAtTime(-0.8, t); p.pan.linearRampToValueAtTime(0.8, t + 3.8)
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.08, t + 1.5); g.gain.linearRampToValueAtTime(0.0001, t + 3.8)
  n.connect(bp); bp.connect(p); p.connect(g); g.connect(master); n.start(t); n.stop(t + 4)
}

const loop = (fn, first, min, max, id) => {
  const run = () => { if (!on || id !== gen) return; fn(); setTimeout(run, min + Math.random() * (max - min)) }
  setTimeout(run, first)
}
btn.addEventListener('click', () => {
  gen++
  if (!on) return
  loop(() => FX.choir && choir(), 6000, 16000, 26000, gen)
  loop(() => FX.zap && zap(), 1500, 2500, 5000, gen)
  loop(() => FX.whisper && whisper(), 9000, 12000, 20000, gen)
})

// ===== test panel =====
const pan = document.createElement('div')
pan.id = 'sndp'
const ps = document.createElement('style')
ps.textContent = `#sndp{position:fixed;right:18px;bottom:70px;z-index:25;display:none;flex-direction:column;gap:6px;align-items:flex-end}#sndp.show{display:flex}#sndp button{font:500 12px Inter,sans-serif;color:#e6b34a;background:rgba(5,3,10,.7);border:1px solid rgba(230,179,74,.4);border-radius:999px;padding:6px 12px;cursor:pointer}#sndp button.off{opacity:.4;text-decoration:line-through}@media (max-width:768px){#sndp{right:14px;bottom:62px}}`
document.head.appendChild(ps)
;[['Choir', 'choir', choir], ['Whisper', 'whisper', whisper]].forEach(([label, key, fn]) => {
  const b = document.createElement('button')
  b.textContent = label
  b.addEventListener('click', () => {
    FX[key] = !FX[key]
    b.classList.toggle('off', !FX[key])
    if (FX[key] && on && ac) fn()
  })
  pan.appendChild(b)
})
document.body.appendChild(pan)
btn.addEventListener('click', () => pan.classList.toggle('show', on))

// ===== lightning flash first, thunder sound after =====
const flashEl = document.createElement('div')
flashEl.style.cssText = 'position:fixed;inset:0;z-index:24;pointer-events:none;opacity:0;mix-blend-mode:screen;background:radial-gradient(ellipse at 50% 30%,#fff,rgba(168,85,247,.75) 45%,rgba(168,85,247,0) 80%)'
document.body.appendChild(flashEl)
const lightning = () => {
  const k = innerWidth <= 768 ? 0.5 : 0.85
  flashEl.animate([{ opacity: 0 }, { opacity: k }, { opacity: 0.1 }, { opacity: k * 0.7 }, { opacity: 0 }], { duration: 480 })
}
const thunder = () => {
  if (!on) return
  lightning()
  setTimeout(thunderSound, 600 + Math.random() * 1000)
  timer = setTimeout(thunder, 9000 + Math.random() * 9000)
}

// ===== hero se bahar jaate hi sound + button band =====
const gs = document.createElement('style')
gs.textContent = '#snd,#sndp{transition:opacity .5s,transform .5s,box-shadow .3s}#snd.gone,#sndp.gone{opacity:0;pointer-events:none;transform:translateY(12px)}'
document.head.appendChild(gs)
const heroEl = document.getElementById('hero')
if (heroEl) {
  new IntersectionObserver(([e]) => {
    const away = e.intersectionRatio < 0.5
    btn.classList.toggle('gone', away)
    pan.classList.toggle('gone', away)
    if (away && on) {
      on = false; gen++
      btn.classList.remove('on'); btn.setAttribute('aria-pressed', 'false')
      pan.classList.remove('show')
      stop()
    }
  }, { threshold: [0, 0.5, 1] }).observe(heroEl)
}
