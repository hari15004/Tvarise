import './menufx.js'
import './navfx.js'
import './footerfx.js'
import './style.css'
import gsap from 'gsap'
import { TEAM } from './team-data.js'
import { WORKS } from './work-data.js'

const slug = new URLSearchParams(location.search).get('m')
const d = TEAM[slug]
const ICON = '<svg viewBox="0 0 60 60" fill="#a78bd6" style="width:78%;height:78%;margin-bottom:-4px"><circle cx="30" cy="22" r="11"/><path d="M8 58Q10 38 30 38Q50 38 52 58Z"/></svg>'

if (!d) {
  location.replace('index.html#team')
} else {
  const $ = (id) => document.getElementById(id)
  document.title = d.name + ' - Tvarise'
  $('tm-photo').innerHTML = d.photo
    ? `<img src="${d.photo}" alt="${d.name}" style="width:100%;height:100%;object-fit:cover">`
    : ICON
  $('sv-title').textContent = d.name
  $('sv-tag').textContent = d.role
  $('sv-desc').textContent = d.bio
  $('sv-points').innerHTML = d.skills.map((s, i) => `<li>${s}<span class="tm-bar"><i style="--w:${d.levels[i] || 70}%"></i></span></li>`).join('')
  $('tm-quote').textContent = d.quote ? '“' + d.quote + '”' : ''
  $('tm-stats').innerHTML = d.stats.map(t => `<div><b data-n="${t.n}" data-s="${t.s}">0${t.s}</b><span>${t.l}</span></div>`).join('')
  document.querySelectorAll('#tm-stats b').forEach(el => {
    const o = { v: 0 }
    gsap.to(o, { v: +el.dataset.n, duration: 1.6, delay: 0.6, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v) + el.dataset.s } })
  })
  const IC = {
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
    github: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>'
  }
  const mkSoc = (o) => ['instagram', 'github', 'x'].map(k => `<a href="${o[k] || '#'}" ${o[k] ? 'target="_blank" rel="noopener"' : 'onclick="return false"'} aria-label="${k}">${IC[k]}</a>`).join('')
  const so = d.social || {}
  $('tm-social').innerHTML = mkSoc(so)
  $('tm-fsocial').innerHTML = mkSoc({ instagram: '', github: '', x: '' })
  const pr = (d.projects || []).filter(k => WORKS[k])
  if (pr.length) {
    $('tm-pw').style.display = ''
    $('tm-projects').innerHTML = pr.map(k => `<a href="work.html?w=${k}"><b>${WORKS[k].title}</b><small>${WORKS[k].tag}</small></a>`).join('')
  }
  const lr = d.learned || []
  if (lr.length) {
    $('tm-ow').style.display = ''
    const COL = { 'Node.js': '#68a063', 'Next.js': '#ffffff', 'React': '#61dafb', 'MongoDB': '#47a248', 'Express': '#cfcfcf', 'Tailwind': '#38bdf8', 'GSAP': '#88ce02', 'Three.js': '#ffffff' }
    const ring = (arr, cls, dur) => arr.map((t, i) => `<div class="so-it ${cls}" style="--d:${-(dur / arr.length) * i}s;--t:${dur}s;--c:${COL[t] || '#e6b34a'}"><div class="so-card"><i></i>${t}</div></div>`).join('')
    $('tm-orbit').innerHTML = '<div class="so-tilt"><div class="so-rg a"></div><div class="so-rg b"></div><div class="so-core"></div>' + ring(lr.slice(0, 3), 'in', 20) + ring(lr.slice(3, 8), 'out', 32) + '</div>'
  }
  $('sv-others').innerHTML = Object.entries(TEAM)
    .filter(([k]) => k !== slug)
    .slice(0, 2)
    .map(([k, v]) => `<a href="team.html?m=${k}"><b>${v.name}</b><small>${v.role}</small></a>`)
    .join('')

  gsap.from('.sv-hero > *', { y: 30, opacity: 0, stagger: 0.1, duration: 0.8, ease: 'power2.out' })
  gsap.from('.sv-card', { y: 40, opacity: 0, duration: 0.8, delay: 0.4, ease: 'power2.out' })
  gsap.from('#sv-others a', { y: 30, opacity: 0, stagger: 0.1, duration: 0.7, delay: 0.7 })
}
