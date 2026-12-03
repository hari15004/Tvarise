import { getTeamProfiles } from './team-content.js'

const status = document.getElementById('team-data-status')
const teamRow = document.querySelector('.team-row')
const joinCard = teamRow?.querySelector('.join')

function makeDefaultAvatar() {
  const namespace = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(namespace, 'svg')
  svg.setAttribute('viewBox', '0 0 60 60')
  svg.setAttribute('fill', '#a78bd6')
  const head = document.createElementNS(namespace, 'circle')
  head.setAttribute('cx', '30')
  head.setAttribute('cy', '22')
  head.setAttribute('r', '11')
  const body = document.createElementNS(namespace, 'path')
  body.setAttribute('d', 'M8 58Q10 38 30 38Q50 38 52 58Z')
  svg.append(head, body)
  return svg
}

getTeamProfiles().then((profiles) => {
  if (!teamRow) return

  for (const [slug, profile] of Object.entries(profiles)) {
    let card = [...teamRow.querySelectorAll('[data-member]')]
      .find((item) => item.dataset.member === slug)
    if (!card) {
      card = document.createElement('a')
      card.className = 'member'
      card.href = `team.html?m=${encodeURIComponent(slug)}`
      card.dataset.member = slug
      const avatar = document.createElement('div')
      avatar.className = 'avatar'
      avatar.append(makeDefaultAvatar())
      const name = document.createElement('h3')
      const role = document.createElement('p')
      card.append(avatar, name, role)
      teamRow.insertBefore(card, joinCard)
    }

    card.querySelector('h3').textContent = profile.name
    card.querySelector('p').textContent = profile.role

    if (profile.photo) {
      const image = document.createElement('img')
      image.src = profile.photo
      image.alt = profile.name
      image.loading = 'lazy'
      image.decoding = 'async'
      image.style.cssText = 'width:100%;height:100%;object-fit:cover'
      card.querySelector('.avatar').replaceChildren(image)
    }
  }
}).catch((error) => {
  console.error('Unable to load public visionary profiles.')
  if (status) status.textContent = 'Some team details could not be refreshed.'
})
