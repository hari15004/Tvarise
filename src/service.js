import './menufx.js'
import './navfx.js'
import './footerfx.js'
import './style.css'
import gsap from 'gsap'
import { SERVICES } from './services-data.js'

const slug = new URLSearchParams(location.search).get('s')
const d = SERVICES[slug]

if (!d) {
  location.replace('index.html#services')
} else {
  const $ = (id) => document.getElementById(id)
  document.title = d.title + ' - Tvarise'
  $('sv-title').textContent = d.title
  $('sv-tag').textContent = d.tag
  $('sv-desc').textContent = d.desc
  $('sv-points').innerHTML = d.points.map(p => `<li>${p}</li>`).join('')
  $('sv-steps').innerHTML = d.steps.map(s => `<li><span>${s}</span></li>`).join('')
  $('sv-others').innerHTML = Object.entries(SERVICES)
    .filter(([k]) => k !== slug)
    .map(([k, v]) => `<a href="service.html?s=${k}"><b>${v.title}</b><small>${v.tag}</small></a>`)
    .join('')

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.from('.sv-hero > *', { y: 30, opacity: 0, stagger: 0.1, duration: 0.8, ease: 'power2.out' })
    gsap.from('.sv-card', { y: 40, opacity: 0, stagger: 0.15, duration: 0.8, delay: 0.4, ease: 'power2.out' })
    gsap.from('#sv-others a', { y: 30, opacity: 0, stagger: 0.1, duration: 0.7, delay: 0.7 })
  }
}
