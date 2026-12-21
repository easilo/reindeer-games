import { parcel } from '../core/art'
import type { PendingGift } from '../core/types'
import { spawnScoreDelta } from './zoomOverlay'

const position = (x: number, y: number, scale = 1, rotation = 0) =>
  `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${rotation}deg) scale(${scale})`

export function playGiftEffect(root: HTMLElement, gift: PendingGift, target?: number) {
  const board = root.querySelector<HTMLElement>('.board-view')
  if (!board) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const players = board.querySelectorAll<HTMLElement>('.scores .player')
  const unit = Math.min(innerWidth / 16, innerHeight / 9)

  const particle = (kind: 'parcel' | 'double' | 'flake' | 'spark' | 'coal', frames: Keyframe[], duration: number, delay = 0) => {
    const el = document.createElement('span')
    el.className = 'gift-fx ' + kind
    el.setAttribute('aria-hidden', 'true')
    if (kind === 'parcel') el.innerHTML = `<svg viewBox="10 10 80 92">${parcel}</svg>`
    if (kind === 'double') el.textContent = '×2'
    if (kind === 'flake') el.textContent = '❄'
    board.append(el)
    const animation = el.animate(frames, { duration, delay, fill: 'both', easing: 'ease-out' })
    animation.onfinish = animation.oncancel = () => el.remove()
  }

  function sparkle(x: number, y: number, dx: number, dy: number, delay: number) {
    particle('spark', [
      { transform: position(x, y, 0), opacity: 0 },
      { transform: position(x + dx * .4, y + dy * .4, 1, 45), opacity: 1, offset: .35 },
      { transform: position(x + dx, y + dy, 0, 120), opacity: 0 },
    ], 680, delay)
  }

  function reward(index: number, delta?: number) {
    const player = players[index]
    if (!player) return
    const loss = delta !== undefined && delta < 0
    const color = loss ? '#ff526b' : gift.effect === 'snowstorm' ? '#91eeff' : '#ffdb50'
    const glow = `0 0 0 .2rem ${color}, 0 0 1.6rem ${color}`
    player.animate([{ boxShadow: glow }, { boxShadow: glow, offset: .55 }, {}], 1050)
    if (reduced) return

    const rect = player.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.bottom
    if (loss) {
      for (let i = -2; i <= 2; i++) {
        particle('coal', [
          { transform: position(x, y, .35), opacity: 1 },
          { transform: position(x + i * unit * .48, y + unit * .65, 1, i * 55), opacity: 1, offset: .45 },
          { transform: position(x + i * unit * .7, y + unit * 2.6, .45, i * 135), opacity: 0 },
        ], 810, Math.abs(i) * 45)
      }
      return
    }
    const delivery = gift.effect === 'secret_santa'
    if (delivery) {
      particle('parcel', [
        { transform: position(innerWidth / 2, innerHeight * .6, .5, -20), opacity: 0 },
        { transform: position((innerWidth / 2 + x) / 2, innerHeight * .39, 1.3, 14), opacity: 1 },
        { transform: position(x, y, .3), opacity: 1 },
      ], 750)
    } else if (gift.effect === 'double_trouble') {
      particle('double', [
        { transform: position(x, y, .2, -16), opacity: 0 },
        { transform: position(x, y + unit, 1.2, 6), opacity: 1, offset: .3 },
        { transform: position(x, y + unit, 1), opacity: 1, offset: .68 },
        { transform: position(x, y, .3), opacity: 0 },
      ], 1000)
    }
    const count = gift.scoreChanges ? 5 : 12
    for (let i = 0; i < count; i++) {
      const angle = Math.PI * i / (count - 1)
      const radius = unit * (i % 2 ? 1.3 : 1.9)
      sparkle(x, y, Math.cos(angle) * radius, Math.sin(angle) * radius, delivery ? 660 : 0)
    }
  }

  // When no eligible cards remain, even a board effect can award points instead.
  if (gift.scoreChanges) {
    gift.scoreChanges.forEach((delta, index) => {
      if (!delta) return
      spawnScoreDelta(index, delta > 0 ? '+' + delta : String(delta))
      reward(index, delta)
    })
  } else if (gift.effect === 'christmas_miracle') {
    if (reduced) return
    for (const card of board.querySelectorAll('.card.miracle')) {
      const { left, top, width, height } = card.getBoundingClientRect()
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6
        const dx = Math.cos(angle)
        const dy = Math.sin(angle)
        const edge = .5 / Math.max(Math.abs(dx), Math.abs(dy))
        sparkle(left + width * (.5 + edge * dx), top + height * (.5 + edge * dy),
          dx * unit * .45, dy * unit * .45, 180 + (i * 5 % 12) * 180)
      }
    }
  } else if (gift.effect === 'snowstorm') {
    if (reduced) return
    for (let i = 0; i < 48; i++) {
      const y = innerHeight * (.15 + (i * 17 % 48) / 56)
      const size = .45 + (i % 5) * .2
      particle('flake', [
        { transform: position(-unit, y, size), opacity: 0 },
        { transform: position(innerWidth * .45, y + Math.sin(i) * unit, size, 150), opacity: 1 },
        { transform: position(innerWidth + unit, y - unit, size, 330), opacity: 0 },
      ], 650 + i % 4 * 35, i % 8 * 20)
    }
  } else {
    reward(target ?? gift.actor, gift.effect === 'naughty_list' ? -1 : undefined)
  }
}
