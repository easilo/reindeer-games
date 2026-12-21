import { describe, expect, it } from 'vitest'
import {
  advance,
  deckBreakdown,
  deckCardCount,
  flip,
  newGame,
  pairCount,
  pairOptions,
  randomizeActivePlayers,
  rank,
  resolveGift,
  stepGift,
} from './gameState'
import { computeAwards, createSeries, getNextRoundSetup, recordRound } from './tournament'
import type { AppConfig, Card, Feedback, GameEvent, GameState } from './types'

function makeConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    roster: [
      { name: 'Alex', active: true },
      { name: 'Sam', active: true },
      { name: 'Jo', active: true },
    ],
    pairs: 4,
    timer: 20,
    special: false,
    reveal: 2,
    musicMode: 'carols',
    volume: 35,
    sfx: true,
    voice: '',
    ...overrides,
  }
}

function makeRng(seed = 1): () => number {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 0x100000000
  }
}

function findPair(game: GameState, id: Card['id']): [number, number] {
  const indices: number[] = []
  game.deck.forEach((card, i) => {
    if (card.id === id) indices.push(i)
  })
  if (indices.length !== 2) throw new Error(`Expected 2 cards for id=${String(id)}, found ${indices.length}`)
  return [indices[0], indices[1]]
}

function findUnmatchedPair(game: GameState, excludeSpecial = true): [number, number] {
  const seen = new Map<Card['id'], number>()
  for (let i = 0; i < game.deck.length; i++) {
    const card = game.deck[i]
    if (card.owner !== null) continue
    if (excludeSpecial && typeof card.id !== 'number') continue
    const first = seen.get(card.id)
    if (first !== undefined) return [first, i]
    seen.set(card.id, i)
  }
  throw new Error('No unmatched pair available')
}

function findMismatchPair(game: GameState): [number, number] {
  let first = -1
  for (let i = 0; i < game.deck.length; i++) {
    const card = game.deck[i]
    if (card.owner !== null) continue
    if (first === -1) {
      first = i
    } else if (card.id !== game.deck[first].id) {
      return [first, i]
    }
  }
  throw new Error('No mismatching pair available')
}

function startTurn(game: GameState, rng = makeRng(7)): void {
  advance(game, 5500, rng)
}

it('counts completed solo attempts across misses without counting repeated picks', () => {
  const game = newGame(makeConfig({ roster: [{ name: 'Sam', active: true }] }), [], makeRng())
  startTurn(game)
  const [a, b] = findMismatchPair(game)
  flip(game, a)
  flip(game, a)
  expect(game.attempts).toBe(0)
  flip(game, b)
  advance(game, 2350)
  expect(game.attempts).toBe(1)
  for (const index of findUnmatchedPair(game)) flip(game, index)
  expect(game.attempts).toBe(2)
  expect(game.found).toBe(1)
})

function getFeedback(events: GameEvent[]): Feedback | undefined {
  for (const event of events) {
    if ('feedback' in event) return event.feedback
  }
  return undefined
}

function getSounds(events: GameEvent[]): string[] {
  return events.filter((e): e is Extract<GameEvent, { sound: string }> => 'sound' in e).map(e => e.sound)
}

describe('pairOptions and pairCount', () => {
  it('computes pair options with 18-sample fallback, special/party modes, and full-row caps', () => {
    expect(pairOptions(0)).toEqual([4, 6, 8, 10, 12, 15, 18])
    expect(pairOptions(1)).toEqual([])
    expect(pairOptions(2)).toEqual([2])
    expect(pairOptions(5)).toEqual([4, 5])
    expect(pairOptions(12)).toEqual([4, 6, 8, 10, 12])
    expect(pairOptions(17)).toEqual([4, 6, 8, 10, 12, 15, 16])
    expect(pairOptions(23)).toEqual([4, 6, 8, 10, 12, 15, 18, 20, 22])
    expect(pairOptions(25)).toEqual([4, 6, 8, 10, 12, 15, 18, 20, 24, 25])
    expect(pairOptions(0, 3, true, 'classic')).toEqual([4, 6, 8, 10, 12, 15, 18, 20])
    expect(pairOptions(0, 3, false, 'party')).toEqual([4, 6, 8, 10, 12, 15, 18])
    expect(pairOptions(0, 3, true, 'party')).toEqual([6, 8, 10, 12, 15, 18, 20, 21])
    expect(pairOptions(2, 3, true, 'party')).toEqual([5])
    expect(pairOptions(4, 3, true, 'classic')).toEqual([4, 6])
  })

  it('picks preferred pairCount when available or closest to 12 otherwise', () => {
    expect(pairCount(0)).toBe(12)
    expect(pairCount(0, 8)).toBe(8)
    expect(pairCount(0, 99)).toBe(12)
    expect(pairCount(7, 12)).toBe(7)
    expect(pairCount(1, 12)).toBe(0)
    expect(pairCount(0, 12, 3, true, 'party')).toBe(12)
    expect(pairCount(2, 12, 3, true, 'party')).toBe(5)
  })

  it('replaces photo pairs with specials and Mystery Present in deckBreakdown', () => {
    expect(deckBreakdown(12, 1, true, 'party')).toEqual({
      totalPairs: 12, photoPairs: 12, specialPairs: 0, giftPairs: 0, cards: 24,
    })
    expect(deckBreakdown(12, 3, true, 'classic')).toEqual({
      totalPairs: 12, photoPairs: 10, specialPairs: 2, giftPairs: 0, cards: 24,
    })
    expect(deckBreakdown(12, 3, true, 'party')).toEqual({
      totalPairs: 12, photoPairs: 9, specialPairs: 2, giftPairs: 1, cards: 24,
    })
  })
})

describe('newGame deck construction', () => {
  it('throws when no active players or fewer than 2 photos', () => {
    const noActive = makeConfig({ roster: [{ name: 'Alex', active: false }] })
    expect(() => newGame(noActive, [], makeRng(1))).toThrow()
    expect(() => newGame(makeConfig(), ['only-one.jpg'], makeRng(1))).toThrow()
  })

  it('uses 18 sample faces when photos list is empty', () => {
    const game = newGame(makeConfig({ pairs: 18, special: false }), [], makeRng(2))
    expect(game.deck).toHaveLength(36)
    const counts = new Map<Card['id'], number>()
    for (const card of game.deck) {
      expect(card.img).toBeUndefined()
      expect(card.owner).toBeNull()
      expect(typeof card.id).toBe('number')
      counts.set(card.id, (counts.get(card.id) ?? 0) + 1)
    }
    expect(counts.size).toBe(18)
    for (const n of counts.values()) expect(n).toBe(2)
  })

  it('uses custom photo URLs and replaces photo pairs with santa and grinch in multiplayer', () => {
    const photos = ['asset://p0.jpg', 'asset://p1.jpg', 'asset://p2.jpg', 'asset://p3.jpg']
    const small = newGame(makeConfig({ pairs: 4, special: true }), photos, makeRng(3))
    expect(small.deck).toHaveLength(8)
    const smallPhotoCards = small.deck.filter(c => typeof c.id === 'number')
    expect(smallPhotoCards).toHaveLength(4)
    for (const card of smallPhotoCards) {
      expect(card.img).toBe(photos[card.id as number])
    }
    expect(findPair(small, 'santa')).toHaveLength(2)
    expect(findPair(small, 'grinch')).toHaveLength(2)

    const full = newGame(makeConfig({ pairs: 6, special: true }), photos, makeRng(3))
    expect(full.deck).toHaveLength(12)
    expect(full.deck.filter(c => typeof c.id === 'number')).toHaveLength(8)
    expect(findPair(full, 'santa')).toHaveLength(2)
    expect(findPair(full, 'grinch')).toHaveLength(2)
  })
})

describe('sneak peek, closing lock, and pause', () => {
  it('locks flips during 5000ms peek and 500ms closing, then enters turn', () => {
    const game = newGame(makeConfig({ timer: 15 }), [], makeRng(4))
    expect(game.phase).toBe('peek')
    expect(game.remaining).toBe(5000)
    expect(game.message).toBe('Sneak peek! Cards flip back in 5')
    expect(flip(game, 0)).toEqual([])

    advance(game, 1500, makeRng(4))
    expect(game.phase).toBe('peek')
    expect(game.remaining).toBe(3500)
    expect(game.message).toBe('Sneak peek! Cards flip back in 4')

    expect(advance(game, 3500, makeRng(4))).toEqual([{ sound: 'deal' }])
    expect(game.phase).toBe('closing')
    expect(game.remaining).toBe(500)
    expect(game.message).toBe('Ready?')
    expect(flip(game, 0)).toEqual([])

    advance(game, 500, makeRng(4))
    expect(game.phase).toBe('turn')
    expect(game.remaining).toBe(15000)
    expect(game.message).toBe(`Santa picked ${game.players[game.cur]} to go first!`)
  })

  it('freezes timers and rejects flips while paused', () => {
    const game = newGame(makeConfig({ timer: 20 }), [], makeRng(5))
    game.paused = true
    expect(advance(game, 3000, makeRng(5))).toEqual([])
    expect(game.phase).toBe('peek')
    expect(game.remaining).toBe(5000)

    game.paused = false
    startTurn(game, makeRng(5))
    expect(game.phase).toBe('turn')

    game.paused = true
    expect(flip(game, 0)).toEqual([])
    expect(advance(game, 5000, makeRng(5))).toEqual([])
    expect(game.remaining).toBe(20000)

    game.paused = false
    advance(game, 2000, makeRng(5))
    expect(game.remaining).toBe(18000)
  })
})

describe('shuffle-bag turn fairness', () => {
  it('keeps inactive seats fixed and uses a manually shuffled order for one opening bag', () => {
    const config = makeConfig()
    config.roster[1].active = false
    const [alex, sam, jo] = config.roster
    config.roster = randomizeActivePlayers(config.roster, () => .99)
    expect(config.roster).toEqual([jo, sam, alex])
    const manual = newGame(config, [], () => 0, { useRosterOrder: true })
    expect([manual.cur, ...manual.bag]).toEqual([0, 1])
    const next = newGame(config, [], () => 0)
    expect([next.cur, ...next.bag]).toEqual([1, 0])
  })

  it('holds the full turn timer and blocks flips until each multiplayer handoff is confirmed', () => {
    const rng = makeRng()
    const game = newGame(makeConfig(), [], rng)
    const wait = (ms: number) => advance(game, ms, rng, true)
    const confirm = () => {
      game.handoff = undefined
      game.paused = false
    }
    wait(6500)
    expect(game.handoff).toBe('closing')
    expect(game.paused).toBe(true)
    expect(flip(game, 0)).toEqual([])
    wait(60000)
    expect(game.remaining).toBe(20000)
    confirm()
    wait(21000)
    expect(game.handoff).toBe('turn')
    expect(game.remaining).toBe(20000)
    confirm()
    for (const index of findMismatchPair(game)) flip(game, index)
    wait(3000)
    expect(game.handoff).toBe('zoom')
    expect(game.remaining).toBe(20000)
    confirm()
    for (let n = 1; n <= 3; n++) {
      for (const index of findUnmatchedPair(game)) flip(game, index)
      wait(2000)
      expect(game.paused).toBe(false)
    }
    wait(1400)
    expect(game.handoff).toBe('cap')
    expect(game.remaining).toBe(20000)
  })

  it('starts solo play without a controller prompt', () => {
    const game = newGame(makeConfig({ roster: [{ name: 'Solo', active: true }] }), [])
    advance(game, 6000, makeRng(), true)
    expect(game.paused).toBe(false)
    expect(game.handoff).toBeUndefined()
    expect(flip(game, 0)).toEqual([{ sound: 'flip' }])
  })

  it('gives every player one turn per round and never repeats across round boundaries', () => {
    const rng = () => 0 // deterministic worst-case shuffle to exercise boundary anti-repeat
    const game = newGame(makeConfig({ timer: 10 }), [], rng)
    startTurn(game, rng)

    const order: number[] = [game.cur]
    for (let i = 0; i < 8; i++) {
      advance(game, 10000, rng) // time out to pass turn
      order.push(game.cur)
    }

    for (let round = 0; round < 3; round++) {
      const slice = order.slice(round * 3, round * 3 + 3).sort()
      expect(slice).toEqual([0, 1, 2])
    }
    for (let i = 1; i < order.length; i++) {
      expect(order[i]).not.toBe(order[i - 1])
    }
  })
})

describe('scoring, streaks, and 1.2s streak cap', () => {
  it('awards +1, +2, +3 on consecutive matches then holds 1.2s cap before passing turn', () => {
    const rng = makeRng(10)
    const game = newGame(makeConfig({ pairs: 6, special: false, timer: 20 }), [], rng)
    startTurn(game, rng)
    const actor = game.cur

    // Match 1 -> +1
    const [a1, a2] = findUnmatchedPair(game)
    expect(flip(game, a1)).toEqual([{ sound: 'flip' }])
    expect(flip(game, a2)).toEqual([{ sound: 'flip' }])
    expect(game.scores[actor]).toBe(1)
    expect(game.streak).toBe(1)
    expect(game.phase).toBe('flip')
    expect(game.remaining).toBe(350)

    expect(advance(game, 349, rng)).toEqual([])
    game.paused = true
    expect(advance(game, 1000, rng)).toEqual([])
    game.paused = false
    expect(advance(game, 1, rng)).toEqual([{ sound: 'match', streak: 1 }])
    expect(game.phase).toBe('zoom')
    expect(game.remaining).toBe(1650)

    const close1 = advance(game, 1650, rng)
    expect(getFeedback(close1)).toBeUndefined()
    expect(game.phase).toBe('turn')
    expect(game.cur).toBe(actor)

    // Match 2 -> +2 (total 3)
    const [b1, b2] = findUnmatchedPair(game)
    flip(game, b1)
    expect(flip(game, b2)).toEqual([{ sound: 'flip' }])
    expect(game.scores[actor]).toBe(3)
    expect(game.streak).toBe(2)

    const close2 = advance(game, 2000, rng)
    expect(close2[0]).toEqual({ sound: 'streak', streak: 2 })
    expect(getFeedback(close2)).toEqual({ actor, title: 'Streak ×2!', detail: '+2 points' })
    expect(game.phase).toBe('turn')
    expect(game.cur).toBe(actor)

    // Match 3 -> +3 (total 6), enters 1.2s cap
    const [c1, c2] = findUnmatchedPair(game)
    flip(game, c1)
    expect(flip(game, c2)).toEqual([{ sound: 'flip' }])
    expect(game.scores[actor]).toBe(6)
    expect(game.streak).toBe(3)

    const close3 = advance(game, 2000, rng)
    expect(close3[0]).toEqual({ sound: 'streak', streak: 3 })
    expect(getFeedback(close3)).toEqual({ actor, title: 'Streak ×3!', detail: '+3 points' })
    expect(game.phase).toBe('cap')
    expect(game.remaining).toBe(1200)
    expect(game.message).toBe('Streak maxed!')

    advance(game, 1200, rng)
    expect(game.phase).toBe('turn')
    expect(game.cur).not.toBe(actor)
    expect(game.streak).toBe(0)
    expect(game.message).toContain('Streak maxed!')
  })
})

describe('special cards: Santa and Grinch', () => {
  it('Santa resets streak at cap so the same player continues', () => {
    const rng = makeRng(20)
    const game = newGame(makeConfig({ pairs: 6, special: true }), [], rng)
    startTurn(game, rng)
    const actor = game.cur

    // Build streak to 2 with regular pairs
    for (let i = 0; i < 2; i++) {
      const [p1, p2] = findUnmatchedPair(game, true)
      flip(game, p1)
      flip(game, p2)
      advance(game, 2000, rng)
    }
    expect(game.streak).toBe(2)
    expect(game.scores[actor]).toBe(3)

    // 3rd match is Santa -> scores +3, then zoom close resets streak to 0 and avoids cap
    const [s1, s2] = findPair(game, 'santa')
    flip(game, s1)
    flip(game, s2)
    expect(game.scores[actor]).toBe(6)
    expect(game.streak).toBe(3)

    const events = advance(game, 2000, rng)
    expect(getSounds(events)).toContain('santa')
    expect(getFeedback(events)).toEqual({
      actor,
      special: 'santa',
      title: 'Ho ho ho! Fresh streak!',
      detail: `${game.players[actor]} goes again`,
    })
    expect(game.streak).toBe(0)
    expect(game.phase).toBe('turn')
    expect(game.cur).toBe(actor)
  })

  it('Grinch steals 0 when no other player has points, resolved on zoom close', () => {
    const rng = makeRng(21)
    const game = newGame(makeConfig({ pairs: 4, special: true }), [], rng)
    startTurn(game, rng)
    const actor = game.cur

    const [g1, g2] = findPair(game, 'grinch')
    flip(game, g1)
    flip(game, g2)
    expect(game.scores[actor]).toBe(1)

    const events = advance(game, 2000, rng)
    expect(getSounds(events)).toContain('grinch')
    expect(getFeedback(events)).toEqual({
      actor,
      special: 'grinch',
      title: 'The Grinch strikes!',
      stolen: 0,
      detail: 'Nobody had points to steal',
    })
    expect(game.scores[actor]).toBe(1)
  })

  it('Grinch steals 1 when leader has 1 point and only transfers on zoom close', () => {
    const rng = makeRng(22)
    const game = newGame(makeConfig({ pairs: 4, special: true }), [], rng)
    startTurn(game, rng)
    const actor = game.cur
    const victim = (actor + 1) % game.players.length
    game.scores[victim] = 1

    const [g1, g2] = findPair(game, 'grinch')
    flip(game, g1)
    flip(game, g2)
    advance(game, 350, rng)
    // Still in zoom: steal has not happened yet
    expect(game.phase).toBe('zoom')
    expect(game.scores[victim]).toBe(1)
    expect(game.scores[actor]).toBe(1)

    const events = advance(game, 1650, rng)
    expect(getSounds(events)).toContain('grinch')
    expect(getFeedback(events)).toEqual({
      actor,
      special: 'grinch',
      title: 'The Grinch strikes!',
      victim,
      stolen: 1,
      detail: `${game.players[actor]} stole 1 from ${game.players[victim]}`,
    })
    expect(game.scores[victim]).toBe(0)
    expect(game.scores[actor]).toBe(2)
  })

  it('Grinch steals 2 from the highest-scoring other player when leader has 2+ points', () => {
    const rng = makeRng(23)
    const game = newGame(makeConfig({ pairs: 4, special: true }), [], rng)
    startTurn(game, rng)
    const actor = game.cur
    const other1 = (actor + 1) % game.players.length
    const other2 = (actor + 2) % game.players.length
    game.scores[other1] = 3
    game.scores[other2] = 5

    const [g1, g2] = findPair(game, 'grinch')
    flip(game, g1)
    flip(game, g2)
    const events = advance(game, 2000, rng)

    expect(getFeedback(events)).toEqual({
      actor,
      special: 'grinch',
      title: 'The Grinch strikes!',
      victim: other2,
      stolen: 2,
      detail: `${game.players[actor]} stole 2 from ${game.players[other2]}`,
    })
    expect(game.scores[other2]).toBe(3)
    expect(game.scores[other1]).toBe(3)
    expect(game.scores[actor]).toBe(3)
  })
})

describe('solo mode exceptions', () => {
  it('disables timer, specials, and streak cap and keeps cur at 0', () => {
    const rng = makeRng(30)
    const soloConfig = makeConfig({
      roster: [{ name: 'Alex', active: true }],
      pairs: 4,
      timer: 20,
      special: true,
    })
    const game = newGame(soloConfig, [], rng)
    expect(game.timer).toBe(0)
    expect(game.deck).toHaveLength(8)
    expect(game.deck.some(c => c.id === 'santa' || c.id === 'grinch')).toBe(false)

    startTurn(game, rng)
    expect(game.cur).toBe(0)
    expect(game.remaining).toBe(0)
    expect(game.message).toBe('Alex’s turn')

    // 3 consecutive matches award +1 each and never trigger cap
    for (let i = 0; i < 3; i++) {
      const [p1, p2] = findUnmatchedPair(game)
      flip(game, p1)
      expect(flip(game, p2)).toEqual([{ sound: 'flip' }])
      expect(advance(game, 2000, rng)).toContainEqual({ sound: 'match', streak: 1 })
      expect(game.phase).toBe('turn')
      expect(game.cur).toBe(0)
    }
    expect(game.scores[0]).toBe(3)
  })
})

describe('invalid flips, configurable miss delays, and timer expiry', () => {
  it('ignores invalid flips (out of bounds, duplicate open, owned, non-turn phase)', () => {
    const rng = makeRng(40)
    const game = newGame(makeConfig({ pairs: 4 }), [], rng)
    startTurn(game, rng)

    expect(flip(game, -1)).toEqual([])
    expect(flip(game, game.deck.length)).toEqual([])

    const [p1, p2] = findUnmatchedPair(game)
    expect(flip(game, p1)).toEqual([{ sound: 'flip' }])
    expect(flip(game, p1)).toEqual([]) // already open
    flip(game, p2)
    expect(game.phase).toBe('flip')
    expect(flip(game, 0)).toEqual([]) // non-turn phase

    advance(game, 2000, rng)
    expect(game.phase).toBe('turn')
    expect(flip(game, p1)).toEqual([]) // already owned
  })

  it('respects configurable miss reveal delays (1s and 3s) before passing turn', () => {
    for (const reveal of [1, 3]) {
      const rng = makeRng(41)
      const game = newGame(makeConfig({ pairs: 4, reveal }), [], rng)
      startTurn(game, rng)
      const actor = game.cur

      const [m1, m2] = findMismatchPair(game)
      flip(game, m1)
      expect(flip(game, m2)).toEqual([{ sound: 'flip' }])
      expect(advance(game, 350, rng)).toEqual([{ sound: 'miss' }])
      expect(game.phase).toBe('zoom')
      expect(game.remaining).toBe(reveal * 1000)
      expect(game.open).toEqual([m1, m2])

      advance(game, reveal * 1000 - 1, rng)
      expect(game.phase).toBe('zoom')
      advance(game, 1, rng)
      expect(game.phase).toBe('turn')
      expect(game.open).toEqual([])
      expect(game.cur).not.toBe(actor)
      expect(game.message).toContain('No match.')
    }
  })

  it('expires timer after flipping a single card, emits ticks under 5s, and supports timer Off (0)', () => {
    const rng = makeRng(42)
    const timed = newGame(makeConfig({ pairs: 4, timer: 10 }), [], rng)
    startTurn(timed, rng)
    const actor = timed.cur

    flip(timed, 0)
    expect(timed.open).toEqual([0])

    const ticks: string[] = []
    for (let i = 0; i < 10; i++) {
      ticks.push(...getSounds(advance(timed, 1000, rng)))
    }
    expect(ticks).toEqual(['tick', 'tick', 'tick', 'tick'])
    expect(timed.open).toEqual([])
    expect(timed.cur).not.toBe(actor)
    expect(timed.message).toContain('Time’s up!')

    const untimed = newGame(makeConfig({ pairs: 4, timer: 0 }), [], makeRng(43))
    startTurn(untimed, makeRng(43))
    const untimedActor = untimed.cur
    expect(untimed.remaining).toBe(0)
    expect(advance(untimed, 60000, makeRng(43))).toEqual([])
    expect(untimed.phase).toBe('turn')
    expect(untimed.cur).toBe(untimedActor)
  })
})

describe('win transition and tied ranking', () => {
  it('transitions to finish (600ms) then won with win sound after last pair', () => {
    const rng = makeRng(50)
    const game = newGame(makeConfig({ pairs: 2 }), ['a.jpg', 'b.jpg'], rng)
    startTurn(game, rng)

    const [p1, p2] = findUnmatchedPair(game)
    flip(game, p1)
    flip(game, p2)
    advance(game, 2000, rng)

    const [q1, q2] = findUnmatchedPair(game)
    flip(game, q1)
    flip(game, q2)
    advance(game, 2000, rng)
    expect(game.phase).toBe('finish')
    expect(game.remaining).toBe(600)
    expect(game.message).toBe('All matched!')

    const winEvents = advance(game, 600, rng)
    expect(game.phase).toBe('won')
    expect(winEvents).toEqual([{ sound: 'win' }])
  })

  it('computes competition rankings with ties', () => {
    const game = newGame(
      makeConfig({
        roster: [
          { name: 'Alex', active: true },
          { name: 'Sam', active: true },
          { name: 'Jo', active: true },
          { name: 'Pat', active: true },
        ],
      }),
      [],
      makeRng(51),
    )
    game.scores = [5, 8, 5, 2]
    expect(rank(game)).toEqual([
      { name: 'Sam', index: 1, score: 8, rank: 1 },
      { name: 'Alex', index: 0, score: 5, rank: 2 },
      { name: 'Jo', index: 2, score: 5, rank: 2 },
      { name: 'Pat', index: 3, score: 2, rank: 4 },
    ])

    game.scores = [4, 4, 4, 1]
    expect(rank(game).map(r => r.rank)).toEqual([1, 1, 1, 4])
  })
})

describe('Party Mode Mystery Present integration', () => {
  it('replaces photo pairs with a gift pair in multiplayer Party Mode and falls back to Classic in solo', () => {
    const party = newGame(makeConfig({ pairs: 6, special: true, mode: 'party' }), [], makeRng(60))
    expect(party.mode).toBe('party')
    expect(party.deck).toHaveLength(12) // 3 photo + 2 special + 1 gift = 6 total pairs
    expect(party.deck.filter(c => typeof c.id === 'number')).toHaveLength(6)
    expect(findPair(party, 'gift')).toHaveLength(2)
    expect(deckCardCount(6, 3, true, 'party')).toBe(12)

    const soloParty = newGame(
      makeConfig({ roster: [{ name: 'Alex', active: true }], pairs: 4, special: true, mode: 'party' }),
      [],
      makeRng(61),
    )
    expect(soloParty.mode).toBe('classic')
    expect(soloParty.deck).toHaveLength(8)
    expect(soloParty.deck.some(c => c.id === 'gift')).toBe(false)
  })

  it('replaces photo pairs while respecting deck capacity, effect count, and mode', () => {
    for (const [requested, expected] of [[1, 1], [3, 3], [5, 5], [99, 5], [0, 1], [-3, 1], [1.5, 1]]) {
      const game = newGame(makeConfig({ pairs: 12, mode: 'party', giftPairs: requested, special: true }))
      expect(game.deck).toHaveLength(24)
      expect(game.deck.filter(c => c.id === 'gift')).toHaveLength(2 * expected)
      expect(game.deck.filter(c => typeof c.id === 'number')).toHaveLength(20 - 2 * expected)
      expect(new Set(game.deck).size).toBe(24)
    }
    expect(deckBreakdown(6, 3, true, 'party', 5)).toMatchObject({ giftPairs: 2, photoPairs: 2 })
    expect(deckBreakdown(6, 3, false, 'party', 5)).toMatchObject({ giftPairs: 4, photoPairs: 2 })
    expect(deckBreakdown(12, 1, true, 'party', 5).giftPairs).toBe(0)
    expect(deckBreakdown(12, 3, true, 'classic', 5).giftPairs).toBe(0)
    const tiny = newGame(makeConfig({ mode: 'party', giftPairs: 5 }), ['a', 'b'])
    expect(tiny.deck.filter(c => c.id === 'gift')).toHaveLength(2)
    expect(tiny.deck.filter(c => c.img)).toHaveLength(4)
  })

  it('finishes with five unique surprises even if all presents are matched last', () => {
    for (const giftsFirst of [true, false]) {
      for (let seed = 1; seed <= 40; seed++) {
        const rng = makeRng(seed)
        const game = newGame(makeConfig({ pairs: 8, giftPairs: 5, mode: 'party' }), [], rng)
        startTurn(game, rng)
        const draws = new Set<string>()
        for (let match = 0; match < 8; match++) {
          expect(game.phase).toBe('turn')
          const presents = game.deck.flatMap((c, i) => c.id === 'gift' && c.owner === null ? [i] : [])
          const useGift = giftsFirst ? match < 5 : match >= 3
          const [a, b] = useGift ? [presents[0], presents.at(-1)!] : findUnmatchedPair(game)
          flip(game, a)
          flip(game, b)
          advance(game, 2000, rng)
          if (useGift) {
            expect(game.phase).toBe('gift')
            const pending = game.pendingGift!
            expect(draws.has(pending.effect)).toBe(false)
            draws.add(pending.effect)
            expect(resolveGift(game, pending.targets[0], rng).length).toBeGreaterThan(0)
            expect(game.usedGiftEffects).toEqual([...draws])
          }
          if (game.phase === 'miracle' || game.phase === 'snowstorm') advance(game, game.remaining, rng)
          if (game.phase === 'cap') advance(game, game.remaining, rng)
        }
        expect(draws.size).toBe(5)
        expect(game.scores.every(score => score >= 0)).toBe(true)
        expect(game.found).toBe(8)
        advance(game, 600, rng)
        expect(game.phase).toBe('won')
      }
    }
  })

  it('freezes turn timer during gift choice, supports B back without rerolling, pause, and invalid target rejection', () => {
    const rng = makeRng(62)
    const game = newGame(makeConfig({ pairs: 4, special: false, mode: 'party', timer: 15 }), [], rng)
    startTurn(game, rng)
    const actor = game.cur
    const opponent = (actor + 1) % game.players.length
    game.scores[opponent] = 3

    const [g1, g2] = findPair(game, 'gift')
    flip(game, g1)
    flip(game, g2)
    // Choose a deterministic RNG value that picks 'naughty_list' (index 1 of 5 eligible effects: 0.25)
    const zoomEvents = advance(game, 2000, () => 0.25)
    expect(getSounds(zoomEvents)).toContain('gift')
    expect(game.phase).toBe('gift')
    expect(game.remaining).toBe(0)
    expect(game.pendingGift?.effect).toBe('naughty_list')
    expect(game.pendingGift?.step).toBe('intro')

    // Board flips are disabled and advancing time does not expire turn timer.
    const [u1] = findUnmatchedPair(game)
    expect(flip(game, u1)).toEqual([])
    expect(advance(game, 60000, rng)).toEqual([])
    expect(game.phase).toBe('gift')

    // Step to target, then back to intro without rerolling.
    expect(stepGift(game, 'target')).toBe(true)
    expect(game.pendingGift?.step).toBe('target')
    expect(stepGift(game, 'intro')).toBe(true)
    expect(game.pendingGift?.effect).toBe('naughty_list')

    // Pause blocks gift controls; resume restores them.
    game.paused = true
    expect(stepGift(game, 'target')).toBe(false)
    expect(resolveGift(game, opponent)).toEqual([])
    game.paused = false

    // Invalid targets (self, out-of-range, 0-score opponent) rejected cleanly.
    const zeroOpponent = (actor + 2) % game.players.length
    expect(resolveGift(game, actor)).toEqual([])
    expect(resolveGift(game, zeroOpponent)).toEqual([])
    expect(resolveGift(game, 99)).toEqual([])
    expect(game.phase).toBe('gift')
    expect(game.scores[opponent]).toBe(3)

    expect(game.usedGiftEffects).toEqual([])

    // Valid target resolves Naughty List (-1, nobody receives it) and resumes actor's turn.
    const res = resolveGift(game, opponent)
    expect(getSounds(res)).toContain('gift_mischief')
    expect(game.scores[opponent]).toBe(2)
    expect(game.scores[actor]).toBe(1) // only original match point
    expect(game.pendingGift).toBeNull()
    expect(game.phase).toBe('turn')
    expect(game.cur).toBe(actor)
    expect(game.remaining).toBe(15000)
  })

  it('Double Trouble doubles next match across turns while excluding Grinch steals', () => {
    const rng = makeRng(63)
    const game = newGame(makeConfig({ pairs: 5, special: true, mode: 'party', timer: 20 }), [], rng)
    startTurn(game, rng)
    const actor = game.cur

    // Match gift and roll Double Trouble (index 0 -> rng 0)
    const [g1, g2] = findPair(game, 'gift')
    flip(game, g1)
    flip(game, g2)
    advance(game, 2000, () => 0)
    expect(game.pendingGift?.effect).toBe('double_trouble')
    resolveGift(game)
    expect(game.multipliers[actor]).toBe(2)

    // Miss to pass turn; multiplier must persist for actor!
    const [m1, m2] = findMismatchPair(game)
    flip(game, m1)
    flip(game, m2)
    advance(game, 2350, rng)
    expect(game.cur).not.toBe(actor)
    expect(game.multipliers[actor]).toBe(2)

    // Give another player points and advance turns until actor is up again.
    const victim = (actor + 1) % game.players.length
    game.scores[victim] = 4
    while (game.cur !== actor) {
      advance(game, 20000, rng)
    }

    // Actor matches Grinch: base +1 is doubled to +2, multiplier consumed, Grinch steals 2 (NOT doubled!)
    const scoreBefore = game.scores[actor]
    const [gr1, gr2] = findPair(game, 'grinch')
    flip(game, gr1)
    flip(game, gr2)
    expect(game.multipliers[actor]).toBe(1)
    expect(game.scores[actor]).toBe(scoreBefore + 2) // 1 * 2 base
    advance(game, 2000, rng)
    expect(game.scores[actor]).toBe(scoreBefore + 4) // +2 steal (not doubled)
    expect(game.scores[victim]).toBe(2)
  })

  it('resolves gift before streak cap on 3rd consecutive match and before win on last pair', () => {
    const rng = makeRng(64)
    const game = newGame(makeConfig({ pairs: 4, special: false, mode: 'party' }), [], rng)
    startTurn(game, rng)
    const actor = game.cur

    // Two regular matches -> streak 2
    for (let i = 0; i < 2; i++) {
      const [p1, p2] = findUnmatchedPair(game, true)
      flip(game, p1)
      flip(game, p2)
      advance(game, 2000, rng)
    }
    expect(game.streak).toBe(2)

    // 3rd match is gift -> resolves gift FIRST, then enters cap (1200ms)
    const [g1, g2] = findPair(game, 'gift')
    flip(game, g1)
    flip(game, g2)
    advance(game, 2000, () => 0) // double_trouble
    expect(game.phase).toBe('gift')
    resolveGift(game)
    expect(game.phase).toBe('cap')
    expect(game.remaining).toBe(1200)
    advance(game, 1200, rng)
    expect(game.cur).not.toBe(actor)

    // Now test last-pair gift allows only score effects before final ranking.
    const lastGame = newGame(makeConfig({ pairs: 2, special: false, mode: 'party' }), ['a.jpg', 'b.jpg'], rng)
    startTurn(lastGame, rng)
    const lastActor = lastGame.cur
    const ally = (lastActor + 1) % lastGame.players.length
    for (let i = 0; i < 2; i++) {
      const [p1, p2] = findUnmatchedPair(lastGame, true)
      flip(lastGame, p1)
      flip(lastGame, p2)
      advance(lastGame, 2000, rng)
    }
    const [lg1, lg2] = findPair(lastGame, 'gift')
    flip(lastGame, lg1)
    flip(lastGame, lg2)
    // Opponents have 0 score -> only Secret Santa qualifies on last pair!
    advance(lastGame, 2000, () => 0)
    expect(lastGame.phase).toBe('gift')
    expect(lastGame.pendingGift?.effect).toBe('secret_santa')
    resolveGift(lastGame, ally)
    expect(lastGame.scores[ally]).toBe(2)
    expect(lastGame.phase).toBe('finish')
    advance(lastGame, 600, rng)
    expect(lastGame.phase).toBe('won')
  })

  it('runs Christmas Miracle (3s reveal without counting flips) and Snowstorm (valid in-place shuffle)', () => {
    const rng = makeRng(65)
    const miracleGame = newGame(makeConfig({ pairs: 4, special: false, mode: 'party' }), [], rng)
    startTurn(miracleGame, rng)
    const [g1, g2] = findPair(miracleGame, 'gift')
    flip(miracleGame, g1)
    flip(miracleGame, g2)
    // Eligible when all opponents at 0: [double_trouble, christmas_miracle, secret_santa, snowstorm] -> index 1 = 0.3
    advance(miracleGame, 2000, () => 0.3)
    expect(miracleGame.pendingGift?.effect).toBe('christmas_miracle')
    const attemptsBefore = miracleGame.turnAttempts
    resolveGift(miracleGame, undefined, rng)
    expect(miracleGame.phase).toBe('miracle')
    expect(miracleGame.remaining).toBe(3000)
    expect(miracleGame.miracle).toHaveLength(4)
    expect(miracleGame.turnAttempts).toBe(attemptsBefore)
    expect(flip(miracleGame, miracleGame.miracle[0])).toEqual([])
    advance(miracleGame, 3000, rng)
    expect(miracleGame.miracle).toEqual([])
    expect(miracleGame.phase).toBe('turn')

    // Snowstorm: index 3 of 4 -> 0.9
    const stormGame = newGame(makeConfig({ pairs: 4, special: false, mode: 'party' }), [], makeRng(66))
    startTurn(stormGame, makeRng(66))
    const [p1, p2] = findUnmatchedPair(stormGame, true)
    flip(stormGame, p1)
    flip(stormGame, p2)
    advance(stormGame, 2000, makeRng(66))
    const matchedOwner = stormGame.deck[p1].owner
    const matchedId = stormGame.deck[p1].id

    const [sg1, sg2] = findPair(stormGame, 'gift')
    flip(stormGame, sg1)
    flip(stormGame, sg2)
    advance(stormGame, 2000, () => 0.9)
    expect(stormGame.pendingGift?.effect).toBe('snowstorm')
    const deckRef = stormGame.deck
    resolveGift(stormGame, undefined, makeRng(67))
    expect(stormGame.deck).toBe(deckRef) // preserved in-place for DOM focus!
    expect(stormGame.deckRevision).toBe(1)
    expect(stormGame.deck[p1].owner).toBe(matchedOwner)
    expect(stormGame.deck[p1].id).toBe(matchedId)
    expect(stormGame.phase).toBe('snowstorm')
    advance(stormGame, 900, makeRng(67))
    expect(stormGame.phase).toBe('turn')
  })
})

describe('Lucky Elf tracking and multi-round tournament integration', () => {
  it('does not let Santa create a second first-attempt Lucky Elf credit on the same turn', () => {
    const rng = makeRng(70)
    const game = newGame(makeConfig({ pairs: 5, special: true }), [], rng)
    startTurn(game, rng)
    const actor = game.cur

    // First attempt of turn: match Santa -> luckyElves = 1, streak resets to 0
    const [s1, s2] = findPair(game, 'santa')
    flip(game, s1)
    flip(game, s2)
    advance(game, 2000, rng)
    expect(game.streak).toBe(0)
    expect(game.stats[actor].luckyElves).toBe(1)
    expect(game.turnAttempts).toBe(1)

    // Second match on same turn after Santa reset: streak = 1, but NOT a first attempt!
    const [p1, p2] = findUnmatchedPair(game, true)
    flip(game, p1)
    flip(game, p2)
    advance(game, 2000, rng)
    expect(game.stats[actor].luckyElves).toBe(1)
    expect(game.stats[actor].matches).toBe(2)
  })

  it('completes a 3-round tournament with locked settings and computes awards cleanly', () => {
    const base = makeConfig({
      roster: [
        { id: 'f-1', name: 'Alex', active: true },
        { id: 'f-2', name: 'Alex', active: true }, // duplicate names supported!
      ],
      pairs: 2,
      special: false,
      timer: 10,
      series: 3,
      mode: 'classic',
    })
    let series = createSeries(base, ['a.jpg', 'b.jpg'])
    const rng = makeRng(71)

    for (let r = 0; r < 3; r++) {
      const setup = getNextRoundSetup(series, base)
      const roundGame = newGame(setup.config, setup.photos, rng, setup.options)
      startTurn(roundGame, rng)
      while (roundGame.phase !== 'won') {
        if (roundGame.phase === 'turn') {
          const [a, b] = findUnmatchedPair(roundGame, false)
          flip(roundGame, a)
          flip(roundGame, b)
        }
        advance(roundGame, 2600, rng)
      }
      const recorded = recordRound(series, roundGame)
      expect(recorded.recorded).toBe(true)
      // Duplicate round recording is ignored
      expect(recordRound(recorded.series, roundGame).recorded).toBe(false)
      series = recorded.series
    }

    expect(series.finished).toBe(true)
    const awards = computeAwards(series)
    expect(awards.some(a => a.id === 'champion')).toBe(true)
    expect(awards.some(a => a.id === 'photographic_memory')).toBe(true)
    expect(awards.some(a => a.id === 'lucky_elf')).toBe(true)
    expect(awards.some(a => a.id === 'the_grinch')).toBe(false) // 0 steals omitted
    expect(awards.some(a => a.id === 'christmas_coma')).toBe(false) // 0 timeouts omitted
  })
})
