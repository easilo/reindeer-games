import { describe, expect, it } from 'vitest'
import { newGame, rank } from './gameState'
import { playerColor } from './types'
import type { AppConfig, SeriesState } from './types'
import {
  computeAwards, computeStandings, createRematchSeries, createSeries, getNextRoundSetup, recordRound,
} from './tournament'

function config(): AppConfig {
  return {
    roster: [
      { id: 'a', name: 'Alex', active: true, avatar: 'a.jpg' },
      { name: 'Inactive', active: false },
      { id: 'b', name: 'Alex', active: true },
      { name: 'Sam', active: true },
    ],
    pairs: 12, timer: 10, special: true, reveal: 2, mode: 'party', series: 3,
    volume: 0.5, sfx: true, musicMode: 'carols', voice: 'one',
  }
}

function deal(series: SeriesState) {
  const setup = getNextRoundSetup(series, config())
  return newGame(setup.config, setup.photos, () => 0.5, setup.options)
}

const stats = { matches: 4, stolen: 2, timeouts: 3, luckyElves: 1 }

describe('tournament', () => {
  it.each([3, 5] as const)('finishes exactly %i rounds', length => {
    let series = createSeries({ ...config(), series: length }, [])
    for (let round = 1; round <= length; round++) {
      const game = deal(series)
      expect(game.round).toBe(round)
      expect(game.scores).toEqual([0, 0, 0])
      game.scores = [3, 1, 0]
      game.stats[0] = { ...stats }
      const result = recordRound(series, game)
      expect(result.recorded).toBe(true)
      expect(result.roundRanking).toEqual(rank(game))
      expect(series.completedRounds).toHaveLength(round - 1)
      expect(series.totalsById.a).toBe(3 * (round - 1))
      series = result.series
      expect(series.currentRound).toBe(Math.min(round + 1, length))
      expect(series.finished).toBe(round === length)
      expect(series.completedRounds.at(-1)).toMatchObject({ round, roundId: game.roundId })
      expect(series.recordedRoundIds).toHaveLength(round)
      expect(series.totalsById.a).toBe(3 * round)
      expect(series.statsById.a).toEqual({
        matches: 4 * round, stolen: 2 * round, timeouts: 3 * round, luckyElves: round,
      })
    }
    const extra = recordRound(series, deal(series))
    expect(extra.recorded).toBe(false)
    expect(extra.series).toBe(series)
  })

  it('snapshots scores and stats and ignores a replay with the same round ID', () => {
    const initial = createSeries(config(), [])
    const game = deal(initial)
    game.scores[0] = 5
    game.stats[0] = { ...stats }
    const { series } = recordRound(initial, game)
    game.scores[0] = 9
    game.stats[0].matches = 9
    const replay = recordRound(series, { ...game })
    expect(replay.recorded).toBe(false)
    expect(replay.series).toBe(series)
    expect(replay.standings[0]).toMatchObject({ roundScore: 9, totalScore: 5, stats })
    expect(series.completedRounds[0]).toMatchObject({ scoresById: { a: 5 }, statsById: { a: stats } })
    expect(initial.statsById.a.matches).toBe(0)
  })

  it('tracks duplicate names by ID, breaks display ties by round score and shares ranks and awards', () => {
    let series = createSeries(config(), [])
    expect(computeStandings(series).map(row => row.profile.id)).toEqual(['a', 'b', 'player-3'])
    const first = deal(series)
    first.scores = [6, 2, 1]
    first.stats[0] = { ...stats }
    series = recordRound(series, first).series
    const second = deal(series)
    second.profiles = [second.profiles[1], second.profiles[0], second.profiles[2]]
    second.scores = [6, 2, 0]
    second.stats[0] = { ...stats }
    const result = recordRound(series, second)
    expect(result.standings).toEqual(computeStandings(result.series))
    expect(result.standings.map(r => [r.profile.id, r.roundScore, r.totalScore, r.rank]))
      .toEqual([['b', 6, 8, 1], ['a', 2, 8, 1], ['player-3', 0, 1, 3]])
    const awards = computeAwards(result.series)
    expect(awards.map(a => [a.id, a.value])).toEqual([
      ['champion', 8], ['photographic_memory', 4], ['the_grinch', 2], ['christmas_coma', 3], ['lucky_elf', 1],
    ])
    for (const award of awards) expect(award.winners.map(p => p.id)).toEqual(['a', 'b'])
  })

  it('keeps zero-point champions while omitting empty and disabled awards', () => {
    const series = createSeries({ ...config(), timer: 0 }, [])
    const game = deal(series)
    game.stats[1].timeouts = 2
    const awards = computeAwards(recordRound(series, game).series)
    expect(awards).toHaveLength(1)
    expect(awards[0]).toMatchObject({ id: 'champion', value: 0, winners: series.players })
  })

  it('locks gameplay, copies setup data, retains live audio and resets rematches', () => {
    const base = config()
    const photos = ['x', 'y']
    const avatars = { 'a.jpg': 'avatar-url' }
    const initial = createSeries(base, photos, avatars)
    const game = deal(initial)
    game.scores[0] = 7
    game.stats[0] = { ...stats }
    const { series } = recordRound(initial, game)
    base.roster[0].name = 'Changed'
    photos.pop()
    const live: AppConfig = {
      ...base, roster: [], mode: 'classic', series: 1, pairs: 6, timer: 0, special: false, reveal: 1,
      musicMode: 'off', volume: 0, sfx: false, voice: 'two',
    }
    const setup = getNextRoundSetup(series, live, avatars)
    expect(setup.config).toEqual({
      ...live, roster: series.settings.roster, mode: 'party', series: 3, pairs: 5, giftPairs: 1, timer: 10, special: true, reveal: 2,
    })
    expect(setup.photos).toEqual(['x', 'y'])
    expect(setup.options).toEqual({ avatars, mode: 'party', round: 2, seriesLength: 3 })
    expect(series.players[0]).toMatchObject({ name: 'Alex', color: playerColor(0), avatarUrl: 'avatar-url' })
    setup.config.roster[0].name = 'Another change'
    setup.photos.pop()
    const fresh = createRematchSeries(series, live, avatars)
    expect(fresh.id).not.toBe(initial.id)
    expect(fresh).toEqual({ ...initial, id: fresh.id })
    expect(fresh.settings.roster[0].name).toBe('Alex')
    expect(fresh.settings.photos).toEqual(['x', 'y'])
  })

  it('locks the present count and resets used effects each round and rematch', () => {
    let series = createSeries({ ...config(), giftPairs: 4 }, [])
    for (let round = 1; round <= 3; round++) {
      const game = deal(series)
      expect(game.deck.filter(c => c.id === 'gift')).toHaveLength(8)
      expect(game.usedGiftEffects).toEqual([])
      game.usedGiftEffects.push('snowstorm')
      series = recordRound(series, game).series
    }
    const rematch = createRematchSeries(series, { ...config(), giftPairs: 2 })
    expect(rematch.settings.giftPairs).toBe(4)
    expect(deal(rematch).usedGiftEffects).toEqual([])
  })

  it('rejects single games, solo play and duplicate IDs', () => {
    expect(() => createSeries({ ...config(), series: 1 }, [])).toThrow(/3 or 5/)
    expect(() => createSeries({ ...config(), roster: config().roster.slice(0, 2) }, [])).toThrow(/two active/)
    const duplicate = config()
    duplicate.roster[2].id = 'a'
    expect(() => createSeries(duplicate, [])).toThrow(/unique ID/)
  })
})
