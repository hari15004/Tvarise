import './menufx.js'
import './navfx.js'
import './footerfx.js'
import './style.css'
import gsap from 'gsap'
import { TEAM } from './team-data.js'
import { getTeamProfiles } from './team-content.js'
import { WORKS } from './work-data.js'

const slug = new URLSearchParams(location.search).get('m')
const ICON = '<svg viewBox="0 0 60 60" fill="#a78bd6"><circle cx="30" cy="22" r="11"/><path d="M8 58Q10 38 30 38Q50 38 52 58Z"/></svg>'
const ICONS = {
  instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>',
  github: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.62 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>',
}

function staticSvg(markup) {
  const template = document.createElement('template')
  template.innerHTML = markup
  return template.content.firstElementChild
}

function safeExternalUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return ''
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''
  } catch {
    return ''
  }
}

function renderSocialLinks(container, social = {}) {
  container.replaceChildren()
  for (const key of ['instagram', 'github', 'x']) {
    const href = safeExternalUrl(social[key])
    if (!href) continue
    const link = document.createElement('a')
    link.href = href
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.setAttribute('aria-label', key)
    link.append(staticSvg(ICONS[key]))
    container.append(link)
  }
  const portfolio = safeExternalUrl(social.portfolio)
  if (portfolio) {
    const link = document.createElement('a')
    link.href = portfolio
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.textContent = 'Personal portfolio'
    container.append(link)
  }
}

function renderSkills(list, profile) {
  list.replaceChildren()
  const skills = Array.isArray(profile.skills) ? profile.skills.slice(0, 20) : []
  skills.forEach((skill, index) => {
    const item = document.createElement('li')
    item.append(document.createTextNode(String(skill)))
    const bar = document.createElement('span')
    bar.className = 'tm-bar'
    const fill = document.createElement('i')
    const level = Number(profile.levels?.[index] ?? 70)
    fill.style.setProperty('--w', `${Math.max(0, Math.min(100, Number.isFinite(level) ? level : 70))}%`)
    bar.append(fill)
    item.append(bar)
    list.append(item)
  })
}

function renderStats(container, stats) {
  container.replaceChildren()
  for (const stat of Array.isArray(stats) ? stats.slice(0, 10) : []) {
    const wrapper = document.createElement('div')
    const value = document.createElement('b')
    const amount = Number(stat.n)
    const suffix = String(stat.s || '').slice(0, 8)
    value.textContent = `0${suffix}`
    value.dataset.n = String(Number.isFinite(amount) ? amount : 0)
    value.dataset.s = suffix
    const label = document.createElement('span')
    label.textContent = String(stat.l || '')
    wrapper.append(value, label)
    container.append(wrapper)
  }

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    container.querySelectorAll('b').forEach((element) => {
      const counter = { value: 0 }
      gsap.to(counter, {
        value: Number(element.dataset.n),
        duration: 1.6,
        delay: 0.6,
        ease: 'power2.out',
        onUpdate: () => { element.textContent = `${Math.round(counter.value)}${element.dataset.s}` },
      })
    })
  }
}

function renderOrbit(container, learned) {
  container.replaceChildren()
  const colors = {
    'Node.js': '#68a063',
    'Next.js': '#ffffff',
    React: '#61dafb',
    MongoDB: '#47a248',
    Express: '#cfcfcf',
    Tailwind: '#38bdf8',
    GSAP: '#88ce02',
    'Three.js': '#ffffff',
  }
  const tilt = document.createElement('div')
  tilt.className = 'so-tilt'
  tilt.append(
    Object.assign(document.createElement('div'), { className: 'so-rg a' }),
    Object.assign(document.createElement('div'), { className: 'so-rg b' }),
    Object.assign(document.createElement('div'), { className: 'so-core' }),
  )

  const addRing = (items, kind, duration) => {
    items.forEach((label, index) => {
      const orbit = document.createElement('div')
      orbit.className = `so-it ${kind}`
      orbit.style.setProperty('--d', `${-(duration / items.length) * index}s`)
      orbit.style.setProperty('--t', `${duration}s`)
      orbit.style.setProperty('--r', kind === 'in' ? 'var(--ri)' : 'var(--ro)')
      const card = document.createElement('div')
      card.className = 'so-card'
      card.style.setProperty('--c', colors[label] || '#e6b34a')
      const dot = document.createElement('i')
      const text = document.createElement('span')
      text.textContent = String(label)
      card.append(dot, text)
      orbit.append(card)
      tilt.append(orbit)
    })
  }

  const learnedItems = Array.isArray(learned) ? learned.slice(0, 8) : []
  if (!learnedItems.length) return
  addRing(learnedItems.slice(0, 3), 'in', 20)
  addRing(learnedItems.slice(3), 'out', 32)
  container.append(tilt)
}

function renderLinks(container, entries, lookup, file, queryKey) {
  container.replaceChildren()
  for (const key of entries) {
    const item = lookup[key]
    if (!item) continue
    const link = document.createElement('a')
    link.href = `${file}?${queryKey}=${encodeURIComponent(key)}`
    const title = document.createElement('b')
    title.textContent = item.name || item.title
    const detail = document.createElement('small')
    detail.textContent = item.role || item.tag || ''
    link.append(title, detail)
    container.append(link)
  }
}

function renderExternalProjectLinks(container, entries) {
  for (const project of Array.isArray(entries) ? entries.slice(0, 20) : []) {
    const href = safeExternalUrl(project?.url)
    const title = typeof project?.title === 'string' ? project.title.trim().slice(0, 100) : ''
    if (!href || !title) continue

    const link = document.createElement('a')
    link.href = href
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    const heading = document.createElement('b')
    heading.textContent = title
    const detail = document.createElement('small')
    detail.textContent = 'External project'
    link.append(heading, detail)
    container.append(link)
  }
}

const status = document.getElementById('team-data-status')
let profiles = TEAM
try {
  profiles = await getTeamProfiles()
} catch (error) {
  console.error('Unable to load public visionary profiles.')
  if (status) status.textContent = 'Some team details could not be refreshed.'
}

const profile = profiles[slug]
if (!profile) {
  location.replace('index.html#team')
} else {
  const $ = (id) => document.getElementById(id)
  document.title = `${profile.name} - Tvarise`
  const photo = $('tm-photo')
  if (profile.photo) {
    const image = document.createElement('img')
    image.src = profile.photo
    image.alt = profile.name
    image.style.cssText = 'width:100%;height:100%;object-fit:cover'
    photo.replaceChildren(image)
  } else {
    photo.replaceChildren(staticSvg(ICON))
  }
  $('sv-title').textContent = profile.name
  $('sv-tag').textContent = profile.role
  $('sv-desc').textContent = profile.bio
  $('tm-quote').textContent = profile.quote ? `“${profile.quote}”` : ''
  renderSkills($('sv-points'), profile)
  renderStats($('tm-stats'), profile.stats)
  renderSocialLinks($('tm-social'), profile.social)
  renderSocialLinks($('tm-fsocial'), {})

  const projects = (Array.isArray(profile.projects) ? profile.projects : [])
    .filter((key) => WORKS[key])
  const projectLinks = Array.isArray(profile.projectLinks) ? profile.projectLinks : []
  if (projects.length || projectLinks.length) {
    $('tm-pw').style.display = ''
    renderLinks($('tm-projects'), projects, WORKS, 'work.html', 'w')
    renderExternalProjectLinks($('tm-projects'), projectLinks)
  }

  if (profile.learned?.length) {
    $('tm-ow').style.display = ''
    renderOrbit($('tm-orbit'), profile.learned)
  }

  const others = Object.keys(profiles).filter((key) => key !== slug).slice(0, 2)
  renderLinks($('sv-others'), others, profiles, 'team.html', 'm')

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.from('.sv-hero > *', { y: 30, opacity: 0, stagger: 0.1, duration: 0.8, ease: 'power2.out' })
    gsap.from('.sv-card', { y: 40, opacity: 0, duration: 0.8, delay: 0.4, ease: 'power2.out' })
    gsap.from('#sv-others a', { y: 30, opacity: 0, stagger: 0.1, duration: 0.7, delay: 0.7 })
  }
}
