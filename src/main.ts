import './styles/theme.css'
import './styles/title.css'
import './styles/board.css'
import './styles/reveal.css'
import './styles/modals.css'
import './styles/party.css'
import './styles/results.css'
import { bridge } from './core/bridge'
import { createAudio } from './core/audio'
import { DEFAULT_SFX_VOLUME } from './core/types'
import { connectController, focusAt } from './core/controller'
import {
  advance,
  flip,
  newGame,
  pairCount,
  pairOptions,
  rank,
  resolveGift,
  stepGift,
} from './core/gameState'
import {
  computeAwards,
  createRematchSeries,
  createSeries,
  getNextRoundSetup,
  recordRound,
} from './core/tournament'
import type {
  Action,
  AppConfig,
  Award,
  Friend,
  GameEvent,
  GameState,
  Library,
  Panel,
  SeriesStanding,
  SeriesState,
  UpdateInfo,
  UpdateStatus,
  ViewModel,
} from './core/types'
import { playTitleUnwrap, renderTitle } from './ui/titleScreen'
import { renderBoard } from './ui/boardView'
import { hideTurnBanner, renderZoom, showFeedback, showTurnBanner, spawnScoreDelta } from './ui/zoomOverlay'
import { renderGiftOverlay } from './ui/party'
import { playGiftEffect } from './ui/giftEffects'
import { stopConfetti } from './ui/results'
import { renderPanel } from './ui/modals'

const app = document.getElementById('app')!
const modal = document.getElementById('modal')!
const zoom = document.getElementById('zoom')!
const party = document.getElementById('party')!
const toast = document.getElementById('toast')!
const turnBanner = document.getElementById('turn-banner')!
const library: Library = { photos: [], music: [], santa: null, avatars: [] }
let config: AppConfig
let game: GameState | null = null
let series: SeriesState | null = null
let currentStandings: SeriesStanding[] = []
let currentAwards: Award[] = []
let avatarTargetId: string | null = null
let appVersion = ''
let updateInfo: UpdateInfo | null = null
let updateStatus: UpdateStatus = 'idle'
let updateError = ''
let updateToken = ''
let boardFocusIndex = 0
let track = ''
let useRosterOrder = false
let speaking = false
let busy = false
let lastTime = 0
let lastDraw = 0
let rememberedMode: 'carols' | 'mine' = 'carols'
let saving = Promise.resolve()
const panels: { panel: Panel; returnIndex: number }[] = []
const current = () => panels.at(-1)?.panel
const surface = () => {
  if (current()) return modal
  if (!turnBanner.hidden) return turnBanner
  if (game?.phase === 'gift') return party
  return app
}

const audio = createAudio(name => {
  track = name
  const label = modal.querySelector('[data-track]')
  if (label) label.textContent = name || 'Silent'
})

function generateFriendId(used: Set<string>): string {
  const randomPart = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10)
  let candidate = `f-${randomPart}`
  let n = 2
  while (used.has(candidate)) candidate = `f-${randomPart}-${n++}`
  used.add(candidate)
  return candidate
}

function ensureRosterIds(roster: Friend[]): { roster: Friend[]; changed: boolean } {
  const used = new Set<string>()
  let changed = false
  const next = roster.map(friend => {
    const id = friend.id?.trim()
    if (id && !used.has(id)) {
      used.add(id)
      return friend
    }
    changed = true
    return { ...friend, id: generateFriendId(used) }
  })
  return { roster: next, changed }
}

function avatarMap(): Record<string, string> {
  const map: Record<string, string> = {}
  for (const file of library.avatars ?? []) map[file.filename] = file.url
  return map
}

function activeControlIndex(root: HTMLElement): number {
  const selector = root.querySelector('.grid') ? 'button.card' : 'button:not(:disabled),input,select'
  const index = [...root.querySelectorAll(selector)].indexOf(document.activeElement!)
  return Math.max(0, index)
}

function notice(title: string, detail = '') {
  showFeedback(toast, { title, detail, actor: 0 })
}

function report(error: unknown) {
  console.error(error)
  notice('Couldn’t complete that action', String(error))
}

function update(patch: Partial<AppConfig>, start = false, randomized = false) {
  const next: AppConfig = { ...config, ...patch }
  if (patch.roster) {
    next.roster = ensureRosterIds(patch.roster).roster
    const activeIds = (friends: Friend[]) => friends.filter(f => f.active).map(f => f.id)
    if (randomized || JSON.stringify(activeIds(config.roster)) !== JSON.stringify(activeIds(next.roster))) {
      useRosterOrder = randomized
    }
  }
  if (patch.roster || patch.special !== undefined || patch.mode !== undefined || patch.pairs !== undefined) {
    const activeCount = next.roster.filter(p => p.active).length
    const sizes = pairOptions(library.photos.length, activeCount, next.special, next.mode)
    if (sizes.length && !sizes.includes(next.pairs)) {
      next.pairs = sizes.reduce((a, b) => Math.abs(b - next.pairs) < Math.abs(a - next.pairs) ? b : a, sizes[0])
    }
  }
  config = next
  if (config.musicMode !== 'off') rememberedMode = config.musicMode
  audio.configure(config, library)
  const snapshot = config
  saving = saving.then(() => bridge.save(snapshot)).catch(report)
  if (start) startGame(false)
}

function instructions() {
  const activeCount = config.roster.filter(p => p.active).length
  const solo = activeCount === 1
  const isParty = config.mode === 'party' && !solo
  const lines = [
    'Ho ho ho! You have five seconds to see every card. Remember where the pairs are!',
    'Move with the stick or D-pad. Press A to flip two cards, one at a time.',
  ]
  if (solo) return [
    ...lines,
    'Each pair earns a point. Miss a pair? Try again.',
    'Find every pair at your own pace. Solo games play Classic with no timer or special cards.',
  ]
  lines.push(
    'Santa picks the first player. Everybody gets a turn before the next shuffle.',
    'Match to go again. Earn 1, 2, then 3 points. After three matches or a miss, pass the controller.',
  )
  if (config.timer) {
    lines.push('You have ' + config.timer + ' seconds for each attempt. Time runs out? Pass the controller.')
  }
  if (config.special) {
    lines.push(
      'A Santa pair scores and resets your streak. You can keep playing!',
      'The Grinch steals up to two more points from your highest-scoring opponent.',
    )
  }
  if (isParty) {
    lines.push('In Party Mode, match the Mystery Present pair to trigger a surprise twist: Double Trouble, Naughty List, Christmas Miracle, Secret Santa, or Snowstorm!')
  }
  if ((config.series ?? 1) > 1) {
    lines.push(`In a ${config.series}-round tournament, scores add up across every round for the podium and holiday awards.`)
  }
  lines.push('The most points wins. Players with the same top score share the win. Ho ho ho!')
  return lines
}

function model(): ViewModel {
  const activeCount = config.roster.filter(p => p.active).length
  return {
    ...library,
    config,
    game,
    series,
    ranking: game ? rank(game) : [],
    standings: currentStandings,
    awards: currentAwards,
    track,
    speaking,
    avatarTargetId,
    avatarUrls: avatarMap(),
    appVersion,
    updateInfo,
    updateStatus,
    updateError,
    updateToken,
    setUpdateToken: (token: string) => { updateToken = token },
    lines: instructions(),
    sizes: pairOptions(library.photos.length, activeCount, config.special, config.mode),
    voices: audio.voices(),
    update,
    action,
    setAvatarFromPhoto,
    giftContinue,
    giftBack,
    giftChooseTarget,
  }
}

function highlight(index: number) {
  modal.querySelectorAll('.rules-list li').forEach((el, i) => {
    el.classList.toggle('on', i === index)
    if (i === index) el.scrollIntoView({ block: 'nearest' })
  })
}

function setSpeaking(value: boolean) {
  speaking = value
  const button = modal.querySelector('[data-read]')
  if (button) button.textContent = value ? 'Stop Reading' : 'Read Rules'
  if (!value) highlight(-1)
}

function stopReading() {
  if (speaking) audio.stopNarration()
  setSpeaking(false)
}

function effects(events: GameEvent[], pan = 0) {
  for (const event of events) {
    if ('sound' in event) audio.play(event.sound, event.streak, pan)
    else showFeedback(toast, event.feedback)
  }
}

function syncPartyOverlay() {
  if (game && game.phase === 'gift' && game.pendingGift) {
    renderGiftOverlay(party, game, model())
  } else {
    party.replaceChildren()
  }
  const panel = current()
  app.inert = !!panel || !turnBanner.hidden || game?.phase === 'gift'
  party.inert = !!panel
}

function pick(index: number) {
  if (!game || busy || game.paused) return
  const actor = game.cur
  const before = game.scores[actor]
  const events = flip(game, index)
  if (events.length) {
    toast.hidden = true
    // Keep flips near their physical location without losing them on a mono TV.
    const card = app.querySelector(`.card[data-index="${index}"]`)?.getBoundingClientRect()
    const pan = card ? (card.left + card.width / 2) / window.innerWidth - .5 : 0
    effects(events, pan)
    drawBoard()
    const award = game.scores[actor] - before
    if (award > 0) spawnScoreDelta(actor, '+' + award + (award > game.streak ? ' ×2' : ''))
  }
}

function drawBoard() {
  if (!game) return
  renderBoard(app, game, pick, () => action('pause'))
  renderZoom(zoom, game)
  syncPartyOverlay()
}

function draw(index = 0) {
  const panel = current()
  if (panel !== 'win' && panel !== 'podium') stopConfetti()
  turnBanner.hidden = !!panel || !game?.handoff
  if (game) game.paused = !!panel || !turnBanner.hidden
  if (panel) {
    if (game) renderBoard(app, game, pick, () => action('pause'))
    app.inert = true
    party.inert = true
    renderPanel(modal, panel, model())
  } else {
    modal.replaceChildren()
    zoom.replaceChildren()
    if (game) {
      drawBoard()
    } else {
      party.replaceChildren()
      app.inert = false
      party.inert = false
      renderTitle(app, model())
    }
  }
  lastTime = performance.now()
  focusAt(surface(), index)
}

function open(panel: Panel) {
  stopReading()
  if (panel !== 'win' && panel !== 'round' && panel !== 'podium') audio.play('select')
  const root = surface()
  const index = activeControlIndex(root)
  panels.push({ panel, returnIndex: index })
  draw()
  if (panel === 'photos') modal.querySelector<HTMLButtonElement>('.actions button')?.focus()
}

function pauseWhenAway() {
  if (!game || game.paused || current() || game.phase === 'won' || game.phase === 'gift') return
  open('pause')
}

function resetToTitle() {
  hideTurnBanner(turnBanner)
  stopConfetti()
  stopReading()
  toast.hidden = true
  party.replaceChildren()
  game = null
  series = null
  currentStandings = []
  currentAwards = []
  avatarTargetId = null
  panels.length = 0
  draw()
}

function confirmIfActiveSeries(message: string, onConfirmed: () => void) {
  if (!series || series.finished) {
    onConfirmed()
    return
  }
  busy = true
  void bridge.confirm(message).then(ok => {
    busy = false
    if (ok) onConfirmed()
  }).catch(error => {
    busy = false
    report(error)
  })
}

function title() {
  confirmIfActiveSeries(
    'End the current tournament? Progress in this series is not saved and will be lost.',
    resetToTitle,
  )
}

function back() {
  const panel = current()
  if (panel === 'win' || panel === 'podium') return resetToTitle()
  if (panel === 'round') return
  if (!panel) {
    if (game?.phase === 'gift') {
      if (game.pendingGift?.step === 'target') giftBack()
      return
    }
    if (game) open('pause')
    return
  }
  if (panel === 'avatar') avatarTargetId = null
  stopReading()
  audio.play('back')
  draw(panels.pop()!.returnIndex)
}

function launchGame() {
  hideTurnBanner(turnBanner)
  stopConfetti()
  stopReading()
  toast.hidden = true
  party.replaceChildren()
  panels.length = 0
  currentStandings = []
  currentAwards = []
  const photoUrls = library.photos.map(photo => photo.url)
  const avatars = avatarMap()
  const activeCount = config.roster.filter(p => p.active).length
  const wantsSeries = (config.series ?? 1) > 1
  const wantsParty = config.mode === 'party'

  if (wantsSeries && activeCount > 1) {
    series = createSeries(config, photoUrls, avatars)
    const setup = getNextRoundSetup(series, config, avatars)
    game = newGame(setup.config, setup.photos, Math.random, { ...setup.options, useRosterOrder })
  } else {
    series = null
    game = newGame(config, photoUrls, Math.random, { avatars, useRosterOrder })
  }

  useRosterOrder = false
  boardFocusIndex = 0
  draw()
  if (activeCount === 1 && (wantsParty || wantsSeries)) {
    notice('Playing Classic Solo', 'Party Mode and tournaments need at least 2 active players.')
  }
}

function startGame(fromTitle = false) {
  if (library.photos.length === 1) {
    if (current() !== 'photos') open('photos')
    notice('Add one more photo', 'Two photos are needed to play with your own pictures.')
    return
  }
  if (fromTitle && !game && !current()) {
    busy = true
    audio.play('unwrap')
    void playTitleUnwrap(app).finally(() => {
      busy = false
      launchGame()
    })
    return
  }
  launchGame()
}

function startNextRound() {
  if (!series || series.finished) return
  stopConfetti()
  stopReading()
  toast.hidden = true
  party.replaceChildren()
  panels.length = 0
  const setup = getNextRoundSetup(series, config, avatarMap())
  game = newGame(setup.config, setup.photos, Math.random, setup.options)
  boardFocusIndex = 0
  draw()
}

function startRematch() {
  if (!series) return launchGame()
  hideTurnBanner(turnBanner)
  stopConfetti()
  stopReading()
  toast.hidden = true
  party.replaceChildren()
  panels.length = 0
  currentStandings = []
  currentAwards = []
  const avatars = avatarMap()
  series = createRematchSeries(series, config, avatars)
  const setup = getNextRoundSetup(series, config, avatars)
  game = newGame(setup.config, setup.photos, Math.random, setup.options)
  boardFocusIndex = 0
  draw()
}

function finishGiftResolution(target?: number) {
  if (!game?.pendingGift) return
  const gift = game.pendingGift
  const events = resolveGift(game, target)
  if (!events.length) return
  drawBoard()
  // The live HUD already announces these phases. Keep the photos unobstructed.
  const boardEffect = game.phase === 'miracle' || game.phase === 'snowstorm'
  effects(boardEffect ? events.filter(event => 'sound' in event) : events)
  playGiftEffect(app, gift, target)
  lastTime = performance.now()
  focusAt(app, boardFocusIndex)
}

function giftContinue() {
  if (!game || busy || game.phase !== 'gift' || !game.pendingGift) return
  if (game.pendingGift.step === 'intro' && game.pendingGift.needsTarget) {
    if (stepGift(game, 'target')) {
      syncPartyOverlay()
      focusAt(party, 0)
    }
    return
  }
  finishGiftResolution()
}

function giftBack() {
  if (!game || busy || game.phase !== 'gift' || !game.pendingGift) return
  if (game.pendingGift.step === 'target' && stepGift(game, 'intro')) {
    syncPartyOverlay()
    focusAt(party, 0)
  }
}

function giftChooseTarget(targetIndex: number) {
  if (!game || busy || game.phase !== 'gift' || !game.pendingGift) return
  finishGiftResolution(targetIndex)
}

async function cleanupOrphanAvatar(oldFilename: string | undefined) {
  if (!oldFilename) return
  const stillReferenced = config.roster.some(f => f.avatar === oldFilename)
  if (stillReferenced) return
  try {
    await bridge.deleteAvatar(oldFilename)
    library.avatars = await bridge.avatars()
  } catch {
    // Ignore if already removed manually
  }
}

function setFriendAvatar(friendId: string, filename: string | undefined) {
  const existing = config.roster.find(f => f.id === friendId)
  const previous = existing?.avatar
  const roster = config.roster.map(f => {
    if (f.id !== friendId) return f
    const next = { ...f }
    if (filename) next.avatar = filename
    else delete next.avatar
    return next
  })
  update({ roster })
  if (previous && previous !== filename) void cleanupOrphanAvatar(previous)
}

function setAvatarFromPhoto(friendId: string, photoFilename: string) {
  if (busy) return
  void (async () => {
    busy = true
    try {
      const copied = await bridge.copyPhotoToAvatar(photoFilename)
      library.avatars = await bridge.avatars()
      setFriendAvatar(friendId, copied.filename)
      if (current() === 'avatar') {
        avatarTargetId = null
        draw(panels.pop()!.returnIndex)
      } else {
        draw()
      }
    } catch (error) {
      report(error)
    } finally {
      busy = false
    }
  })()
}

async function refresh() {
  const [photos, avatars, music, santa] = await Promise.all([
    bridge.photos(),
    bridge.avatars(),
    bridge.music(),
    bridge.santa(),
  ])
  Object.assign(library, { photos, avatars, music, santa })
}

async function media(command: Action, arg?: string) {
  busy = true
  try {
    switch (command) {
      case 'exit':
        if (series && !series.finished) {
          const ok = await bridge.confirm('Exit Reindeer Games? Your current tournament is not saved and will end.')
          if (!ok) return
        }
        await saving
        return await bridge.exit()
      case 'folder': return await bridge.folder()
      case 'refresh': await refresh(); break
      case 'addPhotos': library.photos = await bridge.importPhotos(); break
      case 'deletePhoto':
        if (!arg || !await bridge.confirm('Delete ' + arg + ' from the game folder?')) return
        await bridge.deletePhoto(arg)
        library.photos = await bridge.photos()
        break
      case 'clearPhotos':
        if (!await bridge.confirm('Delete every photo in the game’s photos folder?')) return
        await bridge.clearPhotos()
        library.photos = []
        break
      case 'importAvatar': {
        const targetId = arg ?? avatarTargetId
        if (!targetId) return
        const imported = await bridge.importAvatar()
        if (!imported) return
        library.avatars = await bridge.avatars()
        setFriendAvatar(targetId, imported.filename)
        if (current() === 'avatar') {
          avatarTargetId = null
          draw(panels.pop()!.returnIndex)
          return
        }
        break
      }
      case 'clearAvatar': {
        const targetId = arg ?? avatarTargetId
        if (!targetId) return
        setFriendAvatar(targetId, undefined)
        if (current() === 'avatar') {
          avatarTargetId = null
          draw(panels.pop()!.returnIndex)
          return
        }
        break
      }
      case 'addMusic': {
        const songs = await bridge.importMusic()
        const added = songs.length > library.music.length
        library.music = songs
        if (added) update({ musicMode: 'mine' })
        break
      }
      case 'clearMusic':
        if (!await bridge.confirm('Delete every song in the game’s music folder?')) return
        await bridge.clearMusic()
        library.music = []
        if (config.musicMode === 'mine') update({ musicMode: 'carols' })
        break
      case 'addSanta': library.santa = await bridge.importSanta(); break
      case 'clearSanta':
        if (!await bridge.confirm('Delete the Santa recording from the game folder?')) return
        await bridge.clearSanta()
        library.santa = null
        break
    }
    const activeCount = config.roster.filter(p => p.active).length
    const pairs = pairCount(library.photos.length, config.pairs, activeCount, config.special, config.mode)
    if (pairs && pairs !== config.pairs) update({ pairs })
    audio.configure(config, library)
    // A game cannot resume with broken image URLs after a player removes photos.
    if (game?.deck.some(c => c.img && !library.photos.some(file => file.url === c.img))) {
      game = null
      series = null
      party.replaceChildren()
      panels.length = 0
      draw()
      open('photos')
      notice('Photo set changed', 'Start a new game with your updated photos.')
    } else {
      draw()
      if (current() === 'photos') modal.querySelector<HTMLButtonElement>('.actions button')?.focus()
    }
  } catch (error) {
    report(error)
  } finally {
    busy = false
  }
}

async function checkForUpdates() {
  if (busy) return
  busy = true
  updateStatus = 'checking'
  updateError = ''
  if (current() === 'updates') draw()
  try {
    updateInfo = await bridge.checkForUpdate(updateToken)
    updateStatus = 'idle'
  } catch (error) {
    updateStatus = 'error'
    updateError = String(error)
  } finally {
    busy = false
    if (current() === 'updates') draw()
  }
}

async function installLatestUpdate() {
  if (busy || !updateInfo?.assetUrl || !updateInfo.canInstall) return
  busy = true
  updateStatus = 'installing'
  updateError = ''
  if (current() === 'updates') draw()
  try {
    await saving
    await bridge.installUpdate(updateInfo.assetUrl, updateToken)
  } catch (error) {
    updateStatus = 'error'
    updateError = String(error)
    busy = false
    if (current() === 'updates') draw()
  }
}

function action(command: Action, arg?: string) {
  if (busy) return
  switch (command) {
    case 'play': return startGame(!game && !current())
    case 'nextRound': return startNextRound()
    case 'rematch': return startRematch()
    case 'abandonSeries':
      return confirmIfActiveSeries(
        'Restart this tournament from Round 1? Current standings will be reset.',
        startRematch,
      )
    case 'back': return back()
    case 'title': return title()
    case 'how': return current() === 'how' ? back() : open('how')
    case 'pause':
      if (game && game.phase !== 'won') {
        if (current()) back()
        else open('pause')
      }
      return
    case 'pickAvatar':
      if (!arg) return
      avatarTargetId = arg
      return open('avatar')
    case 'players':
    case 'avatar':
    case 'photos':
    case 'rules':
    case 'music':
    case 'updates':
    case 'win':
    case 'round':
    case 'podium':
      return open(command)
    case 'checkUpdate':
      return void checkForUpdates()
    case 'installUpdate':
      return void installLatestUpdate()
    case 'skip':
      audio.next()
      if (config.musicMode !== 'off' && track) notice('Now Playing', track)
      return
    case 'testSound': return audio.play('match')
    case 'read':
      if (speaking) return stopReading()
      setSpeaking(true)
      return audio.narrate(instructions(), highlight, () => setSpeaking(false))
    default: void media(command, arg)
  }
}

function handleRoundWon() {
  if (!game) return
  // The final pair's bonus can otherwise cover the winner or podium heading.
  toast.hidden = true
  if (series) {
    const result = recordRound(series, game)
    series = result.series
    currentStandings = result.standings
    if (series.finished) {
      currentAwards = computeAwards(series)
      audio.play('trophy')
      open('podium')
    } else {
      currentAwards = []
      audio.play('round_win')
      open('round')
    }
    return
  }
  open('win')
}

function tick(now: number) {
  requestAnimationFrame(tick)
  const active = game
  if (!active || active.paused || active.phase === 'won') return
  const previous = active.phase
  const previousSeconds = Math.ceil(active.remaining / 1000)
  const events = advance(active, now - lastTime, Math.random, true)
  lastTime = now
  const nextPhase = active.phase as GameState['phase']
  const phaseChanged = previous !== nextPhase
  const turnPassed = active.handoff
  const seconds = Math.ceil(active.remaining / 1000)
  const peekTick = nextPhase === 'peek' && seconds <= 3 && seconds < previousSeconds
  if (peekTick) audio.play('tick')
  if (phaseChanged || turnPassed || peekTick || events.length ||
    (now - lastDraw >= 100 && (nextPhase === 'peek' || nextPhase === 'miracle' || (nextPhase === 'turn' && active.timer)))) {
    lastDraw = now
    if (phaseChanged && nextPhase === 'gift') {
      boardFocusIndex = activeControlIndex(app)
    }
    drawBoard()
    // Suppress duplicate single-game 'win' cue when tournament plays 'round_win' or 'trophy'.
    const filteredEvents = series
      ? events.filter(e => !('sound' in e && e.sound === 'win'))
      : events
    effects(filteredEvents)
    if (turnPassed) {
      const first = turnPassed === 'closing'
      const reason = first
        ? 'Santa picked first up'
        : turnPassed === 'cap'
          ? '3 in a Row! · Streak maxed'
          : turnPassed === 'turn'
            ? 'Time’s up!'
            : 'No match'
      boardFocusIndex = activeControlIndex(app)
      app.inert = true
      if (!first) audio.play('handoff')
      showTurnBanner(turnBanner, active.profiles[active.cur], reason, first, () => {
        if (current() || game !== active || busy) return
        audio.play('select')
        hideTurnBanner(turnBanner)
        active.handoff = undefined
        active.paused = false
        lastTime = performance.now()
        drawBoard()
        focusAt(app, boardFocusIndex)
      })
      focusAt(turnBanner)
    }
    if (phaseChanged && nextPhase === 'gift') {
      focusAt(party, 0)
    }
    if (nextPhase === 'won') {
      handleRoundWon()
    }
  }
}

async function init() {
  const snow = document.getElementById('snow')!
  for (let i = 0; i < 76; i++) {
    const flake = document.createElement('i')
    const duration = 8 + Math.random() * 8 + (i % 2) * 8
    flake.style.setProperty('--duration', duration + 's')
    flake.style.setProperty('--delay', -Math.random() * duration + 's')
    flake.style.setProperty('--x', Math.random() * 100 + '%')
    flake.style.setProperty('--size', (3 + Math.random() * 5) + 'px')
    flake.style.setProperty('--drift', (Math.random() * 120 - 60) + 'px')
    snow.append(flake)
  }
  config = await bridge.load()
  appVersion = await bridge.appVersion().catch(() => '')
  await refresh()
  let upgraded = false
  if (!config.roster.length) {
    config.roster.push({ name: 'Player 1', active: true })
    upgraded = true
  }
  if (!config.roster.some(p => p.active)) {
    config.roster[0].active = true
    upgraded = true
  }
  const normalized = ensureRosterIds(config.roster)
  config.roster = normalized.roster
  if (normalized.changed) upgraded = true
  if (![0, 10, 15, 20, 30, 45].includes(config.timer)) config.timer = 20
  if (![1, 2, 3].includes(config.reveal)) config.reveal = 2
  if (config.mode !== 'party') config.mode = 'classic'
  if (config.series !== 3 && config.series !== 5) config.series = 1
  config.volume = Math.min(100, config.volume)
  config.sfxVolume = Math.min(100, config.sfxVolume ?? DEFAULT_SFX_VOLUME)
  const activeCount = config.roster.filter(p => p.active).length
  config.pairs = pairCount(library.photos.length, config.pairs, activeCount, config.special, config.mode) || 12
  if (config.musicMode !== 'off') rememberedMode = config.musicMode
  if (upgraded) {
    const snapshot = config
    saving = saving.then(() => bridge.save(snapshot)).catch(report)
  }
  audio.configure(config, library)
  resetToTitle()
  window.addEventListener('blur', pauseWhenAway)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseWhenAway()
  })
  connectController(surface, key => {
    if (key !== 'music') return action(key)
    if (current() === 'how') return action('read')
    update({ musicMode: config.musicMode === 'off' ? rememberedMode : 'off' })
    if (current() === 'music') draw()
    notice(config.musicMode === 'off' ? 'Music off' : 'Music on', track)
  }, audio.unlock, () => audio.play('move'), () => busy)
  requestAnimationFrame(tick)
}

init().catch(error => {
  app.className = 'title'
  const message = document.createElement('p')
  message.textContent = 'Couldn’t load game data. Check config.json and folder permissions. ' + String(error)
  const exit = document.createElement('button')
  exit.textContent = 'Exit Game'
  exit.onclick = () => void bridge.exit()
  app.replaceChildren(message, exit)
  exit.focus()
})
