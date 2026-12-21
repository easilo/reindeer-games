import type { PlayerProfile, ViewModel } from '../core/types'
import { createPortrait } from './portraits'
import '../styles/results.css'

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

let cleanup: (() => void) | undefined

export function stopConfetti(): void {
  cleanup?.()
  cleanup = undefined
}

function celebrate(overlay: HTMLElement) {
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  if (motion.matches) return
  const layer = element('div', 'confetti-layer')
  layer.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < 72; i++) {
    const piece = element('i')
    piece.style.left = Math.random() * 100 + '%'
    piece.style.animationDelay = Math.random() * 700 + 'ms'
    piece.style.animationDuration = 1900 + Math.random() * 900 + 'ms'
    layer.append(piece)
  }
  overlay.prepend(layer)
  const timer = window.setTimeout(stopConfetti, 3500)
  const observer = new MutationObserver(() => {
    if (!overlay.isConnected) stopConfetti()
  })
  observer.observe(overlay.parentElement!, { childList: true })
  motion.addEventListener('change', stopConfetti)
  cleanup = () => {
    window.clearTimeout(timer)
    observer.disconnect()
    motion.removeEventListener('change', stopConfetti)
    layer.remove()
  }
}

function panel(root: HTMLElement, model: ViewModel, title: string, mode: 'win' | 'round' | 'podium') {
  stopConfetti()
  const overlay = element('div', 'overlay')
  const dialog = element('section', mode === 'podium' ? 'panel podium-panel' : 'panel results-panel')
  dialog.setAttribute('role', 'dialog')
  dialog.setAttribute('aria-modal', 'true')
  dialog.setAttribute('aria-label', title)
  const content = element('div', 'content')
  const actions = element('div', 'actions')
  const round = mode === 'round'
  const primary = element('button', '', round ? 'Next Round' : 'Play Again')
  const secondary = element('button', 'secondary', round ? 'End Series' : 'Title Screen')
  primary.type = secondary.type = 'button'
  primary.onclick = () => model.action(round ? 'nextRound' : mode === 'win' ? 'play' : 'rematch')
  secondary.onclick = () => model.action('title')
  actions.append(primary, secondary)
  dialog.append(element('h2', '', title), content, actions)
  overlay.append(dialog)
  root.replaceChildren(overlay)
  if (!round) celebrate(overlay)
  return content
}

function winner(profile: PlayerProfile, size: 'lg' | 'xl' | 'sm') {
  const person = element('div', 'winner')
  person.append(createPortrait(profile, { size, crowned: size !== 'sm', bauble: true }),
    element('strong', '', profile.name))
  return person
}

function row(profile: PlayerProfile, rank: number, score: number, roundScore?: number) {
  const item = element('li', rank === 1 ? 'top' : '')
  item.append(element('b', '', '#' + rank), createPortrait(profile, { size: 'sm', bauble: true }),
    element('strong', '', profile.name))
  if (roundScore !== undefined) {
    item.append(element('span', 'round-score', `This round: ${roundScore >= 0 ? '+' : ''}${roundScore}`))
  }
  item.append(element('b', '', `${roundScore === undefined ? '' : 'Total: '}${score} pts`))
  return item
}

export function renderWinPanel(root: HTMLElement, model: ViewModel): void {
  const game = model.game
  if (!game) {
    stopConfetti()
    root.replaceChildren()
    return
  }
  const winners = model.ranking.filter(entry => entry.rank === 1)
  const content = panel(root, model, winners.length > 1 ? 'Shared Victory!' : 'Victory!', 'win')
  const banner = element('div', 'winners-banner')
  if (game.players.length === 1) {
    banner.append(winner(game.profiles[0], 'lg'))
    const summary = element('dl', 'solo-summary')
    const accuracy = Math.round(100 * game.found / game.attempts)
    for (const [label, value] of [['Pairs', game.found], ['Attempts', game.attempts], ['Match rate', accuracy + '%']]) {
      const tile = element('div')
      tile.append(element('dt', '', String(label)), element('dd', '', String(value)))
      summary.append(tile)
    }
    content.append(banner, summary)
    return
  }
  const ranking = element('ol', 'ranking')
  for (const { index, rank, score } of model.ranking) {
    const profile = game.profiles[index]
    if (rank === 1) banner.append(winner(profile, 'lg'))
    ranking.append(row(profile, rank, score))
  }
  content.append(banner, ranking)
}

export function renderRoundPanel(root: HTMLElement, model: ViewModel): void {
  const series = model.series
  if (!series) {
    stopConfetti()
    root.replaceChildren()
    return
  }
  const content = panel(root, model,
    `Round ${series.completedRounds.length} of ${series.totalRounds} Complete`, 'round')
  const ranking = element('ol', 'ranking')
  for (const { profile, rank, totalScore, roundScore } of model.standings) {
    ranking.append(row(profile, rank, totalScore, roundScore))
  }
  content.append(ranking)
}

export function renderPodiumPanel(root: HTMLElement, model: ViewModel): void {
  const content = panel(root, model, 'Reindeer Games Champions', 'podium')
  const podium = element('div', 'podium')
  const strip = element('ol', 'standings-strip')
  for (const rank of [1, 2, 3]) {
    const group = model.standings.filter(entry => entry.rank === rank)
    if (!group.length) continue
    const step = element('div', 'podium-step place-' + rank)
    step.style.flexGrow = String(group.length + (rank === 1 ? 1 : 0))
    for (const { profile } of group) step.append(winner(profile, rank === 1 ? 'xl' : 'sm'))
    step.append(element('b', '', `#${rank} · ${group[0].totalScore} pts`))
    podium.append(step)
  }
  for (const { profile, rank, totalScore } of model.standings) {
    strip.append(row(profile, rank, totalScore))
  }
  content.append(podium, strip)
  const awards = element('div', 'awards-grid')
  for (const award of model.awards) {
    if (award.id === 'champion' || !award.winners.length || !award.value) continue
    const card = element('section', 'award')
    card.append(element('h3', '', award.title), element('div', '', award.subtitle),
      element('b', '', `${award.value} ${award.unit}`))
    const recipients = element('div', 'recipients')
    for (const profile of award.winners) {
      const recipient = element('span')
      recipient.append(createPortrait(profile, { size: 'xs', bauble: true }), element('strong', '', profile.name))
      recipients.append(recipient)
    }
    card.append(recipients)
    awards.append(card)
  }
  if (awards.childElementCount) content.append(awards)
}
