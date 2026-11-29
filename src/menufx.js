const burger = document.getElementById('burger')
const menu = document.getElementById('mmenu')

if (burger && menu) {
  const setOpen = (open) => {
    burger.classList.toggle('open', open)
    menu.classList.toggle('open', open)
    burger.setAttribute('aria-expanded', String(open))
    document.body.style.overflow = open ? 'hidden' : ''
  }

  burger.addEventListener('click', () => setOpen(!menu.classList.contains('open')))
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)))
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false) })
  window.addEventListener('resize', () => { if (window.innerWidth > 768) setOpen(false) })
}