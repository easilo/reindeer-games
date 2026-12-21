import '../styles/reveal.css'
import { gift, grinch, samples, santa } from '../core/art'
import { createPortrait } from './portraits'
import type { Card, FeedbackRenderer, PlayerProfile, ZoomRenderer } from '../core/types'

const reveals = new WeakMap<HTMLElement, { deck: Card[]; key: string; zoom: HTMLElement }>()
const headings = { santa: 'Santa Match!', grinch: 'Grinch Match!', gift: 'Mystery Present!' }
const toastTimers = new WeakMap<HTMLElement, number>()

function appendCardVisual(container: HTMLElement, card: Card, index: number): void {
  if (card.img) {
    const img = document.createElement('img')
    img.onload = () => {
      if (img.naturalHeight) container.style.setProperty('--photo-ratio', String(img.naturalWidth / img.naturalHeight))
    }
    img.src = card.img
    img.alt = `Card ${index + 1}`
    img.draggable = false
    container.appendChild(img)
    return
  }
  const wrapper = document.createElement('div')
  if (card.id === 'santa') {
    wrapper.innerHTML = santa
  } else if (card.id === 'grinch') {
    wrapper.innerHTML = grinch
  } else if (card.id === 'gift') {
    wrapper.innerHTML = gift
  } else {
    const idx = ((card.id % samples.length) + samples.length) % samples.length
    wrapper.innerHTML = samples[idx] ?? ''
  }
  const svg = wrapper.firstElementChild
  if (svg) container.appendChild(svg)
}

export const renderZoom: ZoomRenderer = (root, game) => {
  if (game.phase !== 'zoom' || game.open.length < 2) {
    root.replaceChildren()
    return
  }

  const idxA = game.open[0]
  const idxB = game.open[1]
  const cardA = game.deck[idxA]
  const cardB = game.deck[idxB]
  if (!cardA || !cardB) {
    root.replaceChildren()
    return
  }

  const isMatch = cardA.id === cardB.id
  const special = isMatch && typeof cardA.id === 'string' ? cardA.id : undefined
  const player = game.profiles?.[game.cur]?.name ?? game.players[game.cur]
  const key = JSON.stringify([idxA, idxB, game.deckRevision, player])
  const previous = reveals.get(root)
  if (previous?.deck === game.deck && previous.key === key && root.firstChild === previous.zoom) return
  const zoom = document.createElement('div')
  reveals.set(root, { deck: game.deck, key, zoom })
  zoom.className = isMatch ? 'zoom match' : 'zoom'

  if (special) zoom.classList.add(`special-${special}`)
  const heading = document.createElement('h2')
  heading.textContent = special ? headings[special] : isMatch ? 'Match!' : 'No match'

  const pair = document.createElement('div')
  pair.className = 'pair'

  for (const [card, idx] of [
    [cardA, idxA],
    [cardB, idxB],
  ] as const) {
    const polaroid = document.createElement('div')
    polaroid.className = 'polaroid'
    appendCardVisual(polaroid, card, idx)
    const badge = document.createElement('b')
    badge.textContent = isMatch ? player : String(idx + 1)
    polaroid.appendChild(badge)
    pair.appendChild(polaroid)
  }

  zoom.append(heading, pair)
  root.replaceChildren(zoom)
}

export function spawnScoreDelta(playerIndex: number, text: string): void {
  const pills = document.querySelectorAll('.hud .scores .player')
  const pill = pills[playerIndex]
  if (!pill) return
  const delta = document.createElement('span')
  delta.className = text.startsWith('-') ? 'delta neg' : 'delta pos'
  delta.textContent = text
  pill.appendChild(delta)
  window.setTimeout(() => delta.remove(), 2200)
}

export const showFeedback: FeedbackRenderer = (root, feedback) => {
  const prev = toastTimers.get(root)
  if (prev !== undefined) window.clearTimeout(prev)

  root.replaceChildren()
  root.classList.remove('santa', 'grinch', 'gift')
  if (feedback.special) root.classList.add(feedback.special)

  const strong = document.createElement('strong')
  strong.textContent = feedback.title

  const small = document.createElement('small')
  small.textContent = feedback.detail

  root.append(strong, small)
  root.hidden = false
  if (feedback.special === 'santa' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (let i = 0; i < 24; i++) {
      const spark = document.createElement('i')
      const angle = i * Math.PI / 12
      spark.textContent = '✦'
      spark.setAttribute('aria-hidden', 'true')
      spark.style.position = 'absolute'
      spark.style.color = 'var(--gold)'
      spark.style.top = '40%'
      root.append(spark)
      spark.animate([
        { transform: 'scale(0.3)', opacity: 1 },
        { transform: `translate(${Math.cos(angle) * 23}rem, ${Math.sin(angle) * 9}rem) scale(1.8)`, opacity: 0 },
      ], { duration: 950 + i % 4 * 90, easing: 'ease-out' }).onfinish = () => spark.remove()
    }
  }

  if (
    feedback.special === 'grinch' &&
    feedback.stolen !== undefined &&
    feedback.stolen > 0 &&
    feedback.victim !== undefined
  ) {
    spawnScoreDelta(feedback.victim, `-${feedback.stolen}`)
    spawnScoreDelta(feedback.actor, `+${feedback.stolen}`)
  }

  const { delta, victim, beneficiary } = feedback
  if (delta !== undefined && delta < 0 && victim !== undefined) spawnScoreDelta(victim, String(delta))
  if (delta !== undefined && delta > 0 && beneficiary !== undefined) spawnScoreDelta(beneficiary, `+${delta}`)

  const timer = window.setTimeout(() => {
    root.hidden = true
    root.classList.remove('santa', 'grinch', 'gift')
    toastTimers.delete(root)
  }, 1800)
  toastTimers.set(root, timer)
}

const controllerSvg =
  '<svg class="pass-pad" viewBox="0 0 64 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
  '<path d="M18 8h28c7 0 13 6 14 14l1 8c.6 4.4-2.8 8-7 7-3.4-.8-5.6-3.2-7.8-6H17.8c-2.2 2.8-4.4 5.2-7.8 6-4.2 1-7.6-2.6-7-7l1-8C5 14 11 8 18 8Z" fill="#FFF9EE" fill-opacity="0.16" stroke="#FFD15C" stroke-width="2.6"/>' +
  '<path d="M18 16v8M14 20h8" stroke="#FFD15C" stroke-width="2.6" stroke-linecap="round"/>' +
  '<circle cx="44" cy="18" r="2.2" fill="#FFD15C"/>' +
  '<circle cx="49" cy="22" r="2.2" fill="#FFF9EE"/>' +
  '<circle cx="39" cy="22" r="2.2" fill="#FFF9EE"/>' +
  '<circle cx="44" cy="26" r="2.2" fill="#FFD15C"/>' +
  '</svg>'

export function hideTurnBanner(root: HTMLElement): void {
  root.hidden = true
  root.classList.remove('active')
  root.replaceChildren()
}

export function showTurnBanner(
  root: HTMLElement,
  profile: PlayerProfile,
  reason: string,
  isFirst: boolean,
  confirm: () => void,
): void {
  hideTurnBanner(root)
  root.style.setProperty('--color', profile.color)

  const card = document.createElement('div')
  card.className = 'turn-banner-card'

  const portrait = createPortrait(profile, { size: 'lg', bauble: true })

  const copy = document.createElement('div')
  copy.className = 'turn-banner-copy'

  const eyebrow = document.createElement('span')
  eyebrow.className = 'turn-banner-eyebrow'
  eyebrow.id = 'turn-reason'
  eyebrow.textContent = reason || (isFirst ? 'Santa picked first up' : 'Turn complete')

  const headline = document.createElement('strong')
  headline.id = 'turn-player'
  headline.textContent = isFirst ? `${profile.name} Goes First!` : `${profile.name} is up!`

  const sub = document.createElement('small')
  sub.innerHTML = `${controllerSvg}<span>${isFirst ? 'Grab the controller' : 'Pass the controller'}</span>`

  const ready = document.createElement('button')
  ready.type = 'button'
  ready.className = 'turn-ready'
  ready.innerHTML = '<kbd>A</kbd> Start Turn'
  ready.onclick = confirm
  copy.append(eyebrow, headline, sub, ready)
  card.append(portrait, copy)
  root.replaceChildren(card)
  root.hidden = false
  root.classList.add('active')
}
