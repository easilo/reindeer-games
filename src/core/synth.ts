// One second of repeatable noise per device. Sound variation must never consume
// the random numbers used to shuffle cards or choose the next player.
const buffers = new WeakMap<BaseAudioContext, AudioBuffer>()

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const existing = buffers.get(ctx)
  if (existing) return existing
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  let seed = 17
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    samples[i] = seed / 0x80000000 - 1
  }
  buffers.set(ctx, buffer)
  return buffer
}

export function instrument(ctx: BaseAudioContext, output: AudioNode, pan = 0) {
  let channel = output
  if (pan !== 0) {
    const panner = ctx.createStereoPanner()
    panner.pan.value = Math.max(-1, Math.min(1, pan))
    panner.connect(output)
    channel = panner
  }

  function envelope(start: number, length: number, peak: number, attack: number): GainNode {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(peak, start + Math.min(attack, length * .5))
    gain.gain.exponentialRampToValueAtTime(peak * .004, start + length)
    gain.gain.linearRampToValueAtTime(0, start + length + .015)
    gain.connect(channel)
    return gain
  }

  function tone(type: OscillatorType, freq: number, start: number, length: number,
    peak: number, endFreq?: number, attack = .008) {
    const voice = ctx.createOscillator()
    voice.type = type
    voice.frequency.setValueAtTime(freq, start)
    if (endFreq !== undefined) voice.frequency.exponentialRampToValueAtTime(endFreq, start + length)
    voice.connect(envelope(start, length, peak, attack))
    voice.start(start)
    voice.stop(start + length + .02)
  }

  function chime(freq: number, start: number, length: number, peak = .32) {
    // The initial metallic strike fades first, leaving a softer ringing note.
    tone('sine', freq, start, length, peak)
    tone('sine', freq * 2.008, start, length * .58, peak * .19)
    tone('sine', freq * 3.57, start, length * .28, peak * .095)
  }

  function brush(from: number, to: number, start: number, length: number, peak: number, attack = .012) {
    const source = ctx.createBufferSource()
    source.buffer = noiseBuffer(ctx)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(from, start)
    filter.frequency.exponentialRampToValueAtTime(to, start + length)
    filter.Q.value = .78
    source.connect(filter)
    filter.connect(envelope(start, length, peak, attack))
    source.start(start)
    source.stop(start + length + .02)
  }

  return { tone, chime, brush }
}
