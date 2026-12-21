type Direction = 'left' | 'right' | 'up' | 'down'
type Shortcut = 'back' | 'music' | 'how' | 'skip' | 'pause'
type Key = Direction | Shortcut | 'accept'
const buttons = { 0: 'accept', 1: 'back', 2: 'music', 3: 'how', 5: 'skip', 9: 'pause',
  12: 'up', 13: 'down', 14: 'left', 15: 'right' } as const
const keys: Record<string, Key> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  Enter: 'accept', Space: 'accept', Escape: 'back', KeyY: 'how', KeyX: 'music',
  KeyR: 'skip', KeyP: 'pause',
}

function direction(key: Key): key is Direction {
  return key === 'left' || key === 'right' || key === 'up' || key === 'down'
}

interface PadInput {
  connected: boolean
  axes: readonly number[]
  buttons: readonly Pick<GamepadButton, 'pressed'>[]
}

export class PadReader {
  private held = new Map<Key, number>()
  private stick = new Map<number, Direction>()

  read(pads: readonly (PadInput | null)[], now: number): Key[] {
    const pressed = new Set<Key>()
    for (const slot of this.stick.keys()) {
      if (!pads[slot]?.connected) this.stick.delete(slot)
    }
    for (const [slot, pad] of pads.entries()) {
      if (!pad?.connected) continue
      for (const [index, key] of Object.entries(buttons)) {
        if (pad.buttons[Number(index)]?.pressed) pressed.add(key)
      }
      const [x = 0, y = 0] = pad.axes
      const previous = this.stick.get(slot)
      const strength = Math.max(Math.abs(x), Math.abs(y))
      // Separate press and release thresholds prevent jitter from retriggering a move.
      if (strength < (previous ? .32 : .45)) {
        this.stick.delete(slot)
        continue
      }
      const horizontal = x < 0 ? 'left' : 'right'
      const vertical = y < 0 ? 'up' : 'down'
      const bias = previous === horizontal ? .12 : previous === vertical ? -.12 : 0
      const dir = Math.abs(x) + bias > Math.abs(y) ? horizontal : vertical
      this.stick.set(slot, dir)
      pressed.add(dir)
    }
    for (const key of this.held.keys()) if (!pressed.has(key)) this.held.delete(key)
    const output: Key[] = []
    for (const key of pressed) {
      const repeat = this.held.get(key)
      if (repeat === undefined || (direction(key) && now >= repeat)) {
        this.held.set(key, now + (repeat === undefined ? 320 : 110))
        output.push(key)
      }
    }
    return output
  }
}

export function gridMove(index: number, count: number, columns: number, dir: Direction) {
  const start = index - index % columns
  const end = Math.min(count, start + columns) - 1
  if (dir === 'left') return index === start ? end : index - 1
  if (dir === 'right') return index === end ? start : index + 1

  // A short final row is centered. Wrap past empty positions at its edges.
  const lastStart = Math.floor((count - 1) / columns) * columns
  const lastSize = count - lastStart
  const offset = Math.floor((columns - lastSize) / 2)
  const column = index - start + (start === lastStart ? offset : 0)
  const hasLast = column >= offset && column < offset + lastSize
  const bottom = hasLast ? lastStart : lastStart - columns
  const next = dir === 'up'
    ? (start === 0 ? bottom : start - columns)
    : (start === bottom ? 0 : start + columns)
  return next + column - (next === lastStart ? offset : 0)
}

function controls(root: HTMLElement) {
  const selector = root.querySelector('.grid') ? 'button.card' : 'button,input,select,[tabindex="0"]'
  return Array.from(root.querySelectorAll<HTMLElement>(selector))
    .filter(el => !el.matches(':disabled,[hidden]') && el.getClientRects().length)
}

export function focusAt(root: HTMLElement, index = 0) {
  const items = controls(root)
  focus(items[index] ?? items[0])
}

function focus(el?: HTMLElement) {
  el?.focus({ preventScroll: true })
  el?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
}

function adjust(el: HTMLElement, delta: number) {
  if (el instanceof HTMLSelectElement) {
    const n = el.options.length
    if (n) el.selectedIndex = (el.selectedIndex + n + delta) % n
  } else if (el instanceof HTMLInputElement && el.type === 'range') {
    el.stepUp(delta)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  } else return false
  el.dispatchEvent(new Event('change', { bubbles: true }))
  return true
}

// Group controls by visual row. Vertical movement chooses the closest horizontal center.
function menuMove(items: HTMLElement[], current: HTMLElement, dir: Direction) {
  // Rules and results have a scrollable text area above a fixed row of buttons.
  const content = current.closest('.panel')?.querySelector<HTMLElement>('.content')
  if (content && (dir === 'up' || dir === 'down') && items.every(el => !content.contains(el))
    && content.scrollHeight > content.clientHeight) {
    content.scrollBy({ top: content.clientHeight * (dir === 'down' ? .75 : -.75), behavior: 'instant' })
    return
  }
  const points = items.map(el => {
    const r = el.getBoundingClientRect()
    return { el, x: r.x + r.width / 2, y: r.y + r.height / 2, height: r.height }
  }).sort((a, b) => a.y - b.y)
  const rows: (typeof points)[] = []
  for (const point of points) {
    const last = rows.at(-1)
    if (last && Math.abs(point.y - last[0].y) < Math.max(point.height, last[0].height) * 0.45)
      last.push(point)
    else rows.push([point])
  }
  const row = rows.findIndex(r => r.some(p => p.el === current))
  const line = rows[row].sort((a, b) => a.x - b.x)
  const col = line.findIndex(p => p.el === current)
  const delta = dir === 'right' || dir === 'down' ? 1 : -1
  if (dir === 'left' || dir === 'right') {
    if (adjust(current, delta)) return
    if (line.length > 1) return focus(line[(col + delta + line.length) % line.length].el)
  }
  const next = rows[(row + delta + rows.length) % rows.length]
  const x = line[col].x
  focus(next.reduce((a, b) => Math.abs(a.x - x) <= Math.abs(b.x - x) ? a : b).el)
}

export function connectController(root: () => HTMLElement, shortcut: (key: Shortcut) => void,
  interact: () => void, moveSound: () => void, blocked: () => boolean) {
  function send(key: Key) {
    if (blocked()) return
    interact()
    if (!direction(key) && key !== 'accept') return shortcut(key)
    const area = root()
    const items = controls(area)
    const index = items.indexOf(document.activeElement as HTMLElement)
    if (index < 0) return focus(items[0])
    const el = items[index]
    if (key === 'accept') {
      if (el instanceof HTMLInputElement && (el.type === 'text' || el.type === 'password')) el.select()
      else if (!adjust(el, 1)) el.click()
      return
    }
    const grid = el.closest<HTMLElement>('.grid')
    if (grid) {
      const cols = Number(grid.style.getPropertyValue('--cols')) || 1
      focus(items[gridMove(index, items.length, cols, key)])
    } else menuMove(items, el, key)
    moveSound()
  }

  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return
    const el = event.target
    const key = keys[event.code]
    const isTextInput = el instanceof HTMLInputElement && (el.type === 'text' || el.type === 'password')
    if (isTextInput && !['Escape', 'ArrowUp', 'ArrowDown', 'Enter'].includes(event.code)) return
    if (!key) return
    event.preventDefault()
    if (event.repeat && !direction(key)) return
    if (isTextInput && key === 'accept') send('down')
    else send(key)
  })
  window.addEventListener('pointerdown', interact, true)
  const reader = new PadReader()
  function poll(now: number) {
    const events = reader.read(navigator.getGamepads?.() ?? [], now)
    if (document.hasFocus()) for (const key of events) send(key)
    requestAnimationFrame(poll)
  }
  requestAnimationFrame(poll)
}
