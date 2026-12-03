import gsap from 'gsap'

const link = document.querySelector('.f-top')
if (link) {
  const phone = window.innerWidth <= 768
  link.addEventListener('click', (e) => {
    e.preventDefault()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.scrollTo({ top: 0, behavior: 'auto' })
      return
    }
    if (document.getElementById('lift-fx')) return

    const ov = document.createElement('div')
    ov.id = 'lift-fx'
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;pointer-events:none;overflow:hidden;opacity:0;background:radial-gradient(ellipse at 50% 50%,rgba(230,179,74,.18),rgba(5,3,10,.5) 70%)'
    document.body.appendChild(ov)

    const W = window.innerWidth, H = window.innerHeight
    const n = phone ? 30 : 70
    for (let i = 0; i < n; i++) {
      const fromLeft = i % 2 === 0
      const s = document.createElement('i')
      const len = 14 + Math.random() * 22
      const th = 2 + Math.random() * 2
      const y0 = Math.random() * H
      s.style.cssText = `position:absolute;left:${fromLeft ? -40 : W + 40}px;top:${y0}px;width:${len}px;height:${th}px;border-radius:50%;background:${Math.random() > .5 ? '#e6b34a' : '#fff'};box-shadow:0 0 10px #e6b34a,0 0 18px #a855f7;transform:rotate(${fromLeft ? 20 : -20}deg)`
      ov.appendChild(s)
      gsap.to(s, {
        x: (fromLeft ? 1 : -1) * (W * (.5 + Math.random() * .6)),
        y: 60 + Math.random() * 160,
        duration: .5 + Math.random() * .6,
        delay: Math.random() * .25,
        ease: 'power1.in',
        repeat: 2,
        repeatDelay: 0
      })
    }

    const total = 1.1
    const tl = gsap.timeline({ onComplete: () => ov.remove() })
    tl.to(ov, { opacity: 1, duration: .15 })
      .add(() => { window.scrollTo({ top: 0, behavior: 'smooth' }) }, 0)
      .to(ov, { backdropFilter: 'blur(14px)', webkitBackdropFilter: 'blur(14px)', duration: total * .45, ease: 'sine.out' }, .15)
      .to(ov, { backdropFilter: 'blur(0px)', webkitBackdropFilter: 'blur(0px)', duration: .12, ease: 'none' }, total)
      .to(ov, { opacity: 0, duration: .12 }, total)
  })
}