import { afterEach, expect, it, vi } from 'vitest'
import { createAudio } from './audio'
import { CAROLS } from './carols'
import type { AppConfig, Sound } from './types'

const config: AppConfig = { roster: [], pairs: 12, timer: 20, reveal: 2, special: true,
  musicMode: 'mine', volume: 50, sfx: false, voice: '' }
const file = (filename: string) => ({ filename, url: 'asset://' + filename, path: filename })

const sounds: Sound[] = [
  'move', 'select', 'back', 'deal', 'flip', 'match', 'streak', 'miss', 'santa', 'grinch', 'tick', 'handoff', 'win',
  'gift', 'gift_good', 'gift_delivery', 'gift_mischief', 'snowstorm', 'miracle', 'unwrap', 'round_win', 'trophy',
]

class Param {
  value = 0
  setValueAtTime(value: number) { this.value = value }
  setTargetAtTime = vi.fn((value: number) => { this.value = value })
  linearRampToValueAtTime = vi.fn()
  exponentialRampToValueAtTime = vi.fn()
}

function setup(options: Partial<AppConfig> = {}) {
  vi.useFakeTimers()
  const gains: Param[] = []
  const oscillators: { frequency: Param; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = []
  const contextAccess = vi.fn()
  const panners: Param[] = []
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = []
  const noise = vi.fn(() => ({ getChannelData: () => new Float32Array(44100) }))
  const clock = { now: 5 }
  class TestContext {
    destination = {}
    get currentTime() { return clock.now }
    sampleRate = 44100
    createBuffer = noise
    createBufferSource() {
      const source = { start: vi.fn(), stop: vi.fn(), connect: vi.fn() }
      sources.push(source)
      return source
    }
    createBiquadFilter() {
      return { frequency: new Param(), Q: new Param(), connect: vi.fn() }
    }
    createStereoPanner() {
      const pan = new Param()
      panners.push(pan)
      return { pan, connect: vi.fn() }
    }
    get state() { contextAccess(); return 'running' }
    createGain() {
      const gain = new Param()
      gains.push(gain)
      return { gain, connect: vi.fn() }
    }
    createOscillator() {
      const oscillator = { frequency: new Param(), start: vi.fn(), stop: vi.fn(), connect: vi.fn() }
      oscillators.push(oscillator)
      return oscillator
    }
  }
  const players: TestPlayer[] = []
  class TestPlayer extends EventTarget {
    src = ''
    volume = 1
    duration = 10
    currentTime = 0
    onended?: () => void
    ontimeupdate?: () => void
    play = vi.fn().mockResolvedValue(undefined)
    pause = vi.fn()
    constructor() { super(); players.push(this) }
  }
  vi.stubGlobal('window', { AudioContext: TestContext })
  vi.stubGlobal('Audio', TestPlayer)
  const onTrack = vi.fn()
  const audio = createAudio(onTrack)
  const library = { music: [file('1.mp3'), file('2.mp3')], santa: file('santa.wav'), photos: [] }
  audio.configure({ ...config, ...options }, library)
  audio.unlock()
  return { audio, song: players[0], santa: players[1], gains, oscillators, contextAccess,
    panners, sources, noise, clock, onTrack, library }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('ducks the playlist while Santa reads and restores it on stop and completion', () => {
  const { audio, song, santa } = setup()
  const highlight = vi.fn()
  const done = vi.fn()
  expect(song.volume).toBe(0.5)
  audio.narrate(['one', 'two'], highlight, done)
  expect(song.volume).toBeCloseTo(0.1)
  santa.currentTime = 6
  santa.ontimeupdate?.()
  expect(highlight).toHaveBeenLastCalledWith(1)
  audio.stopNarration()
  expect(song.volume).toBe(0.5)
  expect(done).not.toHaveBeenCalled()
  audio.narrate(['one'], highlight, done)
  santa.onended?.()
  expect(done).toHaveBeenCalledOnce()
  expect(song.volume).toBe(0.5)
})

it('advances the playlist in order and loops on skip', () => {
  const { audio, song } = setup()
  expect(song.src).toBe(file('1.mp3').url)
  song.dispatchEvent(new Event('ended'))
  expect(song.src).toBe(file('2.mp3').url)
  audio.next()
  expect(song.src).toBe(file('1.mp3').url)
})

it.each(sounds)('schedules finite, bounded oscillators for %s', sound => {
  const { audio, oscillators, sources } = setup({ musicMode: 'off', sfx: true })
  audio.play(sound)
  expect(oscillators.length).toBeGreaterThan(0)
  for (const { frequency, start, stop } of oscillators) {
    expect(frequency.value).toBeGreaterThan(0)
    expect(frequency.value).toBeLessThan(20000)
    expect(start).toHaveBeenCalledOnce()
    expect(stop).toHaveBeenCalledOnce()
    const onset = start.mock.calls[0][0]
    const end = stop.mock.calls[0][0]
    expect(onset).toBeGreaterThanOrEqual(5)
    expect(end).toBeGreaterThan(onset)
    expect(end).toBeLessThan(8)
  }
  for (const { start, stop } of sources) {
    expect(start).toHaveBeenCalledOnce()
    expect(stop).toHaveBeenCalledOnce()
    expect(stop.mock.calls[0][0] - start.mock.calls[0][0]).toBeGreaterThan(0)
    expect(stop.mock.calls[0][0]).toBeLessThan(8)
  }
  if (sound === 'unwrap') {
    expect(Math.max(...oscillators.map(o => o.stop.mock.calls[0][0])) - 5).toBeCloseTo(0.32)
  }
})

it('returns before accessing the audio context for every muted cue', () => {
  const { audio, oscillators, contextAccess, gains } = setup({ musicMode: 'off', sfx: false })
  contextAccess.mockClear()
  const initialGains = gains.length
  for (const sound of sounds) audio.play(sound)
  expect(contextAccess).not.toHaveBeenCalled()
  expect(oscillators).toHaveLength(0)
  expect(gains).toHaveLength(initialGains)
})

it('keeps both music sources silent across unlock and skip while allowing effects', () => {
  const { audio, song, oscillators, gains } = setup({ musicMode: 'off', sfx: true })
  audio.unlock()
  audio.next()
  vi.advanceTimersByTime(1000)
  expect(song.play).not.toHaveBeenCalled()
  expect(oscillators).toHaveLength(0)
  expect(gains[0].value).toBe(0)
  audio.play('gift')
  expect(oscillators.length).toBeGreaterThan(0)
})

it('ducks carols during narration and restores gain on stop and completion', () => {
  const { audio, santa, gains, oscillators } = setup({ musicMode: 'carols' })
  vi.advanceTimersByTime(80)
  expect(oscillators.length).toBeGreaterThan(0)
  const music = gains[0]
  expect(music.value).toBeCloseTo(0.09)
  for (const finish of [() => audio.stopNarration(), () => santa.onended?.()]) {
    audio.narrate(['one'], vi.fn(), vi.fn())
    expect(music.setTargetAtTime).toHaveBeenLastCalledWith(0.015, 5, 0.08)
    finish()
    expect(music.setTargetAtTime).toHaveBeenLastCalledWith(0.09, 5, 0.08)
  }
})

it('plays bundled AI Santa clips sequentially with per-line highlight and ducking when no custom recording is set', () => {
  const { audio, song, santa } = setup()
  audio.configure(config, { music: [file('1.mp3')], santa: null, photos: [] })
  const highlight = vi.fn()
  const done = vi.fn()
  const lines = [
    'Ho ho ho! You have five seconds to see every card. Remember where the pairs are!',
    'Move with the stick or D-pad. Press A to flip two cards, one at a time.',
  ]
  audio.narrate(lines, highlight, done)
  expect(song.volume).toBeCloseTo(0.1)
  expect(santa.src).toBe('/audio/santa/peek.mp3')
  expect(highlight).toHaveBeenLastCalledWith(0)

  santa.onended?.()
  expect(santa.src).toBe('/audio/santa/controls.mp3')
  expect(highlight).toHaveBeenLastCalledWith(1)

  santa.onended?.()
  expect(done).toHaveBeenCalledOnce()
  expect(highlight).toHaveBeenLastCalledWith(-1)
  expect(song.volume).toBe(0.5)
})

it('keeps effects volume independent and silences an active cue when muted', () => {
  const { audio, song, gains, library, oscillators } = setup({ sfx: true })
  const effects = gains[1]
  expect(effects.value).toBeCloseTo(.28)
  audio.configure({ ...config, sfx: true, sfxVolume: 25 }, library)
  expect(effects.value).toBeCloseTo(.1)
  expect(song.volume).toBe(.5)
  audio.play('trophy')
  expect(oscillators.length).toBeGreaterThan(0)
  audio.configure({ ...config, sfx: false, sfxVolume: 25 }, library)
  expect(effects.setTargetAtTime).toHaveBeenLastCalledWith(0, 5, .01)
  expect(song.volume).toBe(.5)
  audio.configure({ ...config, sfx: true, sfxVolume: 0 }, library)
  const count = oscillators.length
  audio.play('flip')
  expect(oscillators).toHaveLength(count)
  audio.configure({ ...config, sfx: true, sfxVolume: 50 }, library)
  expect(effects.value).toBe(0)
  expect(gains.at(-1)?.value).toBe(.2)
})

it('pans the paper sound and reuses its noise buffer across the deck', () => {
  const { audio, sources, panners, noise } = setup({ musicMode: 'off', sfx: true })
  audio.play('flip', 1, -.4)
  audio.play('flip', 1, .4)
  expect(panners.map(p => p.value)).toEqual([-.4, .4])
  expect(sources).toHaveLength(4)
  expect(noise).toHaveBeenCalledOnce()
})

it('keeps narration audible across overlapping fanfares, then restores the selected level', () => {
  const { audio, song } = setup({ sfx: true })
  audio.play('handoff')
  expect(song.volume).toBe(.25)
  vi.advanceTimersByTime(600)
  audio.play('trophy')
  vi.advanceTimersByTime(300)
  expect(song.volume).toBe(.25)
  audio.narrate(['one'], vi.fn(), vi.fn())
  vi.advanceTimersByTime(2000)
  expect(song.volume).toBe(.1)
  audio.stopNarration()
  expect(song.volume).toBe(.5)
})

it.each(CAROLS)('arranges a full, ordered score for $name', ({ notes, duration }) => {
  expect(notes[0].offset).toBe(0)
  expect(new Set(notes.map(n => n.voice))).toEqual(new Set(['bell', 'strings', 'bass']))
  expect(notes.every((n, i) => n.offset >= (notes[i - 1]?.offset ?? 0) && n.offset < duration &&
    n.frequency > 70 && n.frequency < 1000 && n.duration > 0 && n.level > 0)).toBe(true)
  const final = notes.filter(n => n.voice === 'bell').at(-1)!
  expect(final.offset + final.duration - .46).toBeCloseTo(duration)
})

it('fades queued music on skip, cycles all songs and avoids catch-up bursts', () => {
  const { audio, clock, gains, oscillators, onTrack } = setup({ musicMode: 'carols' })
  const firstBus = gains[2]
  for (let i = 0; i < CAROLS.length; i++) audio.next()
  expect(firstBus.setTargetAtTime).toHaveBeenCalledWith(0, 5, .018)
  const tracks = onTrack.mock.calls.map(([name]) => name)
  expect(new Set(tracks)).toEqual(new Set(CAROLS.map(c => c.name)))
  expect(tracks.at(-1)).toBe(tracks[0])
  const before = oscillators.length
  clock.now += 120
  vi.advanceTimersByTime(80)
  const resumed = oscillators.slice(before)
  expect(resumed.length).toBeGreaterThan(0)
  expect(resumed.length).toBeLessThan(16)
  expect(resumed.every(o => o.start.mock.calls[0][0] >= clock.now)).toBe(true)
})
