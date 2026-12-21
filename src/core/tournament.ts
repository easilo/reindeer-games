import { deckBreakdown, effectiveMode, pairCount, rank } from './gameState'
import { playerColor } from './types'
import type {
  AppConfig, Award, GameState, NewGameOptions, PlayerRoundStats, Ranking, SeriesStanding, SeriesState,
} from './types'

type Avatars = Readonly<Record<string, string>>

export function createSeries(config: AppConfig, photos: readonly string[], avatars: Avatars = {}): SeriesState {
  if (config.series !== 3 && config.series !== 5) throw new Error('Choose a series of 3 or 5 rounds.')
  const roster = config.roster.filter(friend => friend.active).map((friend, index) =>
    Object.freeze({ ...friend, id: friend.id?.trim() ? friend.id : `player-${index + 1}` }))
  if (roster.length < 2) throw new Error('A series requires at least two active players.')
  if (new Set(roster.map(friend => friend.id)).size !== roster.length) {
    throw new Error('Each active player needs a unique ID.')
  }
  const players = roster.map(({ id, name, avatar }, index) => Object.freeze({
    id, name, avatar, index, color: playerColor(index), avatarUrl: avatar ? avatars[avatar] : undefined,
  }))
  const mode = effectiveMode(config.mode, roster.length)
  const pairs = pairCount(photos.length, config.pairs, roster.length, config.special, mode)
  return {
    id: crypto.randomUUID(),
    totalRounds: config.series,
    currentRound: 1,
    completedRounds: [],
    recordedRoundIds: [],
    players: Object.freeze(players),
    totalsById: Object.fromEntries(players.map(({ id }) => [id, 0])),
    statsById: Object.fromEntries(players.map(({ id }) =>
      [id, { matches: 0, stolen: 0, timeouts: 0, luckyElves: 0 }])),
    settings: Object.freeze({
      mode,
      seriesLength: config.series,
      pairs,
      giftPairs: deckBreakdown(pairs, roster.length, config.special, mode, config.giftPairs).giftPairs,
      timer: config.timer,
      special: config.special,
      reveal: config.reveal,
      photos: Object.freeze([...photos]),
      roster: Object.freeze(roster),
    }),
    finished: false,
  }
}

export function computeStandings(series: SeriesState, lastRoundGame?: GameState | null): SeriesStanding[] {
  const scores = new Map(lastRoundGame?.profiles.map(({ id }, i) => [id, lastRoundGame.scores[i]]))
  const previous = series.completedRounds.at(-1)?.scoresById
  const rows = series.players.map(profile => ({
    profile,
    roundScore: scores.get(profile.id) ?? previous?.[profile.id] ?? 0,
    totalScore: series.totalsById[profile.id] ?? 0,
    stats: { ...series.statsById[profile.id] },
    rank: 0,
  })).sort((a, b) => b.totalScore - a.totalScore || b.roundScore - a.roundScore || a.profile.index - b.profile.index)
  rows.forEach((row, i) => {
    row.rank = rows[i - 1]?.totalScore === row.totalScore ? rows[i - 1].rank : i + 1
  })
  return rows
}

export function recordRound(series: SeriesState, game: GameState): {
  series: SeriesState
  recorded: boolean
  roundRanking: Ranking[]
  standings: SeriesStanding[]
} {
  const roundRanking = rank(game)
  if (series.finished || series.recordedRoundIds.includes(game.roundId)) {
    return { series, recorded: false, roundRanking, standings: computeStandings(series, game) }
  }

  const totalsById = { ...series.totalsById }
  const statsById = { ...series.statsById }
  const scoresById = Object.fromEntries(game.profiles.map(({ id }, i) => [id, game.scores[i]]))
  const roundStats = Object.fromEntries(game.profiles.map(({ id }, i) => [id, { ...game.stats[i] }]))
  for (const { id } of series.players) {
    const old = statsById[id]
    const added = roundStats[id]
    totalsById[id] += scoresById[id]
    statsById[id] = {
      matches: old.matches + added.matches,
      stolen: old.stolen + added.stolen,
      timeouts: old.timeouts + added.timeouts,
      luckyElves: old.luckyElves + added.luckyElves,
    }
  }
  const completedRounds = [...series.completedRounds, {
    round: series.currentRound, roundId: game.roundId, scoresById, statsById: roundStats,
  }]
  const finished = completedRounds.length >= series.totalRounds
  const next = {
    ...series, totalsById, statsById, completedRounds, finished,
    recordedRoundIds: [...series.recordedRoundIds, game.roundId],
    currentRound: finished ? series.totalRounds : completedRounds.length + 1,
  }
  return { series: next, recorded: true, roundRanking, standings: computeStandings(next, game) }
}

export function computeAwards(series: SeriesState): Award[] {
  const awards: Award[] = []
  function add(id: Award['id'], title: string, subtitle: string, unit: string, stat?: keyof PlayerRoundStats) {
    const score = (player: SeriesState['players'][number]) =>
      stat ? series.statsById[player.id][stat] : series.totalsById[player.id] ?? 0
    const value = Math.max(...series.players.map(score))
    if (stat && value <= 0) return
    const winners = series.players.filter(player => score(player) === value)
    awards.push({ id, title, subtitle, unit, winners, value })
  }
  add('champion', 'Reindeer Games Champion', 'Highest cumulative score', 'pts')
  add('photographic_memory', 'Photographic Memory', 'Most matched pairs', 'pairs', 'matches')
  add('the_grinch', 'The Grinch', 'Most points stolen', 'pts stolen', 'stolen')
  if (series.settings.timer !== 0) {
    add('christmas_coma', 'Christmas Coma', 'Most timer expiries', 'timeouts', 'timeouts')
  }
  add('lucky_elf', 'Lucky Elf', 'Most first-attempt matches', 'first-try matches', 'luckyElves')
  return awards
}

export function getNextRoundSetup(series: SeriesState, baseConfig: AppConfig, avatars?: Avatars): {
  config: AppConfig
  photos: string[]
  options: NewGameOptions
} {
  const { roster, photos, seriesLength, ...rules } = series.settings
  return {
    config: { ...baseConfig, ...rules, roster: roster.map(friend => ({ ...friend })), series: seriesLength },
    photos: [...photos],
    options: { avatars, mode: rules.mode, round: series.currentRound, seriesLength: series.totalRounds },
  }
}

export function createRematchSeries(series: SeriesState, baseConfig: AppConfig, avatars?: Avatars): SeriesState {
  const { config, photos } = getNextRoundSetup(series, baseConfig, avatars)
  return createSeries(config, photos, avatars)
}
