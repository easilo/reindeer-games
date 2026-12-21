import { describe, expect, it } from 'vitest'
import { newGame } from './gameState'
import {
  applyGiftEffect, canRearrangeUnmatched, eligibleGiftEffects, eligibleGiftTargets,
  GIFT_CATALOG, pickMiracleCards, rollGiftEffect, shuffleUnmatchedDeck,
} from './party'
import type { Card, GameState, GiftEffectId, PendingGift } from './types'

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

function fixture(names = ['Ada', 'Bo', 'Cy']) {
  const game = newGame({
    roster: names.map(name => ({ name, active: true })),
    mode: 'party', pairs: 4, timer: 10, reveal: 2, special: true,
    musicMode: 'off', volume: 0, sfx: false, voice: '',
  }, [], seeded(12))
  game.cur = 1 % names.length
  game.scores = names.map((_, i) => [1, 5, 0][i])
  const ids: Card['id'][] = [0, 'gift', 0, 1, 'santa', 'gift', 1, 'santa']
  game.deck = ids.map(id => ({
    id, img: typeof id === 'number' ? 'photo-' + id : undefined,
    owner: id === 'gift' ? game.cur : null,
  }))
  return game
}

function gift(game: GameState, effect: GiftEffectId): PendingGift {
  return {
    effect, actor: game.cur, ...GIFT_CATALOG[effect],
    targets: eligibleGiftTargets(game, effect), step: 'intro',
  }
}

describe('gift selection', () => {
  it('maps each equal interval to its effect and captures the actor and targets', () => {
    const game = fixture()
    const effects: GiftEffectId[] = [
      'double_trouble', 'naughty_list', 'christmas_miracle', 'secret_santa', 'snowstorm',
    ]
    expect(eligibleGiftEffects(game)).toEqual(effects)
    effects.forEach((effect, i) => {
      const pending = rollGiftEffect(game, () => (i + 0.5) / effects.length)
      expect(pending).toEqual(gift(game, effect))
      expect(pending?.targets).toEqual(i === 1 ? [0] : i === 3 ? [0, 2] : [])
    })
    expect(rollGiftEffect(game, () => -1)?.effect).toBe('double_trouble')
    expect(rollGiftEffect(game, () => 1)?.effect).toBe('snowstorm')
    expect(rollGiftEffect(game, seeded(9))).toEqual(rollGiftEffect(game, seeded(9)))
  })

  it('allows only applicable score effects after the final pair', () => {
    const game = fixture()
    game.deck.forEach(card => { card.owner = 0 })
    expect(eligibleGiftEffects(game)).toEqual(['naughty_list', 'secret_santa'])
    game.scores[0] = 0
    expect(eligibleGiftEffects(game)).toEqual(['secret_santa'])
    expect(rollGiftEffect(game, seeded(24))?.effect).toBe('secret_santa')
  })

  it('excludes ineffective penalties and shuffles with one pair left', () => {
    const game = fixture()
    game.deck = game.deck.slice(0, 3)
    game.scores[0] = 0
    expect(eligibleGiftEffects(game)).toEqual(['double_trouble', 'christmas_miracle', 'secret_santa'])
    expect(canRearrangeUnmatched(game.deck)).toBe(false)
    expect(shuffleUnmatchedDeck(game.deck, seeded(8))).toBeNull()
    const before = structuredClone(game)
    expect(applyGiftEffect(game, gift(game, 'snowstorm'), undefined, seeded(8))).toBeNull()
    expect(game).toEqual(before)
  })

  it.each([
    ['double_trouble', [1, 5, 0], [1, 7, 0]],
    ['christmas_miracle', [1, 5, 1], [3, 5, 3]],
    ['snowstorm', [1, 5, 0], [2, 5, 1]],
    ['naughty_list', [0, 5, 0], [0, 4, 0]],
  ] as const)('resolves a last remaining %s when there is no valid normal target', (effect, before, after) => {
    const game = fixture()
    game.streak = 2
    game.scores = [...before]
    game.deck.forEach(card => { card.owner = 0 })
    game.usedGiftEffects = (Object.keys(GIFT_CATALOG) as GiftEffectId[]).filter(id => id !== effect)
    const pending = rollGiftEffect(game, seeded(3))!
    expect(pending).toMatchObject({ effect, needsTarget: false, targets: [] })
    expect(game.scores).toEqual(before)
    expect(applyGiftEffect(game, pending)?.effect).toBe(effect)
    expect(game.scores).toEqual(after)
    game.usedGiftEffects.push(effect)
    expect(rollGiftEffect(game)).toBeNull()
  })

  it('prefers a playable effect when only identical present cards remain', () => {
    const game = fixture()
    game.deck.forEach(card => { card.owner = card.id === 'gift' ? null : 0 })
    game.usedGiftEffects = ['naughty_list']
    expect(eligibleGiftEffects(game)).toEqual(['secret_santa'])
    expect(rollGiftEffect(game)?.effect).toBe('secret_santa')
  })

  it('never rolls in solo play', () => {
    const game = fixture(['Ada'])
    expect(eligibleGiftEffects(game)).toEqual([])
    expect(rollGiftEffect(game, seeded(2))).toBeNull()
  })
})

describe('score effects', () => {
  it('arms only the finder’s next match without awarding points immediately', () => {
    const game = fixture()
    expect(applyGiftEffect(game, gift(game, 'double_trouble'), undefined, seeded(1))).toEqual({
      effect: 'double_trouble', sound: 'gift_good',
      feedback: {
        actor: 1, special: 'gift', giftEffect: 'double_trouble',
        title: 'Double Trouble!', detail: 'Bo’s next match earns ×2 points',
      },
    })
    expect(game.multipliers).toEqual([1, 2, 1])
    expect(game.scores).toEqual([1, 5, 0])
  })

  it('removes a point without transfer and rejects a stale target at zero', () => {
    const game = fixture()
    const pending = gift(game, 'naughty_list')
    expect(applyGiftEffect(game, pending, 0, seeded(1))).toMatchObject({
      sound: 'gift_mischief', feedback: { victim: 0, delta: -1, detail: 'Ada loses 1 point' },
    })
    expect(game.scores).toEqual([0, 5, 0])
    const before = structuredClone(game)
    expect(applyGiftEffect(game, pending, 0, seeded(1))).toBeNull()
    expect(game).toEqual(before)
  })

  it('gives two points to a scoreless opponent without charging the finder', () => {
    const game = fixture()
    expect(applyGiftEffect(game, gift(game, 'secret_santa'), 2, seeded(1))).toMatchObject({
      sound: 'gift_delivery', feedback: { beneficiary: 2, delta: 2, detail: 'Cy receives +2 bonus points' },
    })
    expect(game.scores).toEqual([1, 5, 2])
  })

  it.each(['secret_santa', 'naughty_list'] as const)('rejects invalid %s choices atomically', effect => {
    const game = fixture()
    const pending = gift(game, effect)
    pending.targets = [1, -1, 3, 0.5]
    const before = structuredClone(game)
    for (const target of [undefined, 1, -1, 3, 0.5, 0]) {
      expect(applyGiftEffect(game, pending, target, seeded(1))).toBeNull()
      expect(game).toEqual(before)
    }
  })
})

describe('Christmas Miracle', () => {
  it.each([0, 1, 2, 3, 6])('samples from %i unmatched cards without flips', count => {
    const game = fixture()
    const available = [0, 2, 3, 4, 6, 7].slice(0, count)
    game.deck.forEach((card, i) => { if (!available.includes(i)) card.owner = 0 })
    const before = structuredClone(game)
    const cards = pickMiracleCards(game, seeded(15))
    expect(cards).toHaveLength(Math.min(4, count))
    expect(cards).toEqual(available.filter(i => cards.includes(i)))
    expect(game).toEqual(before)
    expect(applyGiftEffect(game, gift(game, 'christmas_miracle'), undefined, seeded(15))).toMatchObject({
      sound: 'miracle', nextPhase: 'miracle', durationMs: 3000, miracleCards: cards,
      feedback: { detail: `Peeking at ${cards.length} ${count === 1 ? 'card' : 'cards'} for 3 seconds` },
    })
    expect(game).toEqual({ ...before, miracle: cards })
  })
})

describe('Snowstorm', () => {
  it('swaps the first distinct identities when Fisher-Yates changes nothing', () => {
    const game = fixture()
    const before = structuredClone(game.deck)
    const result = shuffleUnmatchedDeck(game.deck, () => 0.999999)
    expect(result?.movedIndices).toEqual([0, 3])
    expect(result?.deck[0]).toEqual(before[3])
    expect(result?.deck[3]).toEqual(before[0])
    expect(game.deck).toEqual(before)
  })

  it.each([1, 42, 2026])('keeps positions, owners and identity counts for seed %i', seed => {
    const game = fixture()
    const deck = game.deck
    const refs = deck.slice()
    const before = structuredClone(deck)
    const expected = shuffleUnmatchedDeck(deck, seeded(seed))
    expect(deck).toEqual(before)
    const result = applyGiftEffect(game, gift(game, 'snowstorm'), undefined, seeded(seed))
    expect(game.deck).toBe(deck)
    expect(game.deckRevision).toBe(1)
    expect(deck).toEqual(expected?.deck)
    const identities = (cards: Card[]) => cards.map(c => JSON.stringify([c.id, c.img, c.owner])).sort()
    expect(identities(deck)).toEqual(identities(before))
    deck.forEach((card, i) => {
      expect(card).toBe(refs[i])
      if (before[i].owner !== null) expect(card).toEqual(before[i])
    })
    const movedIndices = deck.flatMap((card, i) => card.id !== before[i].id ? [i] : [])
    expect(movedIndices.length).toBeGreaterThanOrEqual(2)
    expect(result).toMatchObject({ sound: 'snowstorm', nextPhase: 'snowstorm', durationMs: 900, movedIndices })
  })
})
