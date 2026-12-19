import { crown } from '../core/art'
import type { PlayerProfile, PortraitOptions } from '../core/types'

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 2).join('').toUpperCase()
  return (Array.from(parts[0])[0] + Array.from(parts[parts.length - 1])[0]).toUpperCase()
}

export function createPortrait(
  profile: Pick<PlayerProfile, 'name' | 'color' | 'avatarUrl'>,
  options: PortraitOptions = {},
): HTMLElement {
  const wrap = document.createElement('span')
  const classes = ['portrait', `portrait-${options.size ?? 'md'}`]
  if (options.bauble) classes.push('bauble')
  if (options.crowned) classes.push('crowned')
  if (options.className) classes.push(options.className)
  wrap.className = classes.join(' ')
  wrap.style.setProperty('--color', profile.color)

  const frame = document.createElement('span')
  frame.className = 'portrait-frame'

  const initials = document.createElement('span')
  initials.className = 'portrait-initials'
  initials.textContent = getInitials(profile.name)
  frame.append(initials)

  if (profile.avatarUrl?.trim()) {
    const img = document.createElement('img')
    img.alt = profile.name
    img.draggable = false
    img.hidden = true
    img.addEventListener('load', () => {
      initials.remove()
      img.hidden = false
    }, { once: true })
    img.addEventListener('error', () => frame.replaceChildren(initials), { once: true })
    frame.append(img)
    img.src = profile.avatarUrl
  }

  wrap.appendChild(frame)

  if (options.crowned) {
    const badge = document.createElement('span')
    badge.className = 'portrait-crown'
    badge.setAttribute('aria-hidden', 'true')
    badge.innerHTML = crown
    wrap.appendChild(badge)
  }

  return wrap
}
