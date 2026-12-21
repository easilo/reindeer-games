export interface Friend {
  id?: string
  name: string
  active: boolean
  avatar?: string
}

export type MusicMode = 'carols' | 'mine' | 'off'
export type GameMode = 'classic' | 'party'
export type SeriesLength = 1 | 3 | 5

export const DEFAULT_SFX_VOLUME = 70

export interface AppConfig {
  roster: Friend[]
  pairs: number
  timer: number
  special: boolean
  reveal: number
  musicMode: MusicMode
  volume: number
  sfx: boolean
  sfxVolume?: number
  voice: string
  mode?: GameMode
  giftPairs?: number
  series?: SeriesLength
}

export interface MediaFile { filename: string; path: string; url: string }
export interface Library {
  photos: MediaFile[]
  music: MediaFile[]
  santa: MediaFile | null
  avatars?: MediaFile[]
}

export const colors = [
  '#ffcc4d', '#4fc3f7', '#81c784', '#f48fb1', '#ce93d8', '#ffab40',
  '#80deea', '#e6ee9c', '#bcaaa4', '#ff8a80', '#b39ddb', '#a5d6a7',
]
export const playerColor = (i: number) => colors[i % colors.length]

export interface PlayerProfile {
  readonly id: string
  readonly name: string
  readonly index: number
  readonly color: string
  readonly avatar?: string
  readonly avatarUrl?: string
}

export type Special = 'santa' | 'grinch'
export type CardSpecial = Special | 'gift'
export interface Card {
  id: number | CardSpecial
  img?: string // URL for a photo, otherwise id indexes samples or identifies a special/gift
  owner: number | null
}

export type GiftEffectId =
  | 'double_trouble'
  | 'naughty_list'
  | 'christmas_miracle'
  | 'secret_santa'
  | 'snowstorm'

export interface PendingGift {
  effect: GiftEffectId
  actor: number
  title: string
  summary: string
  detail: string
  needsTarget: boolean
  targets: number[]
  scoreChanges?: number[] // Only used when every remaining effect needs an unavailable target.
  step: 'intro' | 'target'
}

export interface PlayerRoundStats {
  matches: number
  stolen: number
  timeouts: number
  luckyElves: number
}

export type Phase =
  | 'peek'
  | 'closing'
  | 'turn'
  | 'flip'
  | 'zoom'
  | 'gift'
  | 'miracle'
  | 'snowstorm'
  | 'cap'
  | 'finish'
  | 'won'

export interface NewGameOptions {
  useRosterOrder?: boolean
  avatars?: Readonly<Record<string, string>>
  mode?: GameMode
  round?: number
  seriesLength?: SeriesLength
  roundId?: string
}

export interface GameState {
  players: string[]
  profiles: readonly PlayerProfile[]
  scores: number[]
  cur: number
  bag: number[]
  streak: number
  deck: Card[]
  deckRevision: number
  open: number[] // includes both indices throughout flip and zoom
  found: number
  paused: boolean
  handoff?: 'closing' | 'zoom' | 'turn' | 'cap'
  phase: Phase
  remaining: number // ms for current phase, 0 for untimed turn or waiting choice
  timer: number // effective seconds, 0 in solo
  reveal: number // seconds
  message: string // includes live sneak peek countdown
  mode: GameMode // effective mode ('classic' in solo even if config requested 'party')
  multipliers: number[] // per-player next-match multiplier (1 normal, 2 Double Trouble)
  miracle: number[] // indices temporarily revealed by Christmas Miracle
  pendingGift: PendingGift | null
  usedGiftEffects: GiftEffectId[]
  attempts: number // Completed two-card attempts across the round
  turnAttempts: number // 2-card attempts taken on current turn; not reset by Santa
  stats: PlayerRoundStats[]
  roundId: string
  round?: number
  seriesLength?: SeriesLength
}

export interface Ranking { name: string; index: number; score: number; rank: number }

export interface Feedback {
  title: string
  detail: string
  special?: CardSpecial
  giftEffect?: GiftEffectId
  victim?: number
  stolen?: number
  beneficiary?: number
  delta?: number
  actor: number
}

export type Sound =
  | 'move'
  | 'select'
  | 'back'
  | 'deal'
  | 'flip'
  | 'match'
  | 'streak'
  | 'miss'
  | 'santa'
  | 'grinch'
  | 'gift'
  | 'gift_good'
  | 'gift_delivery'
  | 'gift_mischief'
  | 'snowstorm'
  | 'miracle'
  | 'unwrap'
  | 'round_win'
  | 'trophy'
  | 'tick'
  | 'handoff'
  | 'win'

export type GameEvent = { sound: Sound; streak?: number } | { feedback: Feedback }

export interface GiftResolutionResult {
  effect: GiftEffectId
  sound: Sound
  feedback?: Feedback
  nextPhase?: 'miracle' | 'snowstorm'
  durationMs?: number
  miracleCards?: number[]
  movedIndices?: number[]
}

export type AwardId =
  | 'champion'
  | 'photographic_memory'
  | 'the_grinch'
  | 'christmas_coma'
  | 'lucky_elf'

export interface Award {
  id: AwardId
  title: string
  subtitle: string
  winners: PlayerProfile[]
  value: number
  unit: string
}

export interface SeriesStanding {
  profile: PlayerProfile
  roundScore: number
  totalScore: number
  rank: number
  stats: PlayerRoundStats
}

export interface LockedSeriesSettings {
  mode: GameMode
  seriesLength: 3 | 5
  giftPairs: number
  pairs: number
  timer: number
  special: boolean
  reveal: number
  photos: readonly string[]
  roster: readonly Friend[]
}

export interface RoundSummary {
  round: number
  roundId: string
  scoresById: Record<string, number>
  statsById: Record<string, PlayerRoundStats>
}

export interface SeriesState {
  id: string
  totalRounds: 3 | 5
  currentRound: number
  completedRounds: RoundSummary[]
  recordedRoundIds: string[]
  players: readonly PlayerProfile[]
  totalsById: Record<string, number>
  statsById: Record<string, PlayerRoundStats>
  settings: LockedSeriesSettings
  finished: boolean
}

// audio.ts exports createAudio(onTrack: (name: string) => void): GameAudio
export interface GameAudio {
  configure(config: AppConfig, library: Library): void
  unlock(): void // idempotent on each user interaction
  play(sound: Sound, streak?: number, pan?: number): void
  next(): void
  voices(): string[] // ranked voice names
  narrate(lines: string[], highlight: (index: number) => void, done: () => void): void
  stopNarration(): void
}

export interface PortraitOptions {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  crowned?: boolean
  bauble?: boolean
  className?: string
}

// art.ts exports raw inline SVG strings santa, grinch, gift, crown, and samples: string[].
// Views render into the supplied root. Main owns navigation, persistence and timing.
export interface UpdateInfo {
  currentVersion: string
  latestVersion: string
  tag: string
  title: string
  notes: string
  publishedAt: string
  releaseUrl: string
  assetUrl: string | null
  assetSize: number
  updateAvailable: boolean
  canInstall: boolean
}

export type UpdateStatus = 'idle' | 'checking' | 'installing' | 'error'

export type Panel =
  | 'players'
  | 'avatar'
  | 'photos'
  | 'rules'
  | 'music'
  | 'how'
  | 'updates'
  | 'pause'
  | 'win'
  | 'round'
  | 'podium'

export type Action =
  | Panel
  | 'play'
  | 'back'
  | 'title'
  | 'exit'
  | 'skip'
  | 'testSound'
  | 'read'
  | 'addPhotos'
  | 'deletePhoto'
  | 'clearPhotos'
  | 'addMusic'
  | 'clearMusic'
  | 'addSanta'
  | 'clearSanta'
  | 'folder'
  | 'refresh'
  | 'pickAvatar'
  | 'importAvatar'
  | 'clearAvatar'
  | 'nextRound'
  | 'rematch'
  | 'abandonSeries'
  | 'checkUpdate'
  | 'installUpdate'

export interface ViewModel extends Library {
  config: AppConfig
  game: GameState | null
  series: SeriesState | null
  ranking: Ranking[]
  standings: SeriesStanding[]
  awards: Award[]
  sizes: number[]
  lines: string[]
  voices: string[]
  track: string
  speaking: boolean
  avatarTargetId: string | null
  avatarUrls: Readonly<Record<string, string>>
  appVersion: string
  updateInfo: UpdateInfo | null
  updateStatus: UpdateStatus
  updateError: string
  updateToken: string
  setUpdateToken: (token: string) => void
  action: (action: Action, arg?: string) => void
  setAvatarFromPhoto: (friendId: string, photoFilename: string) => void
  giftContinue: () => void
  giftBack: () => void
  giftChooseTarget: (targetIndex: number) => void
  // Merge and persist a patch without re-render. Use start=true for Save & Play.
  update: (patch: Partial<AppConfig>, start?: boolean, randomized?: boolean) => void
}

export type TitleRenderer = (root: HTMLElement, model: ViewModel) => void
export type PanelRenderer = (root: HTMLElement, panel: Panel, model: ViewModel) => void
export type BoardRenderer = (
  root: HTMLElement,
  game: GameState,
  flip: (index: number) => void,
  pause: () => void,
) => void // called repeatedly, preserve cards and focus
export type ZoomRenderer = (root: HTMLElement, game: GameState) => void // clear unless phase=zoom
export type FeedbackRenderer = (root: HTMLElement, feedback: Feedback) => void
export type GiftOverlayRenderer = (root: HTMLElement, game: GameState, model: ViewModel) => void

/*
Shared DOM & CSS contracts across slices:
- #app contains .title (styled in title.css) or .board-view (styled in board.css).
- .title > .title-stage (glowing tree + hero + .menu + hanging .baubles) + .legend.
- .board-view > .hud + .grid-area > .grid + .legend.
- .hud contains .scores > .player.active (style --color) > .portrait.bauble, .name, .score, optional .multiplier (×2), optional .delta;
  plus center .message (+ optional .round-badge) and right .streak > i.on + .clock.low > .track > .fill + .seconds.
- .grid sets --cols, --card-width and gap based on .grid-area dimensions; adds .dense when cards are small, .snowstorm during snowstorm phase.
- button.card[data-index].up/.done/.miracle (--color) > .inner > .face.back (svg + b), .face.front (img/svg + optional .owner-tag).
- #zoom > .zoom[.match][.special-santa|.special-grinch|.special-gift] > h2 + .pair > .polaroid (img/svg + b) (styled in reveal.css).
- #party > .party-overlay > .party-panel (styled in party.css).
- #modal > .overlay > .panel[.drawer][.results-panel][.podium-panel] > h2 + .content + .actions (styled in modals.css / results.css).
- #toast[hidden] or #toast.santa/.grinch/.gift > strong + small.
- #snow > i (style --x, --size, --drift, --duration, --delay, all CSS units).
- All interactive controls are native buttons, inputs or selects. Focus uses :focus with luminous gold ring.
- Honor @media (prefers-reduced-motion: reduce) across all CSS and JS animations.
*/
