const nav = document.querySelector('nav')

if (nav) {
  const bar = document.createElement('div')
  bar.className = 'nav-prog'
  nav.appendChild(bar)

  let ticking = false
  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight
    const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0
    nav.style.setProperty('--sp', p.toFixed(4))
    ticking = false
  }
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update) }
  }, { passive: true })
  addEventListener('resize', update)
  update()
}
