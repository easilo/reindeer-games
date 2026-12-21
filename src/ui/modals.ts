import { gift, grinch, santa } from '../core/art'
import { deckBreakdown, effectiveMode, giftPairLimit, pairCount, pairOptions, randomizeActivePlayers } from '../core/gameState'
import { createPortrait } from './portraits'
import { renderPodiumPanel, renderRoundPanel, renderWinPanel as renderResultsWinPanel } from './results'
import { DEFAULT_SFX_VOLUME, playerColor } from '../core/types'
import type { Friend, GameMode, SeriesLength, MusicMode, PanelRenderer, ViewModel } from '../core/types'

function makeButton(label: string, onClick: () => void, secondary = false): HTMLButtonElement {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.textContent = label
  if (secondary) btn.className = 'secondary'
  btn.addEventListener('click', onClick)
  return btn
}

function makeShell(titleText: string, isDrawer = false) {
  const overlay = document.createElement('div')
  overlay.className = 'overlay'

  const panel = document.createElement('div')
  panel.className = isDrawer ? 'panel drawer' : 'panel'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  panel.setAttribute('aria-label', titleText)

  const heading = document.createElement('h2')
  heading.textContent = titleText

  const content = document.createElement('div')
  content.className = 'content'

  const actions = document.createElement('div')
  actions.className = 'actions'

  panel.append(heading, content, actions)
  overlay.appendChild(panel)
  return { overlay, panel, heading, content, actions }
}

function friendPortrait(model: ViewModel, friend: Friend, index: number, size: 'sm' | 'lg') {
  return createPortrait({
    name: friend.name,
    color: playerColor(index),
    avatarUrl: friend.avatar ? model.avatarUrls[friend.avatar] : undefined,
  }, { size, bauble: true })
}

function renderAvatarPanel(root: HTMLElement, model: ViewModel) {
  const { overlay, content, actions } = makeShell('Choose Portrait')
  actions.append(makeButton('Back', () => model.action('back'), true))
  root.replaceChildren(overlay)
  const index = model.config.roster.findIndex(f => f.id === model.avatarTargetId)
  const friend = model.config.roster[index]
  const id = friend?.id
  if (!id) {
    content.textContent = 'Player unavailable. Go back to choose another player.'
    return
  }

  const preview = document.createElement('div')
  preview.className = 'avatar-preview'
  const name = document.createElement('strong')
  name.textContent = friend.name
  preview.append(friendPortrait(model, friend, index, 'lg'), name)
  const controls = document.createElement('div')
  controls.className = 'row'
  controls.append(makeButton('Choose Image File...', () => model.action('importAvatar', id)))
  if (friend.avatar) {
    controls.append(makeButton('Remove Portrait', () => model.action('clearAvatar', id), true))
  }
  const note = document.createElement('div')
  note.textContent = 'Portraits are saved independently in avatars/ and never added to the card deck.'
  content.append(preview, controls, note)

  if (model.photos.length) {
    const heading = document.createElement('h3')
    heading.textContent = 'Or pick from deck photos'
    const grid = document.createElement('div')
    grid.className = 'avatar-grid'
    for (const photo of model.photos) {
      const button = makeButton('', () => model.setAvatarFromPhoto(id, photo.filename))
      const img = document.createElement('img')
      img.alt = photo.filename
      img.loading = 'lazy'
      img.src = photo.url
      button.append(img)
      grid.append(button)
    }
    content.append(heading, grid)
  }
}

function renderPlayersPanel(root: HTMLElement, model: ViewModel): void {
  const { overlay, content, actions } = makeShell('Players')
  let roster: Friend[] = model.config.roster.map((f) => ({ ...f }))

  const persist = (start = false) => {
    const copy = roster.map((f) => ({ ...f }))
    model.update({ roster: copy }, start)
  }

  const list = document.createElement('div')
  list.className = 'roster'

  const randomize = makeButton('Randomize Order', () => {
    roster = randomizeActivePlayers(roster)
    model.update({ roster }, false, true)
    drawRoster()
  }, true)
  const drawRoster = () => {
    randomize.disabled = roster.filter(friend => friend.active).length < 2
    list.replaceChildren()
    roster.forEach((friend, index) => {
      const row = document.createElement('div')
      row.className = 'row'

      const toggle = document.createElement('input')
      toggle.type = 'checkbox'
      toggle.checked = friend.active
      toggle.setAttribute('aria-label', `Include ${friend.name}`)
      toggle.addEventListener('change', () => {
        const activeCount = roster.filter((f) => f.active).length
        if (!toggle.checked && activeCount <= 1) {
          toggle.checked = true
          return
        }
        roster = roster.map((f, i) => (i === index ? { ...f, active: toggle.checked } : f))
        randomize.disabled = roster.filter(friend => friend.active).length < 2
        persist(false)
      })

      const avatar = makeButton('', () => model.action('pickAvatar', friend.id))
      avatar.className = 'avatar-btn'
      const refreshPortrait = (name: string) => {
        avatar.setAttribute('aria-label', `Choose portrait for ${name}`)
        avatar.replaceChildren(friendPortrait(model, { ...friend, name }, index, 'sm'))
        toggle.setAttribute('aria-label', `Include ${name}`)
      }
      refreshPortrait(friend.name)

      const nameInput = document.createElement('input')
      nameInput.type = 'text'
      nameInput.maxLength = 20
      nameInput.value = friend.name
      nameInput.setAttribute('aria-label', `Rename ${friend.name}`)
      nameInput.addEventListener('change', () => {
        const trimmed = nameInput.value.trim() || `Player ${index + 1}`
        nameInput.value = trimmed
        refreshPortrait(trimmed)
        nameInput.setAttribute('aria-label', `Rename ${trimmed}`)
        roster = roster.map((f, i) => (i === index ? { ...f, name: trimmed } : f))
        persist(false)
      })

      const removeBtn = makeButton(
        'Remove',
        () => {
          if (roster.length <= 1) return
          roster = roster.filter((_, i) => i !== index)
          if (!roster.some((f) => f.active) && roster[0]) {
            roster[0] = { ...roster[0], active: true }
          }
          persist(false)
          drawRoster()
          list.querySelectorAll<HTMLInputElement>('input[type=checkbox]')[Math.min(index, roster.length - 1)]?.focus()
        },
        true,
      )
      removeBtn.disabled = roster.length <= 1

      row.append(toggle, avatar, nameInput, removeBtn)
      list.appendChild(row)
    })
  }

  drawRoster()

  const addRow = document.createElement('div')
  addRow.className = 'row'
  const addInput = document.createElement('input')
  addInput.type = 'text'
  addInput.maxLength = 20
  addInput.placeholder = 'New player name...'
  addInput.setAttribute('aria-label', 'New player name')

  const addPlayer = () => {
    const name = addInput.value.trim() || `Player ${roster.length + 1}`
    // update() replaces config without returning the normalized roster to this open panel.
    const id = 'f-' + crypto.getRandomValues(new Uint32Array(4)).join('-')
    roster = [...roster, { id, name, active: true }]
    addInput.value = ''
    persist(false)
    drawRoster()
  }

  addInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      addPlayer()
    }
  })

  const addBtn = makeButton('Add Player', addPlayer)
  addRow.append(addInput, addBtn)

  content.append(list, addRow)
  actions.append(
    makeButton('Save & Play', () => persist(true)),
    randomize,
    makeButton('Back', () => model.action('back'), true),
  )

  root.replaceChildren(overlay)
}

function renderPhotosPanel(root: HTMLElement, model: ViewModel): void {
  const { overlay, content, actions } = makeShell(`Photos (${model.photos.length})`)

  if (model.photos.length === 0) {
    const note = document.createElement('p')
    note.textContent = 'No custom photos yet. Using 18 built-in festive faces.'
    content.appendChild(note)
  } else {
    const thumbs = document.createElement('div')
    thumbs.className = 'thumbs'
    for (const photo of model.photos) {
      const item = document.createElement('div')
      item.className = 'thumb'

      const img = document.createElement('img')
      img.src = photo.url
      img.alt = photo.filename
      img.loading = 'lazy'
      img.draggable = false

      const del = makeButton('Remove', () => model.action('deletePhoto', photo.filename), true)
      del.setAttribute('aria-label', `Delete ${photo.filename}`)

      item.append(img, del)
      thumbs.appendChild(item)
    }
    content.appendChild(thumbs)
  }

  actions.append(
    makeButton('Add Photos', () => model.action('addPhotos')),
    makeButton('Open Folder', () => model.action('folder'), true),
    makeButton('Refresh', () => model.action('refresh'), true),
  )
  if (model.photos.length > 0) {
    actions.append(makeButton('Clear All', () => model.action('clearPhotos'), true))
  }
  actions.append(makeButton('Back', () => model.action('back'), true))

  root.replaceChildren(overlay)
}

function renderRulesPanel(root: HTMLElement, model: ViewModel): void {
  const { overlay, content, actions } = makeShell('Game Rules')
  const { config } = model
  const active = config.roster.filter(f => f.active).length
  const select = (label: string, value: string | number, choices: [string | number, string][]) => {
    const row = document.createElement('label')
    row.className = 'row'
    const control = document.createElement('select')
    for (const [key, caption] of choices) {
      control.add(new Option(caption, String(key), false, key === value))
    }
    row.append(label, control)
    content.append(row)
    return control
  }
  const mode = select('Mode', config.mode ?? 'classic', [
    ['classic', 'Classic'], ['party', 'Party (Mystery Presents)'],
  ])
  const series = select('Series', config.series ?? 1, [
    [1, 'Single game'], [3, '3 rounds'], [5, '5 rounds'],
  ])
  const initialMode = effectiveMode(config.mode, active)
  const initialSizes = pairOptions(model.photos.length, active, config.special, initialMode)
  const initialPairs = pairCount(model.photos.length, config.pairs, active, config.special, initialMode)
  const pairs = select('Deck Size', initialPairs,
    initialSizes.map(n => [n, `${n} pairs (${n * 2} cards)`]))
  const presents = select('Mystery Presents', 1, [])
  const presentRow = presents.parentElement!
  const presentHint = document.createElement('small')
  presentHint.textContent = 'Each pair has a different effect.'
  presentHint.setAttribute('aria-hidden', 'true')
  presentRow.insertBefore(presentHint, presents)
  const timer = select('Turn Timer', config.timer,
    [0, 10, 15, 20, 30, 45].map(n => [n, n ? `${n}s` : 'Off']))
  const reveal = select('Miss Reveal Delay', config.reveal, [1, 2, 3].map(n => [n, `${n}s`]))
  const specialRow = document.createElement('label')
  specialRow.className = 'row'
  const special = document.createElement('input')
  special.type = 'checkbox'
  special.checked = config.special
  specialRow.append('Santa & Grinch Cards', special)

  const summary = document.createElement('output')
  summary.className = 'deck-summary'
  const note = document.createElement('div')
  content.append(specialRow, summary, note)
  const syncPairOptions = () => {
    const actualMode = effectiveMode(mode.value as GameMode, active)
    const sizes = pairOptions(model.photos.length, active, special.checked, actualMode)
    const existing = Array.from(pairs.options, opt => Number(opt.value))
    if (existing.length === sizes.length && existing.every((v, i) => v === sizes[i])) return
    const current = Number(pairs.value)
    const next = sizes.includes(current)
      ? current
      : sizes.reduce((a, b) => Math.abs(b - current) < Math.abs(a - current) ? b : a, sizes[0] ?? 0)
    pairs.replaceChildren()
    for (const n of sizes) {
      pairs.add(new Option(`${n} pairs (${n * 2} cards)`, String(n), false, n === next))
    }
  }
  const syncPresents = () => {
    const isParty = effectiveMode(mode.value as GameMode, active) === 'party'
    const limit = giftPairLimit(Number(pairs.value), special.checked)
    presentRow.hidden = !isParty || !limit
    if (presentRow.hidden || presents.options.length === limit) return
    const selected = Math.min(limit, Number(presents.value) || config.giftPairs || 1)
    presents.replaceChildren()
    for (let n = 1; n <= limit; n++) {
      const label = `${n * 2} cards (${n} ${n === 1 ? 'pair' : 'pairs'})`
      presents.add(new Option(label, String(n), false, n === selected))
    }
  }
  const settings = () => ({
    mode: mode.value as GameMode,
    series: Number(series.value) as SeriesLength,
    pairs: Number(pairs.value),
    giftPairs: Number(presents.value) || config.giftPairs || 1,
    timer: Number(timer.value),
    reveal: Number(reveal.value),
    special: special.checked,
  })
  const save = makeButton('Save & Play', () => model.update(settings(), true))
  const refresh = () => {
    syncPairOptions()
    syncPresents()
    const rules = settings()
    const actualMode = effectiveMode(rules.mode, active)
    const breakdown = deckBreakdown(rules.pairs, active, rules.special, actualMode, rules.giftPairs)
    const parts = [`${breakdown.photoPairs} photo pairs`]
    if (breakdown.specialPairs) parts.push('Santa & Grinch')
    if (breakdown.giftPairs) parts.push(`${breakdown.giftPairs} present ${breakdown.giftPairs === 1 ? 'pair' : 'pairs'}`)
    summary.textContent = rules.pairs ? `${parts.join(' + ')} = ${breakdown.cards} cards` : 'Choose at least two photos to play.'
    save.disabled = !pairs.value
    note.textContent = active < 2
      ? 'Solo roster plays a single Classic game (no timer, special cards, or Mystery Presents). Add 2+ active players for Party Mode or Tournaments.'
      : rules.series > 1
        ? 'Tournaments lock players, photos, and rules for the whole series. Exiting ends the series.'
        : ''
    note.hidden = !note.textContent
  }
  content.addEventListener('change', () => {
    refresh()
    if (pairs.value) model.update(settings())
  })
  refresh()
  actions.append(save, makeButton('Back', () => model.action('back'), true))
  root.replaceChildren(overlay)
}

function renderMusicPanel(root: HTMLElement, model: ViewModel): void {
  const { overlay, content, actions, panel } = makeShell('Music & Audio')
  panel.classList.add('audio-panel')

  const trackRow = document.createElement('div')
  trackRow.className = 'row now-playing'
  const trackLabel = document.createElement('span')
  trackLabel.textContent = 'Now Playing'
  const trackValue = document.createElement('strong')
  trackValue.setAttribute('data-track', '')
  trackValue.textContent = model.track || 'Silent'
  trackRow.append(trackLabel, trackValue)

  const modeRow = document.createElement('label')
  modeRow.className = 'row'
  const modeLabel = document.createElement('span')
  modeLabel.textContent = 'Music Mode'
  const modeSelect = document.createElement('select')
  const modeOptions: Array<{ value: MusicMode; label: string }> = [
    { value: 'carols', label: 'Holiday Carols' },
    { value: 'mine', label: `My Music (${model.music.length})` },
    { value: 'off', label: 'Off' },
  ]
  for (const item of modeOptions) {
    const opt = document.createElement('option')
    opt.value = item.value
    opt.textContent = item.label
    if (item.value === model.config.musicMode) opt.selected = true
    modeSelect.appendChild(opt)
  }
  modeSelect.addEventListener('change', () => {
    model.update({ musicMode: modeSelect.value as MusicMode })
  })
  modeRow.append(modeLabel, modeSelect)

  const preview = makeButton('Test Sound', () => model.action('testSound'), true)
  const sfxRow = document.createElement('div')
  sfxRow.className = 'row'
  const sfxLabel = document.createElement('label')
  const sfxCheck = document.createElement('input')
  sfxCheck.type = 'checkbox'
  sfxCheck.checked = model.config.sfx
  sfxLabel.append(sfxCheck, 'Sound Effects')
  sfxRow.append(sfxLabel, preview)

  function volumeRow(label: string, key: 'volume' | 'sfxVolume', value: number) {
    const row = document.createElement('label')
    row.className = 'row volume-row'
    const range = document.createElement('input')
    range.type = 'range'
    range.min = '0'
    range.max = '100'
    range.step = '5'
    range.value = String(value)
    range.setAttribute('aria-label', label)
    const level = document.createElement('span')
    level.textContent = value + '%'
    range.addEventListener('input', () => {
      level.textContent = range.value + '%'
      model.update({ [key]: Number(range.value) })
      if (key === 'sfxVolume') showMuteState()
    })
    row.append(label, range, level)
    return { row, range }
  }

  const music = volumeRow('Music volume', 'volume', model.config.volume)
  const effects = volumeRow('Effects volume', 'sfxVolume', model.config.sfxVolume ?? DEFAULT_SFX_VOLUME)
  function showMuteState() {
    effects.range.disabled = !sfxCheck.checked
    preview.disabled = !sfxCheck.checked || effects.range.value === '0'
  }
  showMuteState()
  sfxCheck.addEventListener('change', () => {
    model.update({ sfx: sfxCheck.checked })
    showMuteState()
  })

  const santaRow = document.createElement('div')
  santaRow.className = 'row'
  const santaLabel = document.createElement('span')
  santaLabel.textContent = model.santa
    ? `Santa Audio: ${model.santa.filename}`
    : 'Santa Voice: AI Santa (Built-in)'
  santaRow.appendChild(santaLabel)

  if (model.santa) {
    santaRow.append(
      makeButton('Replace', () => model.action('addSanta')),
      makeButton('Remove', () => model.action('clearSanta'), true),
    )
  }

  content.append(trackRow, modeRow, music.row, sfxRow, effects.row, santaRow)
  if (!model.santa) content.append(makeButton('Upload Santa Audio', () => model.action('addSanta'), true))

  actions.append(
    makeButton('Next Song', () => model.action('skip')),
    makeButton('Add Songs', () => model.action('addMusic')),
  )
  if (model.music.length > 0) {
    actions.append(makeButton('Clear Songs', () => model.action('clearMusic'), true))
  }
  actions.append(
    makeButton('Open Folder', () => model.action('folder'), true),
    makeButton('Back', () => model.action('back'), true),
  )

  root.replaceChildren(overlay)
}

function renderHowPanel(root: HTMLElement, model: ViewModel): void {
  const { overlay, content, actions } = makeShell('How to Play')

  const showcase = document.createElement('div')
  showcase.className = 'rules-showcase'
  const illustrate = (svg: string, caption: string) => {
    const figure = document.createElement('figure')
    figure.innerHTML = svg
    const label = document.createElement('figcaption')
    label.textContent = caption
    figure.append(label)
    showcase.append(figure)
  }
  const active = model.config.roster.filter(f => f.active).length
  if (active > 1 && model.config.special) {
    illustrate(santa, 'Reset your streak')
    illustrate(grinch, 'Steal up to 2 points')
  }
  if (effectiveMode(model.config.mode, active) === 'party') illustrate(gift, 'Match any two presents. Effects never repeat in a round.')
  if (showcase.childElementCount) content.append(showcase)

  const list = document.createElement('ol')
  list.className = 'rules-list'
  for (const line of model.lines) {
    const li = document.createElement('li')
    li.textContent = line
    list.appendChild(li)
  }
  content.appendChild(list)

  const readBtn = makeButton(model.speaking ? 'Stop Reading' : 'Read Rules', () => model.action('read'))
  readBtn.setAttribute('data-read', '')

  actions.append(readBtn, makeButton('Back', () => model.action('back'), true))
  root.replaceChildren(overlay)
}

function formatBytes(bytes: number): string {
  if (!bytes) return ''
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function renderUpdatesPanel(root: HTMLElement, model: ViewModel): void {
  const { overlay, content, actions } = makeShell('Updates')
  const { updateInfo, updateStatus, updateError } = model
  const working = updateStatus === 'checking' || updateStatus === 'installing'

  const versionRow = document.createElement('div')
  versionRow.className = 'row'
  const versionLabel = document.createElement('span')
  versionLabel.textContent = 'Installed Version'
  const versionValue = document.createElement('strong')
  versionValue.textContent = model.appVersion ? `v${model.appVersion}` : 'Unknown'
  versionRow.append(versionLabel, versionValue)

  const statusRow = document.createElement('div')
  statusRow.className = 'row'
  const statusLabel = document.createElement('span')
  statusLabel.textContent = 'Status'
  const statusValue = document.createElement('strong')
  if (updateStatus === 'checking') {
    statusValue.textContent = 'Checking GitHub for the latest release...'
  } else if (updateStatus === 'installing') {
    statusValue.textContent = 'Downloading ReindeerGames.exe and restarting...'
  } else if (updateStatus === 'error') {
    statusValue.className = 'update-error'
    statusValue.textContent = updateError || 'Could not check for updates.'
  } else if (updateInfo) {
    const size = formatBytes(updateInfo.assetSize)
    const sizeNote = size ? ` (${size})` : ''
    statusValue.textContent = updateInfo.updateAvailable
      ? `Update available: ${updateInfo.tag}${sizeNote}`
      : `Up to date (${updateInfo.tag}${sizeNote})`
  } else {
    statusValue.textContent = 'Offline-ready. Select Check for Updates when connected.'
  }
  statusRow.append(statusLabel, statusValue)
  content.append(versionRow, statusRow)

  if (updateInfo?.notes?.trim()) {
    const notes = document.createElement('pre')
    notes.className = 'update-notes'
    notes.textContent = updateInfo.notes.trim()
    content.append(notes)
  }

  if (updateInfo && !updateInfo.canInstall) {
    const note = document.createElement('div')
    note.textContent = updateInfo.assetUrl
      ? 'In-app install is available in the portable release build (ReindeerGames.exe).'
      : 'Latest release does not include ReindeerGames.exe yet.'
    content.append(note)
  }

  const tokenRow = document.createElement('label')
  tokenRow.className = 'row update-token'
  const tokenLabel = document.createElement('span')
  tokenLabel.textContent = 'GitHub Token (private repo)'
  const tokenInput = document.createElement('input')
  tokenInput.type = 'password'
  tokenInput.autocomplete = 'off'
  tokenInput.placeholder = 'Optional — leave blank if repo is public'
  tokenInput.value = model.updateToken
  tokenInput.disabled = working
  tokenInput.addEventListener('input', () => model.setUpdateToken(tokenInput.value))
  tokenRow.append(tokenLabel, tokenInput)
  content.append(tokenRow)

  const checkBtn = makeButton(
    updateInfo ? 'Check Again' : 'Check for Updates',
    () => model.action('checkUpdate'),
    Boolean(updateInfo?.updateAvailable && updateInfo.canInstall),
  )
  checkBtn.disabled = working

  if (updateInfo?.canInstall && updateInfo.assetUrl) {
    const installBtn = makeButton(
      updateInfo.updateAvailable ? `Download & Restart (${updateInfo.tag})` : `Reinstall ${updateInfo.tag}`,
      () => model.action('installUpdate'),
      !updateInfo.updateAvailable,
    )
    installBtn.disabled = working
    if (updateInfo.updateAvailable) {
      actions.append(installBtn, checkBtn)
    } else {
      actions.append(checkBtn, installBtn)
    }
  } else {
    actions.append(checkBtn)
  }

  const backBtn = makeButton('Back', () => model.action('back'), true)
  backBtn.disabled = updateStatus === 'installing'
  actions.append(backBtn)
  root.replaceChildren(overlay)
}

function renderPausePanel(root: HTMLElement, model: ViewModel): void {
  const { overlay, content } = makeShell('Paused', true)

  const menu = document.createElement('nav')
  menu.className = 'menu'
  menu.setAttribute('aria-label', 'Pause menu')

  const series = model.series
  const locked = series && !series.finished
  if (locked) {
    const badge = document.createElement('strong')
    badge.className = 'series-badge'
    badge.textContent = `Round ${series.currentRound} of ${series.totalRounds}`
    const note = document.createElement('div')
    note.className = 'series-lock-note'
    note.textContent = 'Roster, photos, and rules are locked for this tournament. Exiting ends the series.'
    content.append(badge, note)
  }
  menu.append(
    makeButton('Resume', () => model.action('back')),
    locked ? makeButton('Restart Series', () => model.action('abandonSeries'))
      : makeButton('New Game', () => model.action('play')),
  )
  for (const key of ['players', 'photos', 'rules'] as const) {
    const button = makeButton(key[0].toUpperCase() + key.slice(1), () => model.action(key))
    button.disabled = !!locked
    menu.append(button)
  }
  menu.append(
    makeButton('Music', () => model.action('music')),
    makeButton('How to Play', () => model.action('how')),
    makeButton('Title Screen', () => model.action('title'), true),
    makeButton('Exit Game', () => model.action('exit'), true),
  )

  content.appendChild(menu)
  root.replaceChildren(overlay)
}

export const renderPanel: PanelRenderer = (root, panel, model) => {
  switch (panel) {
    case 'players':
      renderPlayersPanel(root, model)
      break
    case 'avatar':
      renderAvatarPanel(root, model)
      break
    case 'photos':
      renderPhotosPanel(root, model)
      break
    case 'rules':
      renderRulesPanel(root, model)
      break
    case 'music':
      renderMusicPanel(root, model)
      break
    case 'how':
      renderHowPanel(root, model)
      break
    case 'updates':
      renderUpdatesPanel(root, model)
      break
    case 'pause':
      renderPausePanel(root, model)
      break
    case 'round':
      renderRoundPanel(root, model)
      break
    case 'podium':
      renderPodiumPanel(root, model)
      break
    case 'win':
      renderResultsWinPanel(root, model)
      break
  }
}
