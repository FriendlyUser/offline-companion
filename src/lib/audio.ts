import type { FocusSound } from './types';

// All audio is generated locally with WebAudio — no audio files,
// no network, nothing to download.
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseGain: GainNode | null = null;
  private lfo: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  enabled = true;
  current: FocusSound = 'none';

  private ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private tone(freq: number, startOffset: number, dur: number, type: OscillatorType, peak: number): void {
    const ctx = this.ensure();
    if (!ctx || !this.master || !this.enabled) return;
    const t0 = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  chime(kind: 'complete' | 'start' | 'reminder' | 'pet'): void {
    if (!this.enabled) return;
    if (kind === 'complete') {
      this.tone(659.25, 0, 0.5, 'sine', 0.18);
      this.tone(880, 0.12, 0.7, 'sine', 0.18);
      this.tone(1318.5, 0.24, 0.9, 'sine', 0.12);
    } else if (kind === 'start') {
      this.tone(523.25, 0, 0.35, 'sine', 0.14);
      this.tone(783.99, 0.1, 0.45, 'sine', 0.14);
    } else if (kind === 'pet') {
      this.tone(987.77, 0, 0.18, 'sine', 0.1);
      this.tone(1318.5, 0.07, 0.25, 'sine', 0.1);
    } else {
      this.tone(880, 0, 0.3, 'triangle', 0.14);
      this.tone(880, 0.35, 0.3, 'triangle', 0.14);
    }
  }

  private makeNoiseBuffer(brown: boolean): AudioBuffer {
    const ctx = this.ctx as AudioContext;
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.5;
      } else {
        data[i] = white;
      }
    }
    return buffer;
  }

  /** Start/stop generated ambient noise. Volume 0..1. */
  setNoise(kind: FocusSound, volume: number): void {
    this.stopNoise();
    this.current = kind;
    if (kind === 'none' || !this.enabled) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;

    const isBrown = kind === 'brown';
    const source = ctx.createBufferSource();
    source.buffer = this.makeNoiseBuffer(isBrown || kind === 'waves');
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = kind === 'rain' ? 1400 : kind === 'waves' ? 500 : 400;

    const gain = ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1, volume)) * 0.35;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();

    // Slow breathing LFO makes rain/waves feel alive.
    if (kind !== 'brown') {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = kind === 'waves' ? 0.08 : 0.13;
      lfoGain.gain.value = gain.gain.value * (kind === 'waves' ? 0.7 : 0.25);
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      lfo.start();
      this.lfo = lfo;
      this.lfoGain = lfoGain;
    }
    this.noiseSource = source;
    this.noiseGain = gain;
  }

  private stopNoise(): void {
    try {
      this.lfo?.stop();
    } catch {
      /* already stopped */
    }
    try {
      this.noiseSource?.stop();
    } catch {
      /* already stopped */
    }
    this.lfo = null;
    this.lfoGain = null;
    this.noiseSource = null;
    this.noiseGain = null;
  }

  /** Re-apply the noise type/volume after settings change. */
  refresh(kind: FocusSound, volume: number, enabled: boolean): void {
    this.enabled = enabled;
    if (this.current !== kind || !enabled || kind === 'none') {
      this.setNoise(kind, volume);
    } else if (this.noiseGain && this.ctx) {
      this.noiseGain.gain.setTargetAtTime(volume * 0.35, this.ctx.currentTime, 0.1);
    }
  }
}

export const sound = new SoundEngine();