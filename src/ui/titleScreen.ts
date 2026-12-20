import type { TitleRenderer } from '../core/types'
import '../styles/title.css'

// Locations of the star, tree lights and lantern in the village painting.
const lights = [
  [25.6, 9.3], [26.5, 15.1], [20.9, 21], [23.5, 25.6], [29.9, 34],
  [19.2, 43.1], [32.7, 46.6], [25.9, 48.8], [19.8, 59.1], [29.4, 64.6],
  [12.1, 55], [38.2, 71], [18.7, 86.3],
].map(([x, y], i) => `<i style="left:${x}%;top:${y}%;animation-delay:-${i * .78}s"></i>`).join('')

const sprig = `<svg viewBox="0 0 122 28" aria-hidden="true">
  <path d="M1 20Q69 18 110 13" stroke="currentColor" stroke-width="2" fill="none"/>
  <path fill="currentColor" d="M75 16Q63 8 54 9Q62 17 75 16M80 15Q69 24 59 24Q68 15 80 15
    M93 15Q81 3 69 4Q78 14 93 15M96 14Q83 26 73 26Q80 16 96 14M100 14Q92 4 85 2Q86 9 100 14"/>
  <g fill="#ff4351" stroke="#740b22"><circle cx="103" cy="10" r="5"/><circle cx="106" cy="19" r="5"/><circle cx="113" cy="12" r="5"/></g>
  <path fill="#fffad7" d="M36 17q7-1 8-8 1 7 8 8-7 1-8 8-1-7-8-8"/>
</svg>`

const icons = {
  players: '<circle cx="9" cy="8" r="3.6"/><path d="M2 20v-1a7 6 0 0 1 14 0v1zM16 5a3.5 3.5 0 0 1 0 7m2 2q4 1 4 6h-3"/>',
  photos: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.6"/><path d="m4 18 5-5 3 3 4-5 5 5"/>',
  how: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  rules: '<path d="M3 7h5m5 0h8M3 17h10m5 0h3"/><circle cx="10.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
  music: '<path d="M9 17V6l11-3v12M9 10l11-3"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5" fill="currentColor"/><ellipse cx="17" cy="15" rx="3" ry="2.5" fill="currentColor"/>',
  updates: '<path d="M3 10a9.2 9.2 0 0 1 16-4l2 3m0-5v5h-5m5 5A9.2 9.2 0 0 1 5 18l-2-3m0 5v-5h5"/>',
  exit: '<path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/>',
}

const giftLid = `<span class="gift-lid" aria-hidden="true">
  <svg viewBox="0 0 120 56">
    <path fill="#e79526" stroke="#984011" stroke-width="2" d="M52 28 29 49l16-2 4 7 12-25 14 23 4-9 15 3-27-19z"/>
    <path fill="#fac045" stroke="#8b3f10" stroke-width="2" d="M60 23C22-21-8 7 13 26q10 8 47 3 37 4 47-3C128 7 98-21 60 23Z"/>
    <path fill="#b65610" d="M54 25Q14 4 15 20q2 10 39 5m12 0Q106 4 105 20q-2 10-39 5"/>
    <path fill="#fff4b9" d="M54 22Q18-9 12 15q10-15 42 7m12 0q36-31 42-7-10-15-42 7"/>
    <rect x="50" y="16" width="20" height="17" rx="6" fill="#ffc748" stroke="#a74b0c" stroke-width="2"/>
    <path stroke="#fff4b1" stroke-width="4" stroke-linecap="round" d="M55 21h9"/>
  </svg>
</span>`

export const renderTitle: TitleRenderer = (root, model) => {
  const section = document.createElement('section')
  section.className = 'title'
  const { roster, mode, series = 1 } = model.config
  const active = roster.filter(friend => friend.active).length
  const summary = active === 1 ? 'Solo · Classic'
    : `${mode === 'party' ? 'Party Mode' : 'Classic'} · ${series === 1 ? 'Single Game' : series + ' Rounds'}`

  section.innerHTML = `
    <div class="tree-lights" aria-hidden="true">${lights}</div>
    <div class="title-stage">
      <h1>Friendsmas <span>${sprig}Game${sprig}</span></h1>
      <div class="mode-summary">${summary}</div>
      <nav class="menu" aria-label="Main menu"></nav>
    </div>
    <div class="legend">
      <span><kbd>D-Pad</kbd> Move</span><span><kbd class="key-a">A</kbd> Select</span><span><kbd class="key-y">Y</kbd> How to Play</span>
    </div>`

  const menu = section.querySelector('nav')!
  for (const [action, label, count] of [
    ['play', 'Play'], ['players', 'Players', active], ['photos', 'Photos', model.photos.length],
    ['how', 'How to Play'], ['rules', 'Rules'], ['music', 'Music'], ['updates', 'Updates'], ['exit', 'Exit Game'],
  ] as const) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = label
    if (action === 'play') {
      button.className = 'play-wrap'
      button.insertAdjacentHTML('beforeend', giftLid)
    } else {
      if (action === 'exit') button.className = 'exit-game'
      button.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[action]}</svg>`)
      if (count !== undefined) {
        const badge = document.createElement('span')
        badge.textContent = String(count)
        button.append(badge)
      }
    }
    button.addEventListener('click', () => model.action(action))
    menu.append(button)
  }
  root.replaceChildren(section)
}

export function playTitleUnwrap(root: HTMLElement): Promise<void> {
  const title = root.querySelector('.title')
  if (!title || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve()
  title.classList.add('unwrapping')
  return new Promise(resolve => window.setTimeout(resolve, 600))
}
