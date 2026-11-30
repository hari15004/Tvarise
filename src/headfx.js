import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
gsap.registerPlugin(ScrollTrigger)

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const phone = innerWidth <= 768
  const split = (node, out) => {
    [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment()
        n.textContent.split(/(\s+)/).forEach(w => {
          if (!w) return
          if (/^\s+$/.test(w)) { frag.append(' '); return }
          const word = document.createElement('span')
          word.setAttribute('aria-hidden', 'true')
          word.style.cssText = 'display:inline-block;white-space:nowrap'
          ;[...w].forEach(c => {
            const s = document.createElement('span')
            s.textContent = c; s.style.display = 'inline-block'
            word.append(s); out.push(s)
          })
          frag.append(word)
        })
        n.replaceWith(frag)
      } else if (n.nodeType === 1 && n.tagName !== 'BR') split(n, out)
    })
  }
  document.querySelectorAll('h2.reveal').forEach(h => {
    h.setAttribute('aria-label', h.textContent.trim())
    const L = []
    split(h, L)
    gsap.set(L, { opacity: 0, y: 16 })
    gsap.to(L, {
      scrollTrigger: { trigger: h, start: 'top 85%', toggleActions: 'play none play reset' },
      stagger: phone ? 0.025 : 0.04,
      keyframes: [
        { opacity: 1, y: 0, textShadow: '0 0 16px #fff,0 0 30px #a855f7', duration: 0.08 },
        { opacity: 0.15, duration: 0.05 },
        { opacity: 1, textShadow: '0 0 0 rgba(255,255,255,0)', duration: 0.35 }
      ],
      onComplete: () => gsap.set(L, { clearProps: 'all' })
    })
  })
}
