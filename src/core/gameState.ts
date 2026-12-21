import { applyGiftEffect, MAX_GIFT_PAIRS, rollGiftEffect } from './party'
import { playerColor } from './types'
import type {
  AppConfig,
  Card,
  Feedback,
  GameEvent,
  GameMode,
  GameState,
  NewGameOptions,
  PlayerProfile,
  PlayerRoundStats,
  Ranking,
} from './types'

const sizes = [4, 6, 8, 10, 12, 15, 18, 20, 24, 30, 36, 40, 45, 50, 60, 75, 100]
let roundCounter = 0

function isPrime(n: number): boolean {
  if (n < 2) return false
  for (let d = 2; d * d <= n; d++) {
    if (n % d === 0) return false
  }
  return true
}

function maxFullRowPairs(maxPairs: number): number {
  return maxPairs > 10 && isPrime(maxPairs) ? maxPairs - 1 : maxPairs
}

export function effectiveMode(requested: GameMode | undefined, activePlayerCount: number): GameMode {
  return requested === 'party' && activePlayerCount > 1 ? 'party' : 'classic'
}

// Keep at least two photo pairs and reserve a different effect for each present pair.
export function giftPairLimit(totalPairs: number, special: boolean): number {
  return Math.max(0, Math.min(MAX_GIFT_PAIRS, totalPairs - (special ? 2 : 0) - 2))
}

export function extraPairCount(
  activePlayerCount: number,
  special: boolean,
  mode: GameMode = 'classic',
): number {
  const specialPairs = activePlayerCount > 1 && special ? 2 : 0
  return specialPairs + (effectiveMode(mode, activePlayerCount) === 'party' ? 1 : 0)
}

export interface DeckBreakdown {
  totalPairs: number
  photoPairs: number
  specialPairs: number
  giftPairs: number
  cards: number
}

export function deckBreakdown(
  totalPairs: number,
  activePlayerCount: number,
  special: boolean,
  mode: GameMode = 'classic',
  requestedGiftPairs = 1,
): DeckBreakdown {
  const specialPairs = activePlayerCount > 1 && special ? 2 : 0
  const requested = Number.isInteger(requestedGiftPairs) ? Math.max(1, requestedGiftPairs) : 1
  const giftPairs = effectiveMode(mode, activePlayerCount) === 'party'
    ? Math.min(requested, giftPairLimit(totalPairs, special)) : 0
  const photoPairs = Math.max(0, totalPairs - specialPairs - giftPairs)
  const resolvedTotal = photoPairs + specialPairs + giftPairs
  return {
    totalPairs: resolvedTotal,
    photoPairs,
    specialPairs,
    giftPairs,
    cards: resolvedTotal * 2,
  }
}

export function pairOptions(
  photoCount: number,
  activePlayerCount = 1,
  special = false,
  mode: GameMode = 'classic',
): number[] {
  const availablePhotos = photoCount || 18
  if (availablePhotos < 2) return []
  // Only the first present is required. Extra presents replace photos within the chosen deck.
  const extras = extraPairCount(activePlayerCount, special, mode)
  const minPairs = extras + 2
  const maxPairs = maxFullRowPairs(availablePhotos + extras)
  if (maxPairs < minPairs) return []
  return [...sizes.filter(n => n >= minPairs && n < maxPairs), maxPairs]
}

export function pairCount(
  photoCount: number,
  preferred = 12,
  activePlayerCount = 1,
  special = false,
  mode: GameMode = 'classic',
): number {
  const options = pairOptions(photoCount, activePlayerCount, special, mode)
  if (options.includes(preferred)) return preferred
  return options.reduce((a, b) => Math.abs(b - 12) < Math.abs(a - 12) ? b : a, options[0] ?? 0)
}

export function deckCardCount(
  totalPairs: number,
  activePlayerCount = 1,
  special = false,
  mode: GameMode = 'classic',
): number {
  return deckBreakdown(totalPairs, activePlayerCount, special, mode).cards
}

type Random = () => number
function shuffle<T>(items: T[], random: Random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

export function randomizeActivePlayers(roster: AppConfig['roster'], random: Random = Math.random) {
  const active = roster.filter(friend => friend.active)
  if (active.length < 2) return roster
  const order = shuffle([...active], random)
  if (order.every((friend, i) => friend === active[i])) order.push(order.shift()!)
  let index = 0
  return roster.map(friend => friend.active ? order[index++] : friend)
}

function emptyStats(): PlayerRoundStats {
  return { matches: 0, stolen: 0, timeouts: 0, luckyElves: 0 }
}

function nextPlayer(game: GameState, random: Random) {
  if (game.players.length === 1) return 0
  if (!game.bag.length) {
    game.bag = shuffle(game.players.map((_, i) => i), random)
    if (game.bag[0] === game.cur) game.bag.push(game.bag.shift()!)
  }
  return game.bag.shift()!
}

export function newGame(
  config: AppConfig,
  photos: string[] = [],
  random: Random = Math.random,
  options: NewGameOptions = {},
): GameState {
  const activeFriends = config.roster.filter(p => p.active)
  const players = activeFriends.map(p => p.name)
  const mode = effectiveMode(options.mode ?? config.mode, players.length)
  const count = pairCount(photos.length, config.pairs, players.length, config.special, mode)
  if (!players.length || !count) throw new Error('Choose a player and at least two photos.')

  const avatars = options.avatars ?? {}
  const profiles: PlayerProfile[] = activeFriends.map((friend, index) => ({
    id: friend.id && friend.id.trim() ? friend.id : `player-${index + 1}`,
    name: friend.name,
    index,
    color: playerColor(index),
    avatar: friend.avatar,
    avatarUrl: friend.avatar ? avatars[friend.avatar] : undefined,
  }))

  const breakdown = deckBreakdown(count, players.length, config.special, mode, config.giftPairs)
  const pool: Card[] = Array.from({ length: photos.length || 18 }, (_, id) =>
    ({ id, img: photos[id], owner: null }))
  const pairs = shuffle(pool, random).slice(0, breakdown.photoPairs)
  if (breakdown.specialPairs) {
    pairs.push({ id: 'santa', owner: null }, { id: 'grinch', owner: null })
  }
  for (let i = 0; i < breakdown.giftPairs; i++) {
    pairs.push({ id: 'gift', owner: null })
  }

  const game: GameState = {
    players,
    profiles,
    scores: players.map(() => 0),
    cur: -1,
    bag: options.useRosterOrder && players.length > 1 ? players.map((_, i) => i) : [],
    streak: 0,
    deck: shuffle(pairs.flatMap(card => [card, { ...card }]), random),
    deckRevision: 0,
    open: [],
    found: 0,
    paused: false,
    phase: 'peek',
    remaining: 5000,
    timer: players.length > 1 ? config.timer : 0,
    reveal: config.reveal,
    message: peekMessage(5000),
    mode,
    multipliers: players.map(() => 1),
    miracle: [],
    pendingGift: null,
    usedGiftEffects: [],
    attempts: 0,
    turnAttempts: 0,
    stats: players.map(emptyStats),
    roundId: options.roundId ?? `round-${++roundCounter}`,
    round: options.round,
    seriesLength: options.seriesLength,
  }
  game.cur = nextPlayer(game, random)
  return game
}

const peekMessage = (ms: number) => 'Sneak peek! Cards flip back in ' + Math.ceil(ms / 1000)

// Track whether the most recent match consumed a Double Trouble ×2 multiplier for toast display.
const doubledMatchAward = new WeakMap<GameState, number>()

function turn(game: GameState, message: string) {
  game.phase = 'turn'
  game.remaining = game.timer * 1000
  game.message = message
}

function pass(game: GameState, reason: string, random: Random) {
  game.open = []
  game.cur = nextPlayer(game, random)
  game.streak = 0
  game.turnAttempts = 0
  const name = game.players[game.cur]
  turn(game, game.players.length === 1 ? name + '’s turn' : reason + ' ' + name + ' is up')
}

export function flip(game: GameState, index: number): GameEvent[] {
  const card = game.deck[index]
  if (game.paused || game.phase !== 'turn' || !card || card.owner !== null ||
    game.open.includes(index)) return []

  game.open.push(index)
  const events: GameEvent[] = [{ sound: 'flip' }]
  if (game.open.length === 1) return events

  const isFirstAttempt = game.turnAttempts === 0
  game.attempts++
  game.turnAttempts++
  game.phase = 'flip'
  game.remaining = 350
  const first = game.deck[game.open[0]]
  if (first.id !== card.id) {
    doubledMatchAward.delete(game)
    return events
  }

  const actor = game.cur
  first.owner = card.owner = actor
  game.found++
  game.streak = game.players.length === 1 ? 1 : game.streak + 1

  // Double Trouble doubles the finder's next match award (excluding steals and gift pairs).
  const mult = first.id !== 'gift' && (game.multipliers[actor] ?? 1) > 1 ? game.multipliers[actor] : 1
  if (mult > 1) {
    game.multipliers[actor] = 1
    doubledMatchAward.set(game, game.streak * mult)
  } else {
    doubledMatchAward.delete(game)
  }
  game.scores[actor] += game.streak * mult

  game.stats[actor].matches++
  if (isFirstAttempt) game.stats[actor].luckyElves++

  game.message = 'Match! ' + game.players[actor] + ' goes again'
  return events
}

// Resolve bonuses when the zoom closes so score deltas appear on the visible HUD.
function bonus(game: GameState, id: Card['id']): Feedback | undefined {
  const actor = game.cur
  const doubled = doubledMatchAward.get(game)
  doubledMatchAward.delete(game)

  if (id === 'santa') {
    game.streak = 0
    return { actor, special: id, title: 'Ho ho ho! Fresh streak!', detail: game.players[actor] + ' goes again' }
  }
  if (id === 'grinch') {
    const scores = game.scores
    let victim: number | undefined
    scores.forEach((score, i) => {
      if (i !== actor && score > 0 && (victim === undefined || score > scores[victim])) victim = i
    })
    const title = 'The Grinch strikes!'
    if (victim === undefined) return { actor, special: id, title, stolen: 0, detail: 'Nobody had points to steal' }
    const stolen = Math.min(2, scores[victim])
    scores[victim] -= stolen
    scores[actor] += stolen
    game.stats[actor].stolen += stolen
    return {
      actor,
      special: id,
      title,
      victim,
      stolen,
      detail: game.players[actor] + ' stole ' + stolen + ' from ' + game.players[victim],
    }
  }
  if (doubled !== undefined) {
    return {
      actor,
      special: 'gift',
      giftEffect: 'double_trouble',
      title: 'Double Trouble ×2!',
      detail: '+' + doubled + ' points',
    }
  }
  if (game.streak > 1) return { actor, title: 'Streak ×' + game.streak + '!', detail: '+' + game.streak + ' points' }
}

function finishMatchContinuation(game: GameState) {
  if (game.found * 2 === game.deck.length) {
    game.phase = 'finish'
    game.remaining = 600
    game.message = 'All matched!'
  } else if (game.players.length > 1 && game.streak >= 3) {
    game.phase = 'cap'
    game.message = 'Streak maxed!'
    game.remaining = 1200
  } else {
    turn(game, 'Match! ' + game.players[game.cur] + ' goes again')
  }
}

export function stepGift(game: GameState, step: 'intro' | 'target'): boolean {
  if (game.paused || game.phase !== 'gift' || !game.pendingGift) return false
  if (step === 'target' && !game.pendingGift.needsTarget) return false
  if (game.pendingGift.step === step) return true
  game.pendingGift = { ...game.pendingGift, step }
  return true
}

export function resolveGift(
  game: GameState,
  targetIndex?: number,
  random: Random = Math.random,
): GameEvent[] {
  if (game.paused || game.phase !== 'gift' || !game.pendingGift) return []
  const result = applyGiftEffect(game, game.pendingGift, targetIndex, random)
  if (!result) return []

  game.usedGiftEffects.push(result.effect)
  game.pendingGift = null
  const events: GameEvent[] = [{ sound: result.sound }]
  if (result.feedback) events.push({ feedback: result.feedback })

  if (result.nextPhase === 'miracle') {
    game.phase = 'miracle'
    game.remaining = result.durationMs ?? 3000
    game.message = 'Christmas Miracle! Look closely...'
  } else if (result.nextPhase === 'snowstorm') {
    game.phase = 'snowstorm'
    game.remaining = result.durationMs ?? 900
    game.message = 'Snowstorm! Face-down cards swirled!'
  } else {
    finishMatchContinuation(game)
  }
  return events
}

function transition(game: GameState, events: GameEvent[], random: Random) {
  const name = game.players[game.cur]
  switch (game.phase) {
    case 'peek':
      events.push({ sound: 'deal' })
      game.phase = 'closing'
      game.remaining = 500
      game.message = 'Ready?'
      break
    case 'closing':
      game.turnAttempts = 0
      turn(game, game.players.length > 1 ? 'Santa picked ' + name + ' to go first!' : name + '’s turn')
      break
    case 'turn':
      game.stats[game.cur].timeouts++
      pass(game, 'Time’s up!', random)
      break
    case 'flip': {
      // Let the paper turn finish before the reveal cue, even across a pause.
      const matched = game.deck[game.open[0]].owner !== null
      events.push(matched
        ? { sound: game.streak > 1 ? 'streak' : 'match', streak: game.streak }
        : { sound: 'miss' })
      game.phase = 'zoom'
      game.remaining = matched ? 1650 : game.reveal * 1000
      break
    }
    case 'zoom': {
      const first = game.deck[game.open[0]]
      if (first.owner === null) {
        pass(game, 'No match.', random)
        break
      }
      game.open = []
      if (first.id === 'gift') {
        doubledMatchAward.delete(game)
        const pending = rollGiftEffect(game, random)
        if (pending) {
          game.pendingGift = pending
          game.phase = 'gift'
          game.remaining = 0
          game.message = 'Mystery Present! ' + pending.title
          events.push({ sound: 'gift' })
          break
        }
        finishMatchContinuation(game)
        break
      }
      const feedback = bonus(game, first.id)
      if (feedback?.special === 'santa' || feedback?.special === 'grinch') {
        events.push({ sound: feedback.special })
      }
      if (feedback) events.push({ feedback })
      finishMatchContinuation(game)
      break
    }
    case 'miracle':
      game.miracle = []
      finishMatchContinuation(game)
      break
    case 'snowstorm':
      finishMatchContinuation(game)
      break
    case 'cap':
      pass(game, 'Streak maxed!', random)
      break
    case 'finish':
      game.phase = 'won'
      events.push({ sound: 'win' })
      break
  }
}

// A single clock keeps every delay pausable. Carry elapsed time across phase boundaries.
export function advance(game: GameState, ms: number, random = Math.random, pauseAtHandoff = false): GameEvent[] {
  const events: GameEvent[] = []
  if (game.paused || !Number.isFinite(ms)) return events
  while (ms > 0 && game.remaining > 0) {
    const step = Math.min(ms, game.remaining)
    const previous = game.remaining
    game.remaining -= step
    ms -= step
    if (game.phase === 'turn' && game.remaining > 0 && game.remaining < 5000 &&
      Math.floor(previous / 1000) !== Math.floor(game.remaining / 1000)) events.push({ sound: 'tick' })
    if (game.remaining === 0) {
      const previousPhase = game.phase
      const player = game.cur
      transition(game, events, random)
      if (pauseAtHandoff && game.players.length > 1 && game.phase === 'turn' &&
        (previousPhase === 'closing' || player !== game.cur)) {
        game.handoff = previousPhase === 'closing' || previousPhase === 'turn' || previousPhase === 'cap'
          ? previousPhase : 'zoom'
        game.paused = true
        break
      }
    } else if (game.phase === 'peek') game.message = peekMessage(game.remaining)
  }
  return events
}

export function rank(game: GameState): Ranking[] {
  const rows = game.players.map((name, index) => ({ name, index, score: game.scores[index], rank: 1 }))
  rows.sort((a, b) => b.score - a.score)
  rows.forEach((row, i) => {
    if (i) row.rank = rows[i - 1].score === row.score ? rows[i - 1].rank : i + 1
  })
  return rows
}
