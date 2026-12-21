import { createPortrait } from './portraits'
import { gift, grinch, samples, santa } from '../core/art'
import { playerColor } from '../core/types'
import type { BoardRenderer, Card, GameState } from '../core/types'

interface PlayerPillDom {
  el: HTMLDivElement
  playerProfileKey: string
  multiplier: HTMLSpanElement
  scoreEl: HTMLSpanElement
}

interface BoardDom {
  capToast: HTMLDivElement
  view: HTMLDivElement
  scoresEl: HTMLDivElement
  messageEl: HTMLDivElement
  streakEl: HTMLDivElement
  streakPips: HTMLElement[]
  clockEl: HTMLDivElement
  fillEl: HTMLDivElement
  secondsEl: HTMLSpanElement
  gridAreaEl: HTMLElement
  gridEl: HTMLDivElement
  cards: HTMLButtonElement[]
  pills: PlayerPillDom[]
  roundEl: HTMLSpanElement
  progressEl: HTMLSpanElement
  deckRevision?: number
  contentKeys: string[]
  deck?: Card[]
  onFlip: (index: number) => void
  onPause: () => void
  observer: ResizeObserver
}

const boards = new WeakMap<HTMLElement, BoardDom>()

function renderCardFront(front: HTMLElement, card: Card, index: number): void {
  front.replaceChildren()
  if (card.img) {
    const img = document.createElement('img')
    img.src = card.img
    img.alt = `Card ${index + 1}`
    img.draggable = false
    front.appendChild(img)
    return
  }
  if (typeof card.id === 'string') {
    // Special SVGs include printed names. Keep those text nodes outside the board DOM.
    const art = { santa, grinch, gift }[card.id]
    const image = document.createElement('img')
    image.alt = ''
    image.draggable = false
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(art)
    front.append(image)
    return
  }
  const idx = ((card.id % samples.length) + samples.length) % samples.length
  front.innerHTML = samples[idx] ?? ''
}

export interface GridLayout {
  cols: number
  rows: number
  cardWidth: number
  gap: number
}

export function computeGridLayout(count: number, width: number, height: number): GridLayout | null {
  if (count <= 0 || width <= 0 || height <= 0) return null
  const gap = Math.max(2, Math.min(16, Math.floor(Math.min(width, height) * 0.014),
    Math.floor(Math.sqrt(width * height / count) / 6)))

  // Keep rows full when possible. Eight, ten and fourteen cards need a short
  // final row to avoid a two-row strip, so center those cards in the grid.
  const minSide = count >= 8 ? 3 : count >= 4 ? 2 : 1
  let best: GridLayout | null = null
  let bestStretch = Infinity
  for (let cols = minSide; cols <= count; cols++) {
    const rows = Math.ceil(count / cols)
    if (rows < minSide) break
    const maxW = (width - gap * (cols - 1)) / cols
    const maxH = (height - gap * (rows - 1)) / rows
    const cardWidth = Math.max(1, Math.floor(Math.min(maxW, maxH * 0.75)))

    // Prefer the largest photos within a 2:1 grid. If no full grid fits
    // that shape, choose the least elongated one.
    const full = cols * rows === count
    const stretch = Math.max(2, cols / rows, rows / cols)
    if (best) {
      const bestFull = best.cols * best.rows === count
      if (bestFull && !full) continue
      if (bestFull === full) {
        if (stretch > bestStretch) continue
        if (stretch === bestStretch && cardWidth <= best.cardWidth) continue
      }
    }
    best = { cols, rows, cardWidth, gap }
    bestStretch = stretch
  }
  return best
}

function layoutGrid(gridAreaEl: HTMLElement, gridEl: HTMLElement, count: number): void {
  const layout = computeGridLayout(count, gridAreaEl.clientWidth - 40, gridAreaEl.clientHeight - 40)
  if (!layout) return
  gridEl.classList.toggle('dense', layout.cardWidth < 105 || count >= 40)
  gridEl.style.setProperty('--cols', String(layout.cols))
  gridEl.style.setProperty('--card-width', `${layout.cardWidth}px`)
  gridEl.style.width = `${layout.cols * layout.cardWidth + (layout.cols - 1) * layout.gap}px`
  gridEl.style.gap = `${layout.gap}px`
}

function buildBoard(root: HTMLElement, flip: (index: number) => void, pause: () => void): BoardDom {
  root.replaceChildren()

  const view = document.createElement('div')
  view.className = 'board-view'

  const hud = document.createElement('header')
  hud.className = 'hud'

  const scoresEl = document.createElement('div')
  scoresEl.className = 'scores'

  const messageEl = document.createElement('div')
  messageEl.className = 'message'
  messageEl.setAttribute('aria-live', 'polite')

  const streakEl = document.createElement('div')
  streakEl.className = 'streak'
  streakEl.setAttribute('aria-label', 'Streak')
  const streakPips: HTMLElement[] = []
  for (let i = 0; i < 3; i++) {
    const pip = document.createElement('i')
    pip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3.2 6.5 7.2 1-5.2 5.1 1.2 7.1-6.4-3.3-6.4 3.3 1.2-7.1-5.2-5.1 7.2-1Z"/></svg>'
    streakPips.push(pip)
    streakEl.appendChild(pip)
  }

  const clockEl = document.createElement('div')
  clockEl.className = 'clock'
  const trackEl = document.createElement('div')
  trackEl.className = 'track'
  const fillEl = document.createElement('div')
  fillEl.className = 'fill'
  trackEl.appendChild(fillEl)
  const secondsEl = document.createElement('span')
  secondsEl.className = 'seconds'
  clockEl.append(trackEl, secondsEl)

  const indicators = document.createElement('div')
  indicators.append(streakEl, clockEl)
  const center = document.createElement('div')
  center.className = 'hud-center'
  const roundEl = document.createElement('span')
  roundEl.className = 'round-badge'
  const progressEl = document.createElement('span')
  progressEl.className = 'pair-progress'
  const status = document.createElement('div')
  status.className = 'board-status'
  status.append(roundEl, progressEl)
  center.append(status, messageEl)
  hud.append(scoresEl, center, indicators)

  const gridAreaEl = document.createElement('section')
  gridAreaEl.className = 'grid-area'
  const gridEl = document.createElement('div')
  gridEl.className = 'grid'
  gridAreaEl.appendChild(gridEl)

  const pauseBtn = document.createElement('button')
  pauseBtn.type = 'button'
  pauseBtn.className = 'secondary board-pause'
  pauseBtn.setAttribute('aria-label', 'Pause game')
  pauseBtn.title = 'Pause game (Start or P)'
  pauseBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 4h5v16H5zm9 0h5v16h-5z"/></svg>'
  indicators.append(pauseBtn)

  // Keep the cap notice independent of simultaneous gift and steal feedback.
  const capToast = document.createElement('div')
  capToast.className = 'cap-toast'
  capToast.setAttribute('role', 'status')
  capToast.hidden = true
  capToast.innerHTML = '<strong>3 in a Row!</strong><span>Streak maxed — pass the controller next</span>'
  view.append(hud, gridAreaEl, capToast)
  root.appendChild(view)

  const dom: BoardDom = {
    capToast,
    view,
    scoresEl,
    messageEl,
    streakEl,
    streakPips,
    clockEl,
    fillEl,
    secondsEl,
    gridAreaEl,
    gridEl,
    cards: [],
    pills: [],
    roundEl,
    progressEl,
    contentKeys: [],
    onFlip: flip,
    onPause: pause,
    observer: new ResizeObserver(() => {
      layoutGrid(gridAreaEl, gridEl, dom.cards.length)
    }),
  }

  pauseBtn.addEventListener('click', () => dom.onPause())
  dom.observer.observe(gridAreaEl)
  boards.set(root, dom)
  return dom
}

function updateHud(dom: BoardDom, game: GameState): void {
  while (dom.pills.length > game.players.length) dom.pills.pop()?.el.remove()
  game.players.forEach((name, i) => {
    const profile = game.profiles?.[i] ?? { name, color: playerColor(i), id: String(i), avatarUrl: undefined }
    const playerProfileKey = JSON.stringify([profile.id, profile.name, profile.avatarUrl, profile.color])
    let pill = dom.pills[i]
    if (pill?.playerProfileKey !== playerProfileKey) {
      const el = document.createElement('div')
      el.className = 'player'
      el.style.setProperty('--color', profile.color)
      const nameEl = document.createElement('span')
      nameEl.className = 'name'
      nameEl.textContent = profile.name
      const scoreEl = document.createElement('span')
      scoreEl.className = 'score'
      const multiplier = document.createElement('span')
      multiplier.className = 'multiplier'
      el.append(createPortrait(profile, { size: 'sm', bauble: true }), nameEl, scoreEl, multiplier)
      if (pill) pill.el.replaceWith(el)
      else dom.scoresEl.append(el)
      pill = dom.pills[i] = { el, scoreEl, multiplier, playerProfileKey }
    }
    pill.el.classList.toggle('active', i === game.cur)
    // Keep the opening order visible without changing score and portrait indices.
    if (game.phase === 'peek') pill.el.style.order = String(i === game.cur ? 0 : game.bag.indexOf(i) + 1)
    const score = String(game.scores[i] ?? 0)
    if (pill.scoreEl.textContent !== score) pill.scoreEl.textContent = score
    const factor = game.multipliers?.[i] ?? 1
    pill.multiplier.hidden = factor <= 1
    const label = `\u00d7${factor > 1 ? factor : 2}`
    if (pill.multiplier.textContent !== label) pill.multiplier.textContent = label
  })

  const round = game.round && game.seriesLength && game.seriesLength > 1
    ? `Round ${game.round} / ${game.seriesLength}` : ''
  dom.roundEl.hidden = !round
  if (dom.roundEl.textContent !== round) dom.roundEl.textContent = round
  const progress = `${game.found} / ${game.deck.length / 2} pairs`
  if (dom.progressEl.textContent !== progress) {
    dom.progressEl.textContent = progress
    dom.progressEl.style.setProperty('--completion', (200 * game.found / game.deck.length) + '%')
  }
  if (dom.messageEl.textContent !== game.message) dom.messageEl.textContent = game.message

  const isSolo = game.players.length <= 1
  dom.streakEl.hidden = isSolo
  dom.streakEl.setAttribute('aria-label', `Streak: ${game.streak} of 3`)
  const capped = !game.paused && game.phase === 'cap'
  dom.streakEl.classList.toggle('streak-maxed', capped)
  dom.capToast.hidden = !capped
  dom.view.classList.toggle('clock-urgent',
    !game.paused && game.phase === 'turn' && game.timer > 0 && game.remaining < 5000)
  dom.streakPips.forEach((pip, idx) => {
    pip.classList.toggle('on', idx < game.streak)
  })

  const isPeek = game.phase === 'peek'
  dom.clockEl.classList.toggle('peek-final', !game.paused && isPeek && game.remaining <= 3000)
  const isMiracle = game.phase === 'miracle'
  const showClock = isPeek || isMiracle || (game.phase === 'turn' && game.timer > 0)
  dom.clockEl.hidden = !showClock
  if (showClock) {
    const totalMs = isPeek ? 5000 : isMiracle ? 3000 : game.timer * 1000
    const pct = totalMs > 0 ? Math.max(0, Math.min(100, (game.remaining / totalMs) * 100)) : 0
    const secs = Math.ceil(Math.max(0, game.remaining) / 1000)
    dom.fillEl.style.width = `${pct}%`
    dom.secondsEl.textContent = `${secs}s`
    dom.clockEl.classList.toggle('low', !isPeek && !isMiracle && game.remaining < 5000)
  } else {
    dom.clockEl.classList.remove('low')
  }
}

function updateCards(dom: BoardDom, game: GameState): void {
  const rebuild = dom.deck !== game.deck || dom.cards.length !== game.deck.length
  const refresh = rebuild || dom.deckRevision !== game.deckRevision
  dom.deckRevision = game.deckRevision
  dom.gridEl.classList.toggle('snowstorm', game.phase === 'snowstorm')
  if (rebuild) {
    dom.contentKeys = []
    dom.deck = game.deck
    dom.gridEl.replaceChildren()
    dom.cards = game.deck.map((_, i) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'card'
      btn.dataset.index = String(i)

      const inner = document.createElement('div')
      inner.className = 'inner'

      const back = document.createElement('div')
      back.className = 'face back'
      const num = document.createElement('b')
      num.textContent = String(i + 1)
      back.appendChild(num)

      const front = document.createElement('div')
      front.className = 'face front'
      front.setAttribute('aria-hidden', 'true')

      inner.append(back, front)
      btn.appendChild(inner)
      btn.addEventListener('click', () => dom.onFlip(i))

      dom.gridEl.appendChild(btn)
      return btn
    })
    layoutGrid(dom.gridAreaEl, dom.gridEl, dom.cards.length)
  }

  for (let i = 0; i < game.deck.length; i++) {
    const card = game.deck[i]
    const btn = dom.cards[i]
    if (!card || !btn) continue

    const front = btn.querySelector<HTMLElement>('.front')!
    if (refresh) {
      const key = JSON.stringify([card.id, card.img])
      if (dom.contentKeys[i] !== key) {
        renderCardFront(front, card, i)
        dom.contentKeys[i] = key
      }
    }

    const owner = card.owner
    const miracle = owner === null && game.phase === 'miracle' && game.miracle.includes(i)
    const isUp = game.phase === 'peek' || owner !== null || miracle || game.open.includes(i)
    btn.classList.toggle('up', isUp)
    btn.classList.toggle('miracle', miracle)
    btn.classList.toggle('first-pick', game.phase === 'turn' && game.open[0] === i)
    btn.classList.toggle('done', owner !== null)
    let tag = front.querySelector<HTMLElement>('.owner-tag')
    let label = `Card ${i + 1}`
    if (owner !== null) {
      const profile = game.profiles?.[owner]
      const name = profile?.name ?? game.players[owner]
      btn.style.setProperty('--color', profile?.color ?? playerColor(owner))
      if (!tag) {
        tag = document.createElement('span')
        tag.className = 'owner-tag'
        front.append(tag)
      }
      if (tag.textContent !== name) tag.textContent = name
      label += `, matched by ${name}`
    } else {
      tag?.remove()
      btn.style.removeProperty('--color')
      if (isUp) label += ', face up'
    }
    if (btn.getAttribute('aria-label') !== label) btn.setAttribute('aria-label', label)
  }
}

export const renderBoard: BoardRenderer = (root, game, flip, pause) => {
  let dom = boards.get(root)
  if (!dom || root.firstElementChild !== dom.view) {
    dom?.observer.disconnect()
    dom = buildBoard(root, flip, pause)
  } else {
    dom.onFlip = flip
    dom.onPause = pause
  }

  updateHud(dom, game)
  updateCards(dom, game)
}
