import type { Card, GameState, GiftEffectId, GiftResolutionResult, PendingGift } from './types'

export const GIFT_CATALOG: Record<GiftEffectId, {
  title: string
  summary: string
  detail: string
  needsTarget: boolean
}> = {
  double_trouble: {
    title: 'Double Trouble', summary: 'Your next match pays double!',
    detail: 'The bonus lasts across turns this round. Steals and gifts are excluded.',
    needsTarget: false,
  },
  naughty_list: {
    title: 'Naughty List', summary: 'Choose another player to lose 1 point.',
    detail: 'Pick someone with points. Nobody collects the lost point.',
    needsTarget: true,
  },
  christmas_miracle: {
    title: 'Christmas Miracle', summary: 'Peek at up to 4 unmatched cards!',
    detail: 'You have 3 seconds to look. These cards won’t count as flips.',
    needsTarget: false,
  },
  secret_santa: {
    title: 'Secret Santa', summary: 'Give another player 2 bonus points.',
    detail: 'The game supplies the bonus. You keep your match points.',
    needsTarget: true,
  },
  snowstorm: {
    title: 'Snowstorm', summary: 'The face-down cards change places!',
    detail: 'Card numbers stay put and everyone keeps their matched cards.',
    needsTarget: false,
  },
}

const allEffects = Object.keys(GIFT_CATALOG) as GiftEffectId[]
export const MAX_GIFT_PAIRS = allEffects.length

export function canRearrangeUnmatched(deck: readonly Card[]): boolean {
  const first = deck.find(card => card.owner === null)
  return deck.some(card => card.owner === null && card.id !== first?.id)
}

export function eligibleGiftTargets(game: GameState, effect: GiftEffectId): number[] {
  if (effect !== 'naughty_list' && effect !== 'secret_santa') return []
  return game.players.map((_, i) => i).filter(i =>
    i !== game.cur && (effect === 'secret_santa' || (game.scores[i] ?? 0) > 0))
}

export function eligibleGiftEffects(game: GameState): GiftEffectId[] {
  if (game.players.length <= 1) return []
  const remaining = game.deck.some(card => card.owner === null && card.id !== 'gift')
  const pool: GiftEffectId[] = []
  if (remaining) pool.push('double_trouble')
  if (eligibleGiftTargets(game, 'naughty_list').length) pool.push('naughty_list')
  if (remaining) pool.push('christmas_miracle')
  if (eligibleGiftTargets(game, 'secret_santa').length) pool.push('secret_santa')
  if (canRearrangeUnmatched(game.deck)) pool.push('snowstorm')
  return pool.filter(effect => !game.usedGiftEffects.includes(effect))
}

function drawIndex(length: number, random: () => number) {
  return Math.min(length - 1, Math.floor(Math.max(0, random()) * length))
}

// When only unusable effects are left, resolve one as a score change.
// The preview and the award share the same deltas, including ties for last.
function scoreGift(game: GameState, effect: GiftEffectId): PendingGift {
  const actor = game.cur
  const lowest = Math.min(...game.scores)
  const scores = game.scores.map(() => 0)
  let summary: string
  let detail: string
  switch (effect) {
    case 'double_trouble':
      scores[actor] = game.streak
      summary = 'This match pays double!'
      detail = `Only presents were left. You get ${game.streak} extra ${game.streak === 1 ? 'point' : 'points'} now.`
      break
    case 'naughty_list':
      scores[actor] = -1
      summary = 'You landed on the Naughty List!'
      detail = 'Everyone else has zero points, so you lose 1 point instead.'
      break
    case 'christmas_miracle':
      game.scores.forEach((score, i) => { if (score === lowest) scores[i] = 2 })
      summary = 'A comeback bonus!'
      detail = 'No photos remain to peek at. Everyone tied for last gets 2 points.'
      break
    case 'snowstorm':
      scores.fill(1)
      scores[actor] = 0
      summary = 'Snowballs for the other players!'
      detail = 'No cards can change places. Each other player gets 1 point.'
      break
    case 'secret_santa':
      throw new Error('Secret Santa always has a target in multiplayer.')
  }
  return {
    effect, actor, title: GIFT_CATALOG[effect].title, summary, detail,
    needsTarget: false, targets: [], step: 'intro', scoreChanges: scores,
  }
}

export function rollGiftEffect(game: GameState, random: () => number = Math.random): PendingGift | null {
  if (game.players.length <= 1) return null
  const pool = eligibleGiftEffects(game)
  if (!pool.length) {
    const unused = allEffects.filter(effect => !game.usedGiftEffects.includes(effect))
    return unused.length ? scoreGift(game, unused[drawIndex(unused.length, random)]) : null
  }
  const effect = pool[drawIndex(pool.length, random)]
  return {
    effect, actor: game.cur, ...GIFT_CATALOG[effect],
    targets: eligibleGiftTargets(game, effect), step: 'intro',
  }
}

function unmatchedIndices(deck: readonly Card[]) {
  return deck.flatMap((card, i) => card.owner === null ? [i] : [])
}

function shuffle<T>(items: T[], random: () => number) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = drawIndex(i + 1, random)
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

export function pickMiracleCards(game: GameState, random: () => number = Math.random): number[] {
  return shuffle(unmatchedIndices(game.deck), random).slice(0, 4).sort((a, b) => a - b)
}

export function shuffleUnmatchedDeck(
  deck: readonly Card[], random: () => number = Math.random,
): { deck: Card[]; movedIndices: number[] } | null {
  if (!canRearrangeUnmatched(deck)) return null
  const indices = unmatchedIndices(deck)
  const payloads = shuffle(indices.map(i => deck[i]), random)
  // A permutation can exchange identical copies without changing any visible identity.
  if (indices.every((i, k) => deck[i].id === payloads[k].id)) {
    const other = payloads.findIndex(card => card.id !== payloads[0].id)
    ;[payloads[0], payloads[other]] = [payloads[other], payloads[0]]
  }
  const result = deck.map(card => ({ ...card }))
  const movedIndices: number[] = []
  indices.forEach((i, k) => {
    const { id, img } = payloads[k]
    if (id !== deck[i].id) movedIndices.push(i)
    result[i] = { id, img, owner: null }
  })
  return { deck: result, movedIndices }
}

export function applyGiftEffect(
  game: GameState, pending: PendingGift, targetIndex?: number, random: () => number = Math.random,
): GiftResolutionResult | null {
  const { effect, actor } = pending
  if (pending.scoreChanges) {
    pending.scoreChanges.forEach((delta, i) => { game.scores[i] += delta })
    return { effect, sound: effect === 'naughty_list' || effect === 'snowstorm' ? 'gift_mischief' : 'gift_good' }
  }
  const target = targetIndex ?? -1
  if (pending.needsTarget || GIFT_CATALOG[effect].needsTarget) {
    if (!Number.isInteger(target) || target === actor || target < 0 || target >= game.players.length
      || !pending.targets.includes(target)) return null
    if (effect === 'naughty_list' && !((game.scores[target] ?? 0) > 0)) return null
  }
  const feedback = {
    actor, special: 'gift' as const, giftEffect: effect, title: GIFT_CATALOG[effect].title + '!',
  }
  switch (effect) {
    case 'double_trouble':
      game.multipliers[actor] = 2
      return {
        effect, sound: 'gift_good',
        feedback: { ...feedback, detail: `${game.players[actor]}’s next match earns ×2 points` },
      }
    case 'naughty_list':
      game.scores[target] = Math.max(0, game.scores[target] - 1)
      return {
        effect, sound: 'gift_mischief',
        feedback: { ...feedback, victim: target, delta: -1, detail: `${game.players[target]} loses 1 point` },
      }
    case 'secret_santa':
      game.scores[target] = (game.scores[target] ?? 0) + 2
      return {
        effect, sound: 'gift_delivery',
        feedback: { ...feedback, beneficiary: target, delta: 2, detail: `${game.players[target]} receives +2 bonus points` },
      }
    case 'christmas_miracle': {
      const miracleCards = pickMiracleCards(game, random)
      game.miracle = miracleCards
      const count = miracleCards.length
      return {
        effect, sound: 'miracle', nextPhase: 'miracle', durationMs: 3000, miracleCards,
        feedback: { ...feedback, detail: `Peeking at ${count} ${count === 1 ? 'card' : 'cards'} for 3 seconds` },
      }
    }
    case 'snowstorm': {
      const shuffled = shuffleUnmatchedDeck(game.deck, random)
      if (!shuffled) return null
      game.deck.forEach((card, i) => {
        if (card.owner !== null) return
        card.id = shuffled.deck[i].id
        card.img = shuffled.deck[i].img
      })
      game.deckRevision++
      return {
        effect, sound: 'snowstorm', nextPhase: 'snowstorm', durationMs: 900,
        movedIndices: shuffled.movedIndices,
        feedback: { ...feedback, detail: 'Unmatched cards swirled to new numbers!' },
      }
    }
  }
}
