import type { BattleEffect } from '../types/game'

type SfxKind = BattleEffect | 'start' | 'win' | 'lose'

let ctx: AudioContext | null = null
let unlocked = false
let muted = false

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  return ctx
}

/** 浏览器自动播放策略：需在用户手势后调用一次 */
export async function unlockBattleSfx(): Promise<void> {
  const audio = getCtx()
  if (!audio) return
  if (audio.state === 'suspended') {
    try {
      await audio.resume()
    } catch {
      return
    }
  }
  unlocked = audio.state === 'running'
}

export function setBattleSfxMuted(next: boolean): void {
  muted = next
}

export function isBattleSfxMuted(): boolean {
  return muted
}

function noiseBuffer(audio: AudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(audio.sampleRate * seconds))
  const buffer = audio.createBuffer(1, length, audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length)
  }
  return buffer
}

function playTone(
  audio: AudioContext,
  {
    type = 'sine',
    freq,
    duration,
    gain = 0.12,
    attack = 0.008,
    decay,
    delay = 0,
    freqEnd,
  }: {
    type?: OscillatorType
    freq: number
    duration: number
    gain?: number
    attack?: number
    decay?: number
    delay?: number
    freqEnd?: number
  },
): void {
  const t0 = audio.currentTime + delay
  const osc = audio.createOscillator()
  const amp = audio.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (freqEnd != null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration)
  }
  amp.gain.setValueAtTime(0.0001, t0)
  amp.gain.exponentialRampToValueAtTime(gain, t0 + attack)
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + (decay ?? duration))
  osc.connect(amp)
  amp.connect(audio.destination)
  osc.start(t0)
  osc.stop(t0 + duration + 0.02)
}

function playNoise(
  audio: AudioContext,
  {
    duration,
    gain = 0.08,
    delay = 0,
    filterFreq = 1800,
    filterType = 'bandpass' as BiquadFilterType,
  }: {
    duration: number
    gain?: number
    delay?: number
    filterFreq?: number
    filterType?: BiquadFilterType
  },
): void {
  const t0 = audio.currentTime + delay
  const src = audio.createBufferSource()
  src.buffer = noiseBuffer(audio, duration)
  const filter = audio.createBiquadFilter()
  filter.type = filterType
  filter.frequency.value = filterFreq
  filter.Q.value = 0.7
  const amp = audio.createGain()
  amp.gain.setValueAtTime(0.0001, t0)
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.01)
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration)
  src.connect(filter)
  filter.connect(amp)
  amp.connect(audio.destination)
  src.start(t0)
  src.stop(t0 + duration + 0.02)
}

function playStart(audio: AudioContext): void {
  // 低鼓 + 轻锣
  playTone(audio, { type: 'triangle', freq: 95, freqEnd: 70, duration: 0.28, gain: 0.16 })
  playTone(audio, { type: 'sine', freq: 520, freqEnd: 380, duration: 0.42, gain: 0.07, delay: 0.04 })
  playNoise(audio, { duration: 0.18, gain: 0.05, filterFreq: 420, filterType: 'lowpass' })
}

function playHit(audio: AudioContext): void {
  playNoise(audio, { duration: 0.09, gain: 0.1, filterFreq: 1400 })
  playTone(audio, { type: 'triangle', freq: 220, freqEnd: 110, duration: 0.14, gain: 0.11 })
  playTone(audio, { type: 'sine', freq: 90, freqEnd: 55, duration: 0.12, gain: 0.08, delay: 0.01 })
}

function playCrit(audio: AudioContext): void {
  playNoise(audio, { duration: 0.12, gain: 0.14, filterFreq: 2200 })
  playTone(audio, { type: 'sawtooth', freq: 340, freqEnd: 140, duration: 0.18, gain: 0.07 })
  playTone(audio, { type: 'sine', freq: 880, freqEnd: 1320, duration: 0.22, gain: 0.06, delay: 0.02 })
  playTone(audio, { type: 'triangle', freq: 160, freqEnd: 80, duration: 0.2, gain: 0.12 })
}

function playDodge(audio: AudioContext): void {
  playNoise(audio, { duration: 0.14, gain: 0.06, filterFreq: 3200, filterType: 'highpass' })
  playTone(audio, { type: 'sine', freq: 640, freqEnd: 980, duration: 0.16, gain: 0.04 })
}

function playBlock(audio: AudioContext): void {
  playNoise(audio, { duration: 0.08, gain: 0.09, filterFreq: 900 })
  playTone(audio, { type: 'square', freq: 180, freqEnd: 120, duration: 0.1, gain: 0.045 })
  playTone(audio, { type: 'triangle', freq: 140, freqEnd: 90, duration: 0.14, gain: 0.08, delay: 0.01 })
}

function playHeal(audio: AudioContext): void {
  playTone(audio, { type: 'sine', freq: 520, duration: 0.18, gain: 0.05 })
  playTone(audio, { type: 'sine', freq: 660, duration: 0.22, gain: 0.045, delay: 0.06 })
  playTone(audio, { type: 'sine', freq: 820, duration: 0.26, gain: 0.035, delay: 0.12 })
}

function playWin(audio: AudioContext): void {
  playTone(audio, { type: 'sine', freq: 440, duration: 0.22, gain: 0.06 })
  playTone(audio, { type: 'sine', freq: 554, duration: 0.26, gain: 0.055, delay: 0.1 })
  playTone(audio, { type: 'sine', freq: 659, duration: 0.35, gain: 0.05, delay: 0.2 })
  playTone(audio, { type: 'triangle', freq: 880, duration: 0.4, gain: 0.03, delay: 0.28 })
}

function playLose(audio: AudioContext): void {
  playTone(audio, { type: 'triangle', freq: 260, freqEnd: 140, duration: 0.35, gain: 0.07 })
  playTone(audio, { type: 'sine', freq: 180, freqEnd: 90, duration: 0.45, gain: 0.06, delay: 0.08 })
}

export function playBattleSfx(kind: SfxKind): void {
  if (muted) return
  const audio = getCtx()
  if (!audio) return
  if (audio.state === 'suspended') {
    void audio.resume().then(() => {
      unlocked = audio.state === 'running'
      if (unlocked) playBattleSfx(kind)
    })
    return
  }

  switch (kind) {
    case 'start':
      playStart(audio)
      break
    case 'hit':
      playHit(audio)
      break
    case 'crit':
      playCrit(audio)
      break
    case 'dodge':
      playDodge(audio)
      break
    case 'block':
      playBlock(audio)
      break
    case 'heal':
      playHeal(audio)
      break
    case 'win':
      playWin(audio)
      break
    case 'lose':
      playLose(audio)
      break
    default:
      break
  }
}
