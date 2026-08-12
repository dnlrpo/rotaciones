import { Injectable, signal } from '@angular/core';

export type AlertStyle = 'chime' | 'klaxon' | 'siren';

const STYLE_KEY = 'rotaciones.alertStyle';
const VOLUME_KEY = 'rotaciones.alertVolume';

@Injectable({ providedIn: 'root' })
export class AlertSoundService {
  private readonly unlockedSignal = signal(false);
  private readonly loopPlayingSignal = signal(false);
  private readonly styleSignal = signal<AlertStyle>(this.loadStyle());
  private readonly volumeSignal = signal<number>(this.loadVolume());
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private loopTimer: ReturnType<typeof setInterval> | null = null;

  readonly unlocked = this.unlockedSignal.asReadonly();
  readonly loopPlaying = this.loopPlayingSignal.asReadonly();
  readonly alertStyle = this.styleSignal.asReadonly();
  readonly volume = this.volumeSignal.asReadonly();

  async unlock(): Promise<void> {
    try {
      if (!this.ctx) {
        const Ctor: any =
          (window as any).AudioContext ?? (window as any).webkitAudioContext;
        if (!Ctor) return;
        const ctx = new Ctor();
        const master = ctx.createGain();
        master.gain.value = this.volumeSignal();
        master.connect(ctx.destination);
        this.ctx = ctx;
        this.masterGain = master;
      }
      await this.ensureRunning();
      if (this.ctx?.state === 'running' && this.loopPlayingSignal()) {
        this.playAlert();
      }
    } catch {
      this.ctx?.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.unlockedSignal.set(false);
    }
  }

  setStyle(style: AlertStyle): void {
    if (style !== 'chime' && style !== 'klaxon' && style !== 'siren') return;
    this.styleSignal.set(style);
    this.persist(STYLE_KEY, style);
  }

  setVolume(volume: number): void {
    const v = Math.min(1, Math.max(0, volume));
    this.volumeSignal.set(v);
    if (this.masterGain) {
      this.masterGain.gain.value = v;
    }
    this.persist(VOLUME_KEY, String(v));
  }

  testAlert(): void {
    if (!this.unlockedSignal()) {
      void this.unlock();
      return;
    }
    this.playAlert();
  }

  playAlert(): void {
    const ctx = this.ctx;
    const dest = this.masterGain;
    if (!ctx || !dest) return;
    if (ctx.state !== 'running') {
      void this.ensureRunning();
      return;
    }
    switch (this.styleSignal()) {
      case 'klaxon':
        this.klaxon(ctx, dest);
        break;
      case 'siren':
        this.siren(ctx, dest);
        break;
      default:
        this.chime(ctx, dest);
    }
  }

  startLoop(): void {
    if (this.loopPlayingSignal()) return;
    this.loopPlayingSignal.set(true);
    this.playAlert();
    this.loopTimer = setInterval(() => this.playAlert(), 5000);
  }

  stopLoop(): void {
    if (this.loopTimer !== null) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.loopPlayingSignal.set(false);
  }

  private chime(ctx: AudioContext, dest: AudioNode): void {
    const t0 = ctx.currentTime;
    this.beep(ctx, dest, t0, 880, 0.35, 'triangle');
    this.beep(ctx, dest, t0 + 0.25, 660, 0.55, 'triangle');
  }

  private klaxon(ctx: AudioContext, dest: AudioNode): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2500;
    filter.connect(dest);
    const pattern: Array<[number, number]> = [
      [740, 0.28], [525, 0.28], [740, 0.28], [525, 0.28],
      [740, 0.28], [525, 0.28], [880, 0.55],
    ];
    let t = ctx.currentTime;
    for (const [freq, dur] of pattern) {
      this.beep(ctx, filter, t, freq, dur, 'square');
      t += dur + 0.05;
    }
  }

  private siren(ctx: AudioContext, dest: AudioNode): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2500;
    filter.connect(dest);
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(500, t0);
    osc.frequency.linearRampToValueAtTime(1000, t0 + 0.8);
    osc.frequency.linearRampToValueAtTime(500, t0 + 1.6);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.5, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.6);
    osc.connect(gain);
    gain.connect(filter);
    osc.start(t0);
    osc.stop(t0 + 1.7);
  }

  private beep(
    ctx: AudioContext,
    dest: AudioNode,
    start: number,
    freq: number,
    dur: number,
    type: OscillatorType,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.5, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private async ensureRunning(): Promise<void> {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        /* resume rejected — audio stays locked */
      }
    }
    this.unlockedSignal.set(this.ctx.state === 'running');
  }

  private loadStyle(): AlertStyle {
    try {
      const v = localStorage.getItem(STYLE_KEY);
      if (v === 'chime' || v === 'klaxon' || v === 'siren') return v;
    } catch {
      /* storage unavailable */
    }
    return 'chime';
  }

  private loadVolume(): number {
    try {
      const v = Number(localStorage.getItem(VOLUME_KEY));
      if (Number.isFinite(v) && v >= 0 && v <= 1) return v;
    } catch {
      /* storage unavailable */
    }
    return 1;
  }

  private persist(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* storage unavailable */
    }
  }
}
