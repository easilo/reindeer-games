import { instrument } from './synth'

// Each voicing gives the bass, an alternate bass and two notes for the offbeat.
const chords = {
  C: ['C3', 'G2', 'E3', 'G3'],
  F: ['F2', 'C3', 'A3', 'C4'],
  G: ['G2', 'D3', 'B3', 'D4'],
  G7: ['G2', 'D3', 'B3', 'F3'],
  D: ['D3', 'A2', 'F#3', 'A3'],
  D7: ['D3', 'A2', 'F#3', 'C4'],
  A: ['A2', 'E3', 'C#4', 'E3'],
  Bm: ['B2', 'F#3', 'D4', 'F#3'],
  Em: ['E3', 'B2', 'G3', 'B3'],
}

const pitches = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
function hz(note: string): number {
  const semitones = pitches.indexOf(note.slice(0, -1)) + 12 * Number(note.at(-1)) - 57
  return 440 * 2 ** (semitones / 12)
}

interface Note {
  voice: 'bell' | 'bass' | 'strings'
  offset: number
  duration: number
  frequency: number
  level: number
}

interface Score {
  name: string
  bpm: number
  meter: 3 | 4
  pickup?: number
  harmony: (keyof typeof chords)[]
  melody: string
}

// Compile the three scores once. The scheduler only has to look up the next
// onset, including accompaniment under held notes and the waltz's pickup.
function arrange({ name, bpm, meter, pickup = 0, harmony, melody }: Score) {
  const beat = 60 / bpm
  const notes: Note[] = []
  let cursor = 0
  for (const token of melody.split(' ')) {
    const [pitch, length] = token.split(':')
    const beats = Number(length)
    const downbeat = (cursor - pickup) % meter === 0
    notes.push({ voice: 'bell', offset: cursor * beat, frequency: hz(pitch),
      duration: .46 + beats * beat, level: downbeat ? .74 : beats < 1 ? .49 : .62 })
    cursor += beats
  }

  harmony.forEach((chord, bar) => {
    const [root, fifth, low, high] = chords[chord].map(hz)
    const start = (pickup + bar * meter) * beat
    const final = bar === harmony.length - 1
    for (let i = 0; i < (final ? 1 : meter); i++) {
      const offset = start + i * beat
      if (i % 2 === 0 && (meter === 4 || i === 0)) {
        notes.push({ voice: 'bass', offset, duration: beat * (final ? 4 : 2.2),
          frequency: i === 0 ? root : fifth, level: i === 0 ? .37 : .28 })
        if (!final) continue
      }
      const duration = beat * (final ? 4 : 1.65)
      notes.push({ voice: 'strings', offset, duration, frequency: low, level: .16 })
      notes.push({ voice: 'strings', offset: offset + .018, duration, frequency: high, level: .13 })
    }
  })
  return { name, notes: notes.sort((a, b) => a.offset - b.offset), duration: cursor * beat }
}

export const CAROLS = [
  arrange({
    name: 'Jingle Bells', bpm: 166, meter: 4,
    harmony: ['C', 'C', 'C', 'C', 'F', 'C', 'G7', 'G7', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'],
    melody: 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 G4:1 G4:1 F4:1 D4:1 C4:4',
  }),
  arrange({
    name: 'We Wish You a Merry Christmas', bpm: 140, meter: 3, pickup: 1,
    harmony: ['G', 'C', 'A', 'D', 'Bm', 'Em', 'D7', 'G'],
    melody: 'D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1 B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:3',
  }),
  arrange({
    name: 'Deck the Halls', bpm: 156, meter: 4,
    harmony: ['C', 'C', 'G7', 'C', 'C', 'C', 'G7', 'C', 'G7', 'C', 'D7', 'G', 'C', 'C', 'F', 'C'],
    melody: 'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 D4:1.5 E4:.5 F4:1 D4:1 E4:1.5 F4:.5 G4:1 D4:1 E4:.5 F#4:.5 G4:1 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 E4:1 D4:1 C4:2',
  }),
]

export function carolVoices(ctx: BaseAudioContext, output: AudioNode) {
  const bell = instrument(ctx, output, .11)
  const strings = instrument(ctx, output, -.28)
  const bass = instrument(ctx, output)
  return ({ voice, frequency: f, duration, level }: Note, time: number) => {
    if (voice === 'bell') {
      bell.chime(f, time, duration, level)
      // A quieter reflection on the opposite side gives the music box a little space.
      strings.tone('sine', f, time + .086, duration, level * .11)
    } else if (voice === 'bass') {
      bass.tone('triangle', f, time, duration, level, undefined, .017)
      bass.tone('sine', f * 2, time, duration * .6, level * .32)
    } else {
      strings.tone('triangle', f, time, duration, level, undefined, .05)
    }
  }
}
