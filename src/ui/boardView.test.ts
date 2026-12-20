import { describe, expect, it } from 'vitest'
import { pairOptions } from '../core/gameState'
import { computeGridLayout } from './boardView'

describe('computeGridLayout', () => {
  it('fits each viewport and fills rows whenever the minimum allows', () => {
    const viewports: Array<[number, number]> = [
      [1815, 910],  // 1920x1080 board area
      [3724, 1861], // 4K board area
      [1196, 594],  // 1280x720 board area
      [936, 560],   // 4:3
      [712, 588],   // near-square
      [512, 670],   // portrait
    ]

    for (const [width, height] of viewports) {
      for (const pairs of [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 24, 30, 36, 40, 50]) {
        const count = pairs * 2
        const layout = computeGridLayout(count, width, height)
        expect(layout).not.toBeNull()
        const { cols, rows, cardWidth, gap } = layout!
        expect(rows).toBe(Math.ceil(count / cols))
        expect(rows).toBeGreaterThanOrEqual(count >= 8 ? 3 : 2)
        expect(cardWidth).toBeGreaterThanOrEqual(1)
        expect(cols * cardWidth + (cols - 1) * gap).toBeLessThanOrEqual(width)
        expect(rows * cardWidth * 4 / 3 + (rows - 1) * gap).toBeLessThanOrEqual(height)
        if (![8, 10, 14].includes(count)) expect(cols * rows).toBe(count)
      }
    }
  })

  it.each([
    [4, 2, 2], [6, 3, 2], [8, 3, 3], [10, 4, 3], [12, 4, 3], [14, 5, 3],
    [16, 4, 4], [18, 6, 3], [20, 5, 4], [24, 6, 4], [28, 7, 4], [30, 6, 5],
    [32, 8, 4], [36, 6, 6], [40, 8, 5], [42, 7, 6], [50, 10, 5], [200, 20, 10],
  ])('lays out %i cards in %i columns and %i rows on wide screens', (count, cols, rows) => {
    for (const width of [1815, 2480]) {
      expect(computeGridLayout(count, width, 910)).toMatchObject({ cols, rows })
    }
  })

  it('keeps selectable boards compact without adding or dropping cards', () => {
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
          expect(layout.rows).toBe(Math.ceil(cards / layout.cols))
          if (cards >= 8) expect(layout.rows).toBeGreaterThanOrEqual(3)
          if (![8, 10, 14].includes(cards)) expect(layout.cols * layout.rows).toBe(cards)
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
