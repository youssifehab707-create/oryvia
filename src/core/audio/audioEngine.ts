import { getBlobAsset } from '../storage/localDb';
import type { MusicTrack } from '../types';

export interface EqBands {
  sub60: number;
  low230: number;
  mid910: number;
  high3600: number;
  air14000: number;
}

class OryviaAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private filters: BiquadFilterNode[] = [];
  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private activeObjectUrl: string | null = null;
  private ambientStartedAt = 0;
  private ambientOffset = 0;
  private ambientDuration = 180;
  private isSynthesizedMode = false;
  private playing = false;
  private volume = 0.75;
  private eq: EqBands = { sub60: 0, low230: 0, mid910: 0, high3600: 0, air14000: 0 };
  private onEndedCallback: (() => void) | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.82;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;

      const freqs = [60, 230, 910, 3600, 14000];
      this.filters = freqs.map((f, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.type = idx === 0 ? 'lowshelf' : idx === freqs.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = f;
        filter.Q.value = 1.0;
        filter.gain.value = 0;
        return filter;
      });

      for (let i = 0; i < this.filters.length - 1; i++) {
        this.filters[i].connect(this.filters[i + 1]);
      }
      this.filters[this.filters.length - 1].connect(this.analyser);
      this.analyser.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureAudioElement(): HTMLAudioElement {
    const ctx = this.ensureContext();
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.crossOrigin = 'anonymous';
      this.audioEl.addEventListener('ended', () => {
        this.playing = false;
        this.onEndedCallback?.();
      });
      this.mediaSource = ctx.createMediaElementSource(this.audioEl);
      this.mediaSource.connect(this.filters[0]);
    }
    return this.audioEl;
  }

  private stopAmbient(): void {
    if (this.ambientSource) {
      try {
        this.ambientSource.onended = null;
        this.ambientSource.stop();
        this.ambientSource.disconnect();
      } catch {
        // already stopped
      }
      this.ambientSource = null;
    }
  }

  private buildAmbientBuffer(trackId: string, durationSec: number): AudioBuffer {
    const ctx = this.ensureContext();
    const sampleRate = ctx.sampleRate;
    const loopLenSec = 12;
    const frameCount = sampleRate * loopLenSec;
    const buffer = ctx.createBuffer(2, frameCount, sampleRate);
    const rootHz = trackId.includes('desert') ? 196 : trackId.includes('indigo') ? 164.81 : 216;
    const fifthHz = rootHz * 1.5;
    const octaveHz = rootHz * 2;
    const thirdHz = rootHz * 1.2;

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      const detune = ch === 0 ? 1 : 1.003;
      for (let i = 0; i < frameCount; i++) {
        const t = i / sampleRate;
        const slowMod = 0.55 + 0.45 * Math.sin((2 * Math.PI * t) / loopLenSec);
        const shimmer = 0.5 + 0.5 * Math.sin((2 * Math.PI * 2 * t) / loopLenSec + ch);
        const val =
          0.18 * Math.sin(2 * Math.PI * rootHz * detune * t) +
          0.11 * slowMod * Math.sin(2 * Math.PI * fifthHz * detune * t) +
          0.07 * shimmer * Math.sin(2 * Math.PI * thirdHz * t) +
          0.04 * Math.sin(2 * Math.PI * octaveHz * t);
        data[i] = val * 0.45;
      }
    }
    this.ambientDuration = durationSec;
    return buffer;
  }

  async loadAndPlay(track: MusicTrack, onEnded: () => void): Promise<void> {
    this.onEndedCallback = onEnded;
    this.stopAmbient();
    if (this.audioEl) {
      this.audioEl.pause();
    }
    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl);
      this.activeObjectUrl = null;
    }

    const ctx = this.ensureContext();

    if (track.sourceType === 'local-file' && track.indexedDbKey) {
      const blob = await getBlobAsset(track.indexedDbKey);
      if (!blob) {
        throw new Error(`Audio file missing in local storage for "${track.title}".`);
      }
      this.isSynthesizedMode = false;
      const el = this.ensureAudioElement();
      this.activeObjectUrl = URL.createObjectURL(blob);
      el.src = this.activeObjectUrl;
      await el.play();
      this.playing = true;
      return;
    }

    // Real Web Audio synthesized buffer routed through the exact same EQ + AnalyserNode
    this.isSynthesizedMode = true;
    const buffer = this.buildAmbientBuffer(track.id, track.durationSec || 180);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.connect(this.filters[0]);
    src.start(0);
    this.ambientSource = src;
    this.ambientOffset = 0;
    this.ambientStartedAt = ctx.currentTime;
    this.playing = true;
  }

  async pause(): Promise<void> {
    if (this.isSynthesizedMode) {
      if (this.ctx && this.playing) {
        this.ambientOffset = (this.ambientOffset + (this.ctx.currentTime - this.ambientStartedAt)) % this.ambientDuration;
      }
      this.stopAmbient();
      this.playing = false;
      return;
    }
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this.playing = false;
  }

  async resume(activeTrack: MusicTrack | null, onEnded: () => void): Promise<void> {
    this.onEndedCallback = onEnded;
    if (!activeTrack) return;
    const ctx = this.ensureContext();
    if (this.isSynthesizedMode) {
      const buffer = this.buildAmbientBuffer(activeTrack.id, activeTrack.durationSec || 180);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(this.filters[0]);
      src.start(0);
      this.ambientSource = src;
      this.ambientStartedAt = ctx.currentTime;
      this.playing = true;
      return;
    }
    if (this.audioEl && this.audioEl.src) {
      await this.audioEl.play();
      this.playing = true;
    } else {
      await this.loadAndPlay(activeTrack, onEnded);
    }
  }

  seek(seconds: number): void {
    if (this.isSynthesizedMode) {
      this.ambientOffset = Math.max(0, Math.min(this.ambientDuration, seconds));
      if (this.ctx) this.ambientStartedAt = this.ctx.currentTime;
      return;
    }
    if (this.audioEl && Number.isFinite(this.audioEl.duration)) {
      this.audioEl.currentTime = Math.max(0, Math.min(this.audioEl.duration, seconds));
    }
  }

  setVolume(val: number): void {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain) {
      this.masterGain.gain.value = this.volume;
    }
  }

  setEq(bands: EqBands): void {
    this.eq = bands;
    const vals = [bands.sub60, bands.low230, bands.mid910, bands.high3600, bands.air14000];
    this.filters.forEach((f, idx) => {
      f.gain.value = vals[idx] ?? 0;
    });
  }

  getEq(): EqBands {
    return this.eq;
  }

  getProgress(): { currentTime: number; duration: number } {
    if (this.isSynthesizedMode) {
      const elapsed = this.playing && this.ctx
        ? this.ambientOffset + (this.ctx.currentTime - this.ambientStartedAt)
        : this.ambientOffset;
      return {
        currentTime: elapsed % this.ambientDuration,
        duration: this.ambientDuration,
      };
    }
    if (this.audioEl) {
      return {
        currentTime: this.audioEl.currentTime || 0,
        duration: Number.isFinite(this.audioEl.duration) ? this.audioEl.duration : 0,
      };
    }
    return { currentTime: 0, duration: 0 };
  }

  getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.playing) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  getTimeDomainData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.playing) return false;
    this.analyser.getByteTimeDomainData(target);
    return true;
  }

  isPlaying(): boolean {
    return this.playing;
  }
}

export const audioEngine = new OryviaAudioEngine();
