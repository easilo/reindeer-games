import { describe, expect, it } from 'vitest'
import { pairOptions } from '../core/gameState'
import { computeGridLayout } from './boardView'

describe('computeGridLayout', () => {
  it('always produces exact full rows across common viewports', () => {
    const viewports: Array<[number, number]> = [
      [1832, 817],  // 1920x1080 board area
      [3752, 1703], // 4K board area
      [1192, 520],  // 1280x720 board area
      [936, 560],   // 4:3
      [712, 588],   // near-square
      [512, 670],   // portrait
    ]

    for (const [width, height] of viewports) {
      for (const pairs of [2, 3, 4, 5, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 24, 30, 36, 40, 50]) {
        const count = pairs * 2
        const layout = computeGridLayout(count, width, height)
        expect(layout).not.toBeNull()
        expect(count % layout!.cols).toBe(0)
        expect(layout!.cols * layout!.rows).toBe(count)
        expect(layout!.cardWidth).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it('chooses full-row grids for counts that previously left partial rows on 1080p', () => {
    expect(computeGridLayout(20, 1832, 817)).toMatchObject({ cols: 10, rows: 2 })
    expect(computeGridLayout(24, 1832, 817)).toMatchObject({ cols: 8, rows: 3 })
    expect(computeGridLayout(28, 1832, 817)).toMatchObject({ cols: 7, rows: 4 })
    expect(computeGridLayout(32, 1832, 817)).toMatchObject({ cols: 8, rows: 4 })
    expect(computeGridLayout(42, 1832, 817)).toMatchObject({ cols: 14, rows: 3 })
    expect(computeGridLayout(50, 1832, 817)).toMatchObject({ cols: 10, rows: 5 })
  })

  it('keeps every selectable pair option balanced (no prime 2-row strips above 10 pairs)', () => {
    const configs: Array<[number, boolean, 'classic' | 'party']> = [
      [1, false, 'classic'],
      [3, false, 'classic'],
      [3, true, 'classic'],
      [3, false, 'party'],
      [3, true, 'party'],
    ]

    for (let photoCount = 0; photoCount <= 60; photoCount++) {
      if (photoCount === 1) continue
      for (const [players, special, mode] of configs) {
        const options = pairOptions(photoCount, players, special, mode)
        expect(options.length).toBeGreaterThan(0)
        for (const pairs of options) {
          const cards = pairs * 2
          const layout = computeGridLayout(cards, 1832, 817)!
          expect(cards % layout.cols).toBe(0)
          expect(layout.cols * layout.rows).toBe(cards)
          if (pairs > 10) {
            expect(layout.rows).toBeGreaterThanOrEqual(3)
          }
        }
      }
    }
  })

  it('returns null for non-positive dimensions or count and clamps tiny viewports', () => {
    expect(computeGridLayout(0, 1832, 817)).toBeNull()
    expect(computeGridLayout(24, 0, 817)).toBeNull()
    expect(computeGridLayout(24, 1832, 0)).toBeNull()

    const tiny = computeGridLayout(24, 10, 10)
    expect(tiny).not.toBeNull()
    expect(24 % tiny!.cols).toBe(0)
    expect(tiny!.cardWidth).toBeGreaterThanOrEqual(1)
  })
})
