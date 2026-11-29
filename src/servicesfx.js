const cards = document.querySelectorAll('#services .svc')

cards.forEach(card => {
  // card ka sab kuch ek andar ke layer me, tilt isi par hoga
  const inner = document.createElement('div')
  inner.className = 'svc-in'
  while (card.firstChild) inner.appendChild(card.firstChild)
  const glare = document.createElement('i')
  glare.className = 'glare'
  inner.appendChild(glare)
  card.appendChild(inner)

  function tilt(e) {
    const r = card.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    card.style.setProperty('--ry', (x - 0.5) * 24 + 'deg')
    card.style.setProperty('--rx', -(y - 0.5) * 24 + 'deg')
    card.style.setProperty('--mx', x * 100 + '%')
    card.style.setProperty('--my', y * 100 + '%')
  }

  function sparks() {
    for (let i = 0; i < (innerWidth <= 768 ? 4 : 10); i++) {
      const s = document.createElement('span')
      s.className = 'spark'
      s.style.left = 10 + Math.random() * 80 + '%'
      s.style.setProperty('--dx', (Math.random() - 0.5) * 60 + 'px')
      s.style.setProperty('--dur', 0.8 + Math.random() * 0.8 + 's')
      s.style.animationDelay = Math.random() * 0.3 + 's'
      inner.appendChild(s)
      setTimeout(() => s.remove(), 1700)
    }
  }

  function reset() {
    card.classList.remove('on')
    card.style.setProperty('--rx', '0deg')
    card.style.setProperty('--ry', '0deg')
  }

  card.addEventListener('pointerenter', e => { card.classList.add('on'); tilt(e); sparks() })
  card.addEventListener('pointerdown', e => { card.classList.add('on'); tilt(e) })
  card.addEventListener('pointermove', tilt)
  card.addEventListener('pointerleave', reset)
  card.addEventListener('pointercancel', reset)
})