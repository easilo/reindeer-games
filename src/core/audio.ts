import type { AppConfig, GameAudio, Library, MediaFile, MusicMode, Sound } from './types'

interface Carol {
  name: string
  bpm: number
  n: string
}

const CAROLS: Carol[] = [
  {
    name: 'Jingle Bells',
    bpm: 200,
    n: 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 G4:1 G4:1 F4:1 D4:1 C4:4',
  },
  {
    name: 'We Wish You a Merry Christmas',
    bpm: 170,
    n: 'D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1 B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:3',
  },
  {
    name: 'Deck the Halls',
    bpm: 180,
    n: 'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 D4:1.5 E4:.5 F4:1 D4:1 E4:1.5 F4:.5 G4:1 D4:1 E4:.5 F#4:.5 G4:1 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 E4:1 D4:1 C4:2',
  },
]

const SEMI: Record<string, number> = {
  C: 0,
  'C#': 1,
  D: 2,
  'D#': 3,
  E: 4,
  F: 5,
  'F#': 6,
  G: 7,
  'G#': 8,
  A: 9,
  'A#': 10,
  B: 11,
}

function hz(note: string): number {
  const m = note.match(/^([A-G]#?)(\d)$/)
  if (!m) return 440
  const semi = SEMI[m[1]] ?? 0
  const oct = Number(m[2])
  return 440 * Math.pow(2, (semi + 12 * (oct + 1) - 69) / 12)
}

function rankVoice(v: SpeechSynthesisVoice): number {
  const n = v.name
  let sc = 0
  if (/natural|neural|online|enhanced|premium/i.test(n)) sc += 50
  if (/guy|davis|christopher|eric|roger|steffan|andrew|brian|ryan|thomas|daniel|aaron|arthur|fred|alex|male/i.test(n)) sc += 25
  if (/female|aria|jenny|samantha|karen|moira|tessa|zira|libby|sonia|michelle|ava|emma/i.test(n)) sc -= 20
  if (/^en[-_]US/i.test(v.lang)) sc += 5
  else if (/^en[-_]GB/i.test(v.lang)) sc += 4
  return sc
}

const SANTA_CLIP_MAP: Readonly<Record<string, string>> = {
  'Ho ho ho! You have five seconds to see every card. Remember where the pairs are!': '/audio/santa/peek.mp3',
  'Move with the stick or D-pad. Press A to flip two cards, one at a time.': '/audio/santa/controls.mp3',
  'Each pair earns a point. Miss a pair? Try again.': '/audio/santa/solo_score.mp3',
  'Find every pair at your own pace. Solo games play Classic with no timer or special cards.': '/audio/santa/solo_end.mp3',
  'Santa picks the first player. Everybody gets a turn before the next shuffle.': '/audio/santa/multi_turn.mp3',
  'Match to go again. Earn 1, 2, then 3 points. After three matches or a miss, pass the controller.': '/audio/santa/multi_streak.mp3',
  'You have 10 seconds for each attempt. Time runs out? Pass the controller.': '/audio/santa/timer_10.mp3',
  'You have 15 seconds for each attempt. Time runs out? Pass the controller.': '/audio/santa/timer_15.mp3',
  'You have 20 seconds for each attempt. Time runs out? Pass the controller.': '/audio/santa/timer_20.mp3',
  'You have 30 seconds for each attempt. Time runs out? Pass the controller.': '/audio/santa/timer_30.mp3',
  'You have 45 seconds for each attempt. Time runs out? Pass the controller.': '/audio/santa/timer_45.mp3',
  'A Santa pair scores and resets your streak. You can keep playing!': '/audio/santa/special_santa.mp3',
  'The Grinch steals up to two more points from your highest-scoring opponent.': '/audio/santa/special_grinch.mp3',
  'In Party Mode, match the Mystery Present pair to trigger a surprise twist: Double Trouble, Naughty List, Christmas Miracle, Secret Santa, or Snowstorm!': '/audio/santa/party.mp3',
  'In a 3-round tournament, scores add up across every round for the Friendsmas podium and holiday awards.': '/audio/santa/series_3.mp3',
  'In a 5-round tournament, scores add up across every round for the Friendsmas podium and holiday awards.': '/audio/santa/series_5.mp3',
  'The most points wins. Players with the same top score share the win. Ho ho ho, Merry Friendsmas!': '/audio/santa/win.mp3',
}

function santaClipUrl(line: string): string | undefined {
  return SANTA_CLIP_MAP[line.trim()]
}

function stripExt(filename: string): string {
  return filename.replace(/\.[^.]+$/, '')
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

function getAudioContextCtor(): (typeof AudioContext) | null {
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

export function createAudio(onTrack: (name: string) => void): GameAudio {
  let mode: MusicMode = 'carols'
  let volume = 35
  let sfxEnabled = true
  let preferredVoice = ''
  let songs: MediaFile[] = []
  let santaFile: MediaFile | null = null

  let unlocked = false
  let ducked = false
  let lastTrack = ''

  let ac: AudioContext | null = null
  let musicGain: GainNode | null = null
  let sfxGain: GainNode | null = null

  // Carols sequencer state
  let carolTimer: ReturnType<typeof setInterval> | null = null
  let carolOn = false
  let cq = { song: Math.floor(Math.random() * CAROLS.length), i: 0, next: 0, beat: 0 }

  // Playlist player state
  const songPlayer = new Audio()
  songPlayer.preload = 'auto'
  let songIdx = 0
  let currentSongUrl = ''
  let consecutiveSongErrors = 0

  // Santa narration state
  const santaPlayer = new Audio()
  santaPlayer.preload = 'auto'
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
  let narrationToken = 0
  let activeHighlight: ((index: number) => void) | null = null

  function vol(): number {
    return clamp01(volume / 100)
  }

  function carolGainTarget(): number {
    return (ducked ? 0.03 : 0.18) * vol()
  }

  function songVolumeTarget(): number {
    return clamp01(vol() * (ducked ? 0.2 : 1))
  }

  function emitTrack(name: string): void {
    if (name !== lastTrack) {
      lastTrack = name
      onTrack(name)
    }
  }

  function currentTrackName(): string {
    if (mode === 'carols' && carolOn) {
      return CAROLS[cq.song]?.name ?? ''
    }
    if (mode === 'mine' && songs.length > 0) {
      const song = songs[songIdx % songs.length]
      return song ? stripExt(song.filename) : ''
    }
    return ''
  }

  function ensureAC(): AudioContext | null {
    if (!ac) {
      const Ctor = getAudioContextCtor()
      if (!Ctor) return null
      try {
        ac = new Ctor()
        musicGain = ac.createGain()
        musicGain.gain.value = carolOn ? carolGainTarget() : 0
        musicGain.connect(ac.destination)

        sfxGain = ac.createGain()
        sfxGain.gain.value = 0.28
        sfxGain.connect(ac.destination)
      } catch {
        ac = null
        musicGain = null
        sfxGain = null
        return null
      }
    }
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {})
    }
    return ac
  }

  function applyMusicVolume(smooth: boolean): void {
    if (musicGain && ac && carolOn) {
      const target = carolGainTarget()
      try {
        if (smooth) {
          musicGain.gain.setTargetAtTime(target, ac.currentTime, 0.08)
        } else {
          musicGain.gain.setValueAtTime(target, ac.currentTime)
        }
      } catch {
        musicGain.gain.value = target
      }
    }
    songPlayer.volume = songVolumeTarget()
  }

  function setDuck(on: boolean): void {
    if (ducked === on) return
    ducked = on
    applyMusicVolume(true)
  }

  // ---- Carols Web Audio synth ----
  function bell(f: number, t: number, d: number): void {
    if (!ac || !musicGain) return
    const partials: readonly [number, number][] = [
      [1, 1],
      [2, 0.25],
      [3, 0.08],
    ]
    const decay = Math.max(0.35, d * 1.6)
    const stopAt = Math.max(0.4, d * 1.7)
    for (const [mul, amp] of partials) {
      const o = ac.createOscillator()
      const g = ac.createGain()
      o.type = 'sine'
      o.frequency.value = f * mul
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(amp, t + 0.015)
      g.gain.exponentialRampToValueAtTime(0.001, t + decay)
      o.connect(g)
      g.connect(musicGain)
      o.start(t)
      o.stop(t + stopAt)
    }
  }

  function bassNote(f: number, t: number, d: number): void {
    if (!ac || !musicGain) return
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = 'triangle'
    o.frequency.value = f / 4
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.35, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.05, d * 0.95))
    o.connect(g)
    g.connect(musicGain)
    o.start(t)
    o.stop(t + d)
  }

  function schedCarols(): void {
    if (!carolOn || !ac) return
    while (cq.next < ac.currentTime + 0.4) {
      const c = CAROLS[cq.song]
      const notes = c.n.split(' ')
      const spb = 60 / c.bpm
      if (cq.i >= notes.length) {
        cq.song = (cq.song + 1) % CAROLS.length
        cq.i = 0
        cq.beat = 0
        cq.next += spb * 3
        emitTrack(currentTrackName())
        continue
      }
      const [n, bStr] = notes[cq.i].split(':')
      const b = Number(bStr)
      const d = b * spb
      const f = hz(n)
      bell(f, cq.next, d)
      if (Math.abs(cq.beat % 2) < 1e-6) {
        bassNote(hz(n.replace(/\d/, '4')), cq.next, Math.min(d * 2, spb * 2))
      }
      cq.beat += b
      cq.next += d
      cq.i++
    }
  }

  function startCarols(): void {
    if (carolOn) return
    const ctx = ensureAC()
    if (!ctx) return
    carolOn = true
    cq = {
      song: cq.song % CAROLS.length,
      i: 0,
      next: ctx.currentTime + 0.15,
      beat: 0,
    }
    applyMusicVolume(false)
    emitTrack(currentTrackName())
    if (carolTimer !== null) clearInterval(carolTimer)
    carolTimer = setInterval(schedCarols, 80)
  }

  function stopCarols(): void {
    carolOn = false
    if (carolTimer !== null) {
      clearInterval(carolTimer)
      carolTimer = null
    }
    if (musicGain && ac) {
      try {
        musicGain.gain.setTargetAtTime(0, ac.currentTime, 0.05)
      } catch {
        musicGain.gain.value = 0
      }
    }
  }

  // ---- Playlist player ----
  function playSongAt(index: number): void {
    if (songs.length === 0) {
      stopSongs()
      emitTrack('')
      return
    }
    songIdx = ((index % songs.length) + songs.length) % songs.length
    const track = songs[songIdx]
    currentSongUrl = track.url
    songPlayer.src = track.url
    songPlayer.volume = songVolumeTarget()
    emitTrack(stripExt(track.filename))
    if (unlocked) {
      songPlayer.play().catch(() => {})
    }
  }

  function stopSongs(): void {
    try {
      songPlayer.pause()
      songPlayer.currentTime = 0
    } catch {
      // Ignore media element errors when uninitialized
    }
    currentSongUrl = ''
  }

  songPlayer.addEventListener('ended', () => {
    consecutiveSongErrors = 0
    if (mode !== 'mine' || songs.length === 0) return
    playSongAt(songIdx + 1)
  })

  songPlayer.addEventListener('error', () => {
    if (mode !== 'mine' || songs.length === 0) return
    consecutiveSongErrors++
    if (consecutiveSongErrors < songs.length) {
      playSongAt(songIdx + 1)
    } else {
      emitTrack('')
    }
  })

  function startActiveMusic(): void {
    if (mode === 'off') {
      stopCarols()
      stopSongs()
      emitTrack('')
      return
    }
    if (mode === 'carols') {
      stopSongs()
      startCarols()
      return
    }
    // mode === 'mine'
    stopCarols()
    if (songs.length === 0) {
      stopSongs()
      emitTrack('')
      return
    }
    consecutiveSongErrors = 0
    const active = songs[songIdx % songs.length]
    if (currentSongUrl === active.url && !songPlayer.paused) {
      applyMusicVolume(false)
      emitTrack(stripExt(active.filename))
      return
    }
    playSongAt(songIdx)
  }

  // ---- Procedural UI & Gameplay SFX ----
  function tone(
    type: OscillatorType,
    freq: number,
    start: number,
    dur: number,
    gainPeak: number,
    endFreq?: number,
  ): void {
    if (!ac || !sfxGain) return
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, start)
    if (endFreq !== undefined) {
      o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + dur)
    }
    g.gain.setValueAtTime(0.0001, start)
    g.gain.linearRampToValueAtTime(gainPeak, start + Math.min(0.012, dur * 0.25))
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    o.connect(g)
    g.connect(sfxGain)
    o.start(start)
    o.stop(start + dur + 0.02)
  }

  function chime(f: number, start: number, duration: number, peak = 0.32): void {
    tone('sine', f, start, duration, peak)
    // A short, slightly inharmonic overtone gives the strike a metallic edge.
    tone('sine', f * 2.76, start, duration * 0.38, peak * 0.24)
  }

  function play(sound: Sound, streak = 1): void {
    if (!sfxEnabled) return
    const ctx = ensureAC()
    if (!ctx || !sfxGain) return
    const t = ctx.currentTime

    switch (sound) {
      case 'move': {
        // Soft sleigh-chime tick
        tone('sine', 1175, t, 0.045, 0.22)
        tone('sine', 2350, t, 0.035, 0.08)
        break
      }
      case 'flip': {
        // Crisp card flip snap
        tone('triangle', 260, t, 0.075, 0.35, 540)
        tone('sine', 780, t + 0.02, 0.05, 0.14, 960)
        break
      }
      case 'match': {
        // Warm 2-note holiday chime
        tone('sine', 523.25, t, 0.22, 0.4)
        tone('sine', 1046.5, t, 0.18, 0.12)
        tone('sine', 783.99, t + 0.11, 0.34, 0.45)
        tone('sine', 1567.98, t + 0.11, 0.26, 0.14)
        break
      }
      case 'streak': {
        // Rising pitch arpeggio scaled by streak count
        const s = Math.max(1, Math.min(3, streak))
        const baseSemis = s === 1 ? [0, 4, 7] : s === 2 ? [2, 6, 9, 14] : [4, 8, 11, 16, 19]
        baseSemis.forEach((semi, idx) => {
          const f = 523.25 * Math.pow(2, semi / 12)
          const st = t + idx * 0.075
          tone('sine', f, st, 0.28, 0.38)
          tone('sine', f * 2, st, 0.2, 0.1)
        })
        break
      }
      case 'miss': {
        // Gentle low wooden thud
        tone('triangle', 220, t, 0.14, 0.4, 175)
        tone('triangle', 165, t + 0.11, 0.2, 0.35, 130)
        break
      }
      case 'santa': {
        const notes = [523, 784, 659, 1047, 1319, 1568]
        tone('triangle', 262, t, 0.52, 0.28)
        notes.forEach((f, idx) => {
          const st = t + idx * 0.055
          chime(f, st, 0.36)
          tone('sine', f * 2.01, st, 0.18, 0.1)
        })
        break
      }
      case 'grinch': {
        const notes = [196, 185, 147, 98]
        notes.forEach((f, idx) => {
          const st = t + idx * 0.09
          const last = idx === notes.length - 1
          const dur = last ? 0.37 : 0.12
          tone('triangle', f, st, dur, 0.65, last ? 65 : f * 0.95)
          tone('sawtooth', f * 2, st, dur, 0.13, last ? 130 : f * 2.1)
        })
        break
      }
      case 'unwrap':
        tone('triangle', 330, t, 0.12, 0.22, 1320)
        ;[659, 784, 1047, 1568].forEach((f, i) => chime(f, t + i * 0.04, 0.18))
        break
      case 'gift':
        ;[392, 587, 880, 1175, 1760].forEach((f, i) => chime(f, t + i * 0.07, 0.4))
        break
      case 'gift_good':
        tone('triangle', 262, t, 0.65, 0.32)
        chime(784, t, 0.22)
        ;[523, 659, 1047].forEach(f => chime(f, t + 0.13, 0.58))
        break
      case 'gift_mischief':
        tone('triangle', 698, t, 0.09, 0.36, 740)
        tone('triangle', 622, t + 0.08, 0.1, 0.36, 523)
        tone('triangle', 466, t + 0.21, 0.3, 0.42, 233)
        break
      case 'snowstorm':
        ;[2093, 1568, 1175, 880, 1175, 1568, 2093, 1760, 1319, 988].forEach((f, i) => {
          const start = t + i * 0.052
          chime(f, start, 0.26, 0.18)
          tone('sine', f, start, 0.19, 0.08, f * (i >= 3 && i < 6 ? 1.5 : 0.75))
        })
        break
      case 'miracle':
        ;[659, 988, 1480, 1976].forEach((f, i) => {
          chime(f, t + i * 0.12, 0.94, 0.24)
          tone('sine', f * 1.003, t + i * 0.12, 0.86, 0.1)
        })
        break
      case 'round_win':
      case 'trophy': {
        const grand = sound === 'trophy'
        const melody = grand ? [392, 523, 659, 784, 659, 784, 988, 1047] : [523, 659, 784, 1047]
        melody.forEach((f, i) => {
          const start = t + i * (grand ? 0.15 : 0.11)
          const duration = i === melody.length - 1 ? (grand ? 1.1 : 0.48) : 0.24
          chime(f, start, duration)
          tone('triangle', f / 2, start, duration, 0.32)
          if (grand) tone('triangle', f / 4, start, duration, 0.25)
        })
        if (grand) {
          chime(659, t + 1.05, 1)
          chime(784, t + 1.05, 1)
          chime(2093, t + 1.2, 0.85, 0.18)
        }
        break
      }
      case 'tick': {
        // A bright, paired sleigh bell that cuts through the carols.
        chime(1319, t, .19, .52)
        chime(1976, t + .045, .14, .26)
        break
      }
      case 'handoff': {
        // Three quick bell strikes resolving into a warm Christmas chord.
        ;[784, 988, 1175].forEach((f, i) => chime(f, t + i * .105, .32, .36))
        ;[523, 784, 1047].forEach(f => chime(f, t + .36, .68, .23))
        break
      }
      case 'win': {
        // Triumphant holiday victory fanfare
        const melody: readonly [number, number, number][] = [
          [523.25, 0, 0.16],
          [659.25, 0.12, 0.16],
          [783.99, 0.24, 0.18],
          [1046.5, 0.38, 0.45],
          [783.99, 0.56, 0.16],
          [1046.5, 0.7, 0.65],
        ]
        for (const [f, offset, dur] of melody) {
          tone('sine', f, t + offset, dur, 0.42)
          tone('triangle', f * 0.5, t + offset, dur, 0.2)
          tone('sine', f * 2, t + offset, dur * 0.75, 0.12)
        }
        break
      }
    }
  }

  // ---- Voices & Santa Narration ----
  function getRankedVoices(): SpeechSynthesisVoice[] {
    if (!synth) return []
    try {
      return synth
        .getVoices()
        .filter((v) => /^en/i.test(v.lang))
        .sort((x, y) => rankVoice(y) - rankVoice(x))
    } catch {
      return []
    }
  }

  function voices(): string[] {
    return getRankedVoices().map((v) => v.name)
  }

  function stopNarration(): void {
    narrationToken++
    santaPlayer.ontimeupdate = null
    santaPlayer.onended = null
    santaPlayer.onerror = null
    try {
      santaPlayer.pause()
      santaPlayer.currentTime = 0
    } catch {
      // Ignore media element errors
    }
    try {
      synth?.cancel()
    } catch {
      // Ignore speechSynthesis errors
    }
    if (activeHighlight) {
      const hl = activeHighlight
      activeHighlight = null
      hl(-1)
    }
    setDuck(false)
  }

  function narrate(lines: string[], highlight: (index: number) => void, done: () => void): void {
    stopNarration()
    const token = ++narrationToken
    activeHighlight = highlight
    setDuck(true)

    const finish = (): void => {
      if (token !== narrationToken) return
      narrationToken++
      santaPlayer.ontimeupdate = null
      activeHighlight = null
      setDuck(false)
      highlight(-1)
      done()
    }

    if (santaFile?.url) {
      santaPlayer.src = santaFile.url
      // User recordings have no timestamps. Estimate line boundaries by word count.
      const weights = lines.map(line => line.trim().split(/\s+/).length)
      const words = weights.reduce((sum, weight) => sum + weight, 0)
      let line = 0
      highlight(line)
      santaPlayer.ontimeupdate = () => {
        if (!Number.isFinite(santaPlayer.duration) || santaPlayer.duration <= 0) return
        let offset = words * santaPlayer.currentTime / santaPlayer.duration
        let next = 0
        while (next < lines.length - 1 && offset >= weights[next]) offset -= weights[next++]
        if (next !== line) highlight(line = next)
      }
      santaPlayer.onended = finish
      santaPlayer.onerror = finish
      santaPlayer.play().catch(finish)
      return
    }

    const bundledClips = lines.map(santaClipUrl)
    if (lines.length > 0 && bundledClips.every((url): url is string => Boolean(url))) {
      const playClip = (index: number): void => {
        if (token !== narrationToken) return
        if (index >= bundledClips.length) {
          finish()
          return
        }
        highlight(index)
        santaPlayer.ontimeupdate = null
        santaPlayer.src = bundledClips[index]
        santaPlayer.onended = () => playClip(index + 1)
        santaPlayer.onerror = finish
        santaPlayer.play().catch(finish)
      }
      playClip(0)
      return
    }

    if (!synth || lines.length === 0) {
      finish()
      return
    }

    const ranked = getRankedVoices()
    const chosen = ranked.find((v) => v.name === preferredVoice) ?? ranked[0] ?? null

    try {
      synth.cancel()
      lines.forEach((text, i) => {
        const u = new SpeechSynthesisUtterance(text)
        if (chosen) {
          u.voice = chosen
          u.lang = chosen.lang
        }
        u.pitch = 0.8
        u.rate = 0.92
        u.volume = 1
        u.onstart = () => {
          if (token === narrationToken) highlight(i)
        }
        u.onerror = finish
        if (i === lines.length - 1) {
          u.onend = finish
        }
        synth.speak(u)
      })
    } catch {
      finish()
    }
  }

  // ---- Public API ----
  function configure(config: AppConfig, library: Library): void {
    const prevMode = mode
    const prevVolume = volume
    const prevUrls = songs.map((s) => s.url).join('\n')

    mode = config.musicMode
    volume = config.volume
    sfxEnabled = config.sfx
    preferredVoice = config.voice
    santaFile = library.santa
    songs = library.music.slice()

    const nextUrls = songs.map((s) => s.url).join('\n')
    const playlistChanged = prevUrls !== nextUrls
    const modeChanged = prevMode !== mode
    const volumeChanged = prevVolume !== volume

    if (volumeChanged) {
      applyMusicVolume(false)
    }

    if (modeChanged) {
      if (unlocked) {
        startActiveMusic()
      } else if (mode === 'off') {
        stopCarols()
        stopSongs()
        emitTrack('')
      } else if (mode === 'mine') {
        stopCarols()
        emitTrack(songs.length > 0 ? stripExt(songs[songIdx % songs.length].filename) : '')
      } else {
        stopSongs()
        emitTrack(CAROLS[cq.song % CAROLS.length].name)
      }
      return
    }

    if (mode === 'mine' && playlistChanged) {
      if (songs.length === 0) {
        songIdx = 0
        stopSongs()
        emitTrack('')
      } else {
        const keptIdx = currentSongUrl ? songs.findIndex((s) => s.url === currentSongUrl) : -1
        if (keptIdx >= 0) {
          songIdx = keptIdx
          emitTrack(stripExt(songs[songIdx].filename))
        } else {
          songIdx = 0
          consecutiveSongErrors = 0
          if (unlocked) {
            playSongAt(0)
          } else {
            emitTrack(stripExt(songs[0].filename))
          }
        }
      }
    }
  }

  function unlock(): void {
    const firstUnlock = !unlocked
    unlocked = true
    ensureAC()

    if (mode === 'carols') {
      if (!carolOn) {
        startCarols()
      }
    } else if (mode === 'mine') {
      if (songs.length > 0) {
        if (!currentSongUrl) {
          playSongAt(songIdx)
        } else if (firstUnlock || songPlayer.paused) {
          songPlayer.volume = songVolumeTarget()
          songPlayer.play().catch(() => {})
        }
      }
    }
  }

  function next(): void {
    if (mode === 'mine') {
      if (songs.length === 0) return
      consecutiveSongErrors = 0
      playSongAt(songIdx + 1)
    } else if (mode === 'carols') {
      cq.song = (cq.song + 1) % CAROLS.length
      cq.i = 0
      cq.beat = 0
      if (ac) {
        cq.next = ac.currentTime + 0.2
      }
      emitTrack(CAROLS[cq.song].name)
    }
  }

  return {
    configure,
    unlock,
    play,
    next,
    voices,
    narrate,
    stopNarration,
  }
}
