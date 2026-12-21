import { describe, expect, it } from 'vitest'
import { gridMove, PadReader } from './controller'

function pad(pressed: number[], axes = [0, 0]) {
  const buttons = Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i) }))
  return { buttons, connected: true, axes }
}

describe('Xbox controls', () => {
  it('merges slots, deduplicates buttons and requires a release before a second press', () => {
    const reader = new PadReader()
    const connected = [pad([0, 5]), null, null, pad([0, 9])]
    expect(reader.read(connected, 0)).toEqual(['accept', 'skip', 'pause'])
    expect(reader.read(connected, 500)).toEqual([])
    reader.read([], 501)
    expect(reader.read([null, pad([0, 1, 2, 3])], 502)).toEqual(['accept', 'back', 'music', 'how'])
  })

  it('uses the dominant axis and a 0.45 deadzone with 320/110 ms repeat', () => {
    const reader = new PadReader()
    expect(reader.read([pad([], [0.44, -0.44])], 0)).toEqual([])
    const held = [pad([], [-0.45, 0.3])]
    expect([1, 320, 321, 430, 431].map(t => reader.read(held, t)))
      .toEqual([['left'], [], ['left'], [], ['left']])
    expect(reader.read([pad([13])], 432)).toEqual(['down'])
  })

  it('ignores stick jitter near diagonals and the deadzone until a deliberate move', () => {
    const reader = new PadReader()
    const move = (x: number, y: number, t: number) => reader.read([pad([], [x, y])], t)
    expect(move(.5, .48, 0)).toEqual(['right'])
    expect(move(.43, .46, 30)).toEqual([])
    expect(move(.4, .1, 60)).toEqual([])
    expect(move(.51, .1, 90)).toEqual([])
    expect(move(.5, .8, 120)).toEqual(['down'])
    expect(move(0, 0, 150)).toEqual([])
    expect(move(0, .46, 180)).toEqual(['down'])
    reader.read([], 200)
    expect(move(0, .4, 230)).toEqual([])
  })

  it('wraps around the empty edges of a centered final row', () => {
    expect(gridMove(9, 10, 4, 'right')).toBe(8)
    expect(gridMove(8, 10, 4, 'left')).toBe(9)
    expect(gridMove(2, 10, 4, 'up')).toBe(9)
    expect(gridMove(6, 10, 4, 'down')).toBe(9)
    expect(gridMove(1, 10, 4, 'up')).toBe(8)
    expect(gridMove(4, 10, 4, 'down')).toBe(0)
    expect(gridMove(3, 10, 4, 'up')).toBe(7)
  })

  it('keeps navigation reversible on full and centered boards', () => {
    for (const [count, cols] of [[4, 2], [8, 3], [10, 4], [14, 5], [16, 4], [24, 6], [200, 20]]) {
      for (let i = 0; i < count; i++) {
        const down = gridMove(i, count, cols, 'down')
        const right = gridMove(i, count, cols, 'right')
        expect(down).toBeGreaterThanOrEqual(0)
        expect(down).toBeLessThan(count)
        expect(gridMove(down, count, cols, 'up')).toBe(i)
        expect(gridMove(right, count, cols, 'left')).toBe(i)
      }
    }
  })
})
