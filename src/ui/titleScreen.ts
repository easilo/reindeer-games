import type { TitleRenderer } from '../core/types'
import { ornament } from '../core/art'
import '../styles/title.css'

// Each tier uses the same curved garland for its wire, bulbs and hanging ornaments.
function tier(y: number, width: number, index: number): string {
  const count = 8 + index * 4
  const arc = (t: number) => 32 * (1 - t * t)
  const lights = Array.from({ length: count + 1 }, (_, i) => {
    const t = 2 * i / count - 1
    return `<g class="fairy-light" transform="translate(${t * width} ${arc(t)})"
        style="animation-delay:-${(i * 7 + index) % 17 / 10}s">
      <circle r="11" fill="#ffb322" opacity=".24"/>
      <circle r="6" fill="#ffd64a"/><circle r="3.5" fill="#fffde3"/>
    </g>`
  }).join('')
  const balls = Array.from({ length: index + 2 }, (_, i) => {
    const t = (i + .5) * 2 / (index + 2) - 1
    return `<g transform="translate(${t * width} ${arc(t)})">
      <path d="M0 0v11" stroke="#ffda81" stroke-width="2"/>
      <g transform="translate(-21 9) scale(.42)">${ornament.replace('<svg ', '<svg width="100" height="100" ')}</g>
    </g>`
  }).join('')
  return `<g transform="translate(240 ${y})">
    <g transform="scale(${width / 100} 1)">
      <path fill="#063c30" d="M0 -137 Q54 -25 126 49 Q106 67 79 56 Q54 86 27 70 Q0 98 -27 70 Q-54 86 -79 56 Q-106 67 -126 49 Q-54 -25 0 -137"/>
      <path fill="#087252" d="M0 -137 Q54 -25 126 49 Q84 61 63 32 Q34 78 0 51 Q-34 78 -63 32 Q-84 61 -126 49 Q-54 -25 0 -137"/>
      <path fill="#19a270" d="M0 -137 Q44 -44 104 19 Q52 5 34 -29 L47 9 Q9 -14 0 -64 Q-9 -14 -47 9 L-34 -29 Q-52 5 -104 19 Q-44 -44 0 -137"/>
    </g>
    <path d="M-${width} 0 Q0 64 ${width} 0" fill="none" stroke="#ffc755" stroke-width="3"/>
    ${lights}${balls}
  </g>`
}

const tree = `<svg class="title-tree" aria-hidden="true" viewBox="0 0 480 640">
  <ellipse cx="240" cy="603" rx="213" ry="27" fill="#4a0410" opacity=".45"/>
  <path fill="#a62c22" stroke="#ffcf62" stroke-width="5" d="M170 530h140l-14 76H184z"/>
  <path stroke="#ffcf62" stroke-width="9" d="M182 584h116"/>
  ${[55, 98, 139, 182].map((width, i) => tier(195 + i * 97, width, i)).reverse().join('')}
  <g class="tree-star">
    <path fill="#ffbd30" stroke="#fff0a6" stroke-width="3" d="M240 7l15 34 38 3-29 26 9 37-33-20-33 20 9-37-29-26 38-3z"/>
    <path fill="#fff4b1" d="M240 7v54l-53-17 38-3zM240 61l53-17-29 26 9 37zM240 61v26l-33 20z"/>
  </g>
</svg>`

export const renderTitle: TitleRenderer = (root, model) => {
  const section = document.createElement('section')
  section.className = 'title'
  const { roster, mode, series = 1 } = model.config
  const active = roster.filter(friend => friend.active).length
  const summary = active === 1 ? 'Solo · Classic'
    : `${mode === 'party' ? 'Party Mode' : 'Classic'} · ${series === 1 ? 'Single Game' : series + ' Rounds'}`

  section.innerHTML = `
    <div class="title-stage">
      <div class="baubles" aria-hidden="true">${('<i>' + ornament + '</i>').repeat(4)}</div>
      ${tree}
      <div class="title-hero">
        <h1>Friendsmas <span>Game</span></h1>
        <div class="mode-summary">${summary}</div>
        <nav class="menu" aria-label="Main menu"></nav>
      </div>
    </div>
    <div class="legend">
      <span><kbd>D-Pad</kbd> Move</span><span><kbd>A</kbd> Select</span><span><kbd>Y</kbd> How to Play</span>
    </div>`

  const menu = section.querySelector('nav')!
  for (const [action, label] of [
    ['play', 'Play'], ['players', `Players (${active})`], ['photos', `Photos (${model.photos.length})`],
    ['how', 'How to Play'], ['rules', 'Rules'], ['music', 'Music'], ['updates', 'Updates'], ['exit', 'Exit Game'],
  ] as const) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = label
    if (action === 'exit') button.className = 'secondary'
    if (action === 'play') {
      button.className = 'play-wrap'
      button.insertAdjacentHTML('beforeend', '<span class="gift-lid" aria-hidden="true"><i></i></span>')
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
