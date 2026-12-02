const svcSlugs = ['ads-social', 'app-design', 'web-design', '3d-animation']
const wkSlugs = ['roomslider', 'tvarise', 'spreeda']

const flashGo = (url) => {
  const fl = document.createElement('div'); fl.className = 'svc-flash'
  fl.style.cssText = 'position:fixed;inset:0;z-index:99998;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 40%,#fff,rgba(168,85,247,.8) 45%,rgba(5,3,10,.95) 100%)'
  document.body.appendChild(fl)
  fl.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0.5 }, { opacity: 1 }], { duration: 320, fill: 'forwards' })
  setTimeout(() => { location.href = url }, 300)
}

const link = (selector, slugs, base) => {
  document.querySelectorAll(selector).forEach((card, i) => {
    const slug = slugs[i]
    if (!slug) return
    card.style.cursor = 'pointer'
    card.setAttribute('role', 'link')
    card.setAttribute('tabindex', '0')
    const go = () => flashGo(base + slug)
    card.addEventListener('click', go)
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter') go() })
  })
}

link('.svc', svcSlugs, 'service.html?s=')
link('.wk', wkSlugs, 'work.html?w=')
link('.member:not(.join)', ['anand', 'hari'], 'team.html?m=')

addEventListener('pageshow', (e) => {
  if (e.persisted) document.querySelectorAll('.svc-flash').forEach(el => el.remove())
})
