const nav = document.querySelector('nav')

if (nav) {
  const bar = document.createElement('div')
  bar.className = 'nav-prog'
  nav.appendChild(bar)

  const menu = document.getElementById('mmenu')
  let ticking = false
  let lastY = scrollY

  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight
    const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0
    nav.style.setProperty('--sp', p.toFixed(4))

    // scroll down = nav chhup jaye, scroll up = wapas aa jaye
    const y = scrollY
    const dy = y - lastY
    const menuOpen = menu && menu.classList.contains('open')
    if (y < 80 || menuOpen) nav.classList.remove('nav-hide')
    else if (dy > 6) nav.classList.add('nav-hide')
    else if (dy < -6) nav.classList.remove('nav-hide')
    if (Math.abs(dy) > 6 || y < 80) lastY = y

    ticking = false
  }
  addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update) }
  }, { passive: true })
  addEventListener('resize', update)
  update()
}
