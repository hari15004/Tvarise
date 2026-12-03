import { supabase } from './supabase-client.js'

export async function getSiteContent() {
  if (!supabase) return {}
  const { data, error } = await supabase
    .from('site_content')
    .select('section_key,eyebrow,title,description,cta_text,cta_url,items')
  if (error) throw new Error('Unable to load website content.')
  return Object.fromEntries((data || []).map((row) => [row.section_key, row]))
}

function setText(selector, value) {
  if (typeof value !== 'string' || !value.trim()) return
  const element = document.querySelector(selector)
  if (element) element.textContent = value
}

function setLink(selector, text, url) {
  const link = document.querySelector(selector)
  if (!link) return
  if (typeof text === 'string' && text.trim()) link.textContent = text
  if (typeof url === 'string' && url.trim()) link.href = url
}

function safeCmsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return ''
  if (value.startsWith('#') || value.startsWith('/')) return value
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''
  } catch {
    return ''
  }
}

function renderItems(key, items) {
  if (key === 'services') {
    const grid = document.querySelector('#services .grid')
    const template = grid?.querySelector('.box.svc')
    if (!grid || !template) return
    grid.replaceChildren()
    items.slice(0, 30).forEach((item) => {
      const card = template.cloneNode(true)
      card.classList.remove('reveal')
      const title = card.querySelector('h3')
      const description = card.querySelector('p')
      if (title) title.textContent = item.title || ''
      if (description) description.textContent = item.description || ''
      const url = safeCmsUrl(item.url)
      if (url) card.addEventListener('click', () => { location.assign(url) })
      grid.append(card)
    })
  }

  if (key === 'work') {
    const grid = document.querySelector('#work .work-grid')
    const template = grid?.querySelector('.box.wk')
    if (!grid || !template) return
    grid.replaceChildren()
    items.slice(0, 30).forEach((item, index) => {
      const card = template.cloneNode(true)
      card.className = `box wk wk${(index % 4) + 1} cms-work-card reveal`
      card.querySelector('.wk-info small').textContent = item.eyebrow || item.category || ''
      card.querySelector('.wk-info h3').textContent = item.title || ''
      const url = safeCmsUrl(item.url)
      if (url) {
        card.style.cursor = 'pointer'
        card.addEventListener('click', () => { location.assign(url) })
      }
      grid.append(card)
    })
  }
}

export function applySiteContent(content) {
  const hero = content.hero
  if (hero) {
    setText('#hero .tag', hero.eyebrow)
    setText('#hero h1', hero.title)
    setText('#hero .sub', hero.description)
  }

  const sections = {
    services: '#services',
    work: '#work',
    about: '#about',
    team: '#team',
    contact: '#contact',
  }
  for (const [key, selector] of Object.entries(sections)) {
    const entry = content[key]
    if (!entry) continue
    setText(`${selector} .eyebrow`, entry.eyebrow)
    setText(`${selector} h2`, entry.title)
    setText(`${selector} .intro`, entry.description)
  }

  for (const [key, entry] of Object.entries(content)) {
    if (!entry?.items) continue
    const items = entry.items.filter((item) => item && typeof item === 'object')
    if (!items.length) continue

    renderItems(key, items)
  }

  const footer = content.footer
  if (footer) {
    setText('#footer .f-brand b', footer.title)
    setText('#footer .f-brand span', footer.description)
  }

  for (const [key, entry] of Object.entries(content)) {
    if (entry?.cta_text || entry?.cta_url) {
      const mapping = {
        services: '#services > .more',
        work: '#work .work-more .more',
        about: '#about .about-text .more',
        contact: '#contact button[type="submit"]',
      }
      setLink(mapping[key], entry.cta_text, entry.cta_url)
    }
  }
}
