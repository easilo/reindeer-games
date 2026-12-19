import { gift } from '../core/art'
import type { GiftOverlayRenderer } from '../core/types'
import { createPortrait } from './portraits'
import '../styles/party.css'

function button(label: string, click: () => void) {
  const control = document.createElement('button')
  control.type = 'button'
  control.textContent = label
  control.addEventListener('click', click)
  return control
}

export const renderGiftOverlay: GiftOverlayRenderer = (root, game, model) => {
  root.replaceChildren()
  const pending = game.pendingGift
  if (game.phase !== 'gift' || !pending) return

  const overlay = document.createElement('div')
  overlay.className = 'party-overlay'
  overlay.innerHTML = `
    <section class="party-panel" role="dialog" aria-modal="true" aria-label="Mystery Present">
      <header>
        <div class="gift-art" aria-hidden="true">${gift}</div>
        <div><b>Mystery Present!</b><h2></h2><strong></strong><p></p></div>
      </header>
      <div class="content"></div>
      <footer>D-Pad Move · A Confirm · B Back · Start Pause</footer>
    </section>`
  overlay.querySelector('h2')!.textContent = pending.title
  overlay.querySelector('header strong')!.textContent = pending.summary
  overlay.querySelector('header p')!.textContent = pending.detail
  const content = overlay.querySelector('.content')!
  if (pending.step === 'intro') {
    content.append(button(pending.needsTarget ? 'Choose Player' : 'Activate!', () => model.giftContinue()))
  } else {
    const heading = document.createElement('h3')
    heading.textContent = 'Choose a Player'
    const grid = document.createElement('div')
    grid.className = 'target-grid'
    for (const idx of pending.targets) {
      const profile = game.profiles[idx]
      const card = button('', () => model.giftChooseTarget(idx))
      card.className = 'target-card'
      const name = document.createElement('strong')
      name.textContent = profile.name
      const score = document.createElement('span')
      score.textContent = `${game.scores[idx]} pts`
      const preview = document.createElement('b')
      preview.textContent = pending.effect === 'naughty_list' ? '-1 pt' : '+2 pts'
      card.append(createPortrait(profile, { size: 'md', bauble: true }), name, score, preview)
      grid.append(card)
    }
    const back = button('Back to Explanation', () => model.giftBack())
    back.className = 'secondary'
    content.append(heading, grid, back)
  }
  root.append(overlay)
}
