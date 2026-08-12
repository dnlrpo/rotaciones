import { Injectable, computed, signal } from '@angular/core';
import { RotationService } from './rotation.service';
import { AlertSoundService } from './alert-sound.service';
import {
  CountdownView,
  DurationInput,
  INITIAL_PROJECTION_STATE,
  ProjectionState,
} from '../models/projection.model';

const TICKER_MS = 250;
const ALERT_REPEAT_MS = 5000;

@Injectable({ providedIn: 'root' })
export class ProjectionService {
  private readonly stateSignal = signal<ProjectionState>(INITIAL_PROJECTION_STATE);
  private readonly statusErrorSignal = signal<string>('');
  private readonly tickSignal = signal(0);
  private ticker: ReturnType<typeof setInterval> | null = null;

  readonly state = this.stateSignal.asReadonly();
  readonly statusError = this.statusErrorSignal.asReadonly();

  constructor(
    private rotation: RotationService,
    private alertSound: AlertSoundService,
  ) {
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    document.addEventListener('fullscreenerror', this.onFullscreenError);
  }

  readonly canLaunch = computed(() => !!this.rotation.scheduleData());

  readonly totalRounds = computed(
    () => this.rotation.scheduleData()?.schedule?.length ?? 0,
  );

  readonly currentAssignments = computed(() => {
    const schedule = this.rotation.scheduleData();
    const idx = this.stateSignal().roundIndex;
    return schedule?.schedule?.[idx]?.assignments ?? [];
  });

  readonly countdown = computed<CountdownView>(() => {
    const c = this.stateSignal().countdown;
    this.tickSignal();
    let remainingMs: number;
    switch (c.status) {
      case 'running':
        remainingMs = Math.max(0, c.endAt - performance.now());
        break;
      case 'paused':
        remainingMs = c.remainingBeforePauseMs;
        break;
      case 'ended':
        remainingMs = 0;
        break;
      default:
        remainingMs = c.durationMs;
    }
    return {
      status: c.status,
      remainingMs,
      remainingLabel: this.formatMs(remainingMs),
      durationLabel: this.formatMs(c.durationMs),
    };
  });

  async launch(
    duration: DurationInput | null = null,
    startAtRound?: number,
  ): Promise<void> {
    const totalMs = duration
      ? this.toMs(duration)
      : this.stateSignal().lastDurationMs;
    if (totalMs <= 0) {
      this.statusErrorSignal.set(
        'Ingresa una duración mayor que cero',
      );
      return;
    }
    this.statusErrorSignal.set('');
    this.stateSignal.set({
      ...INITIAL_PROJECTION_STATE,
      isActive: true,
      roundIndex: startAtRound ?? this.stateSignal().roundIndex,
      lastDurationMs: totalMs,
      countdown: {
        status: 'idle',
        durationMs: totalMs,
        endAt: 0,
        remainingBeforePauseMs: totalMs,
        alertPlaying: false,
      },
    });
    void this.requestFullscreen();
    void this.alertSound.unlock();
  }

  start(): void {
    const c = this.stateSignal().countdown;
    if (c.status !== 'idle') return;
    if (c.durationMs <= 0) {
      this.statusErrorSignal.set(
        'Ingresa una duración mayor que cero',
      );
      return;
    }
    void this.alertSound.unlock();
    this.statusErrorSignal.set('');
    this.stateSignal.update((st) => ({
      ...st,
      countdown: {
        ...st.countdown,
        status: 'running',
        endAt: performance.now() + st.countdown.durationMs,
      },
    }));
    this.startTicker();
  }

  pause(): void {
    const c = this.stateSignal().countdown;
    if (c.status !== 'running') return;
    this.stopTicker();
    this.alertSound.stopLoop();
    const remaining = Math.max(0, c.endAt - performance.now());
    this.stateSignal.update((st) => ({
      ...st,
      countdown: {
        ...st.countdown,
        status: 'paused',
        remainingBeforePauseMs: remaining,
      },
    }));
  }

  resume(): void {
    const c = this.stateSignal().countdown;
    if (c.status !== 'paused') return;
    if (c.remainingBeforePauseMs <= 0) {
      this.enterEnded();
      return;
    }
    this.stateSignal.update((st) => ({
      ...st,
      countdown: {
        ...st.countdown,
        status: 'running',
        endAt: performance.now() + st.countdown.remainingBeforePauseMs,
      },
    }));
    this.startTicker();
  }

  addTime(seconds: number): void {
    const c = this.stateSignal().countdown;
    if (c.status === 'running') {
      this.stateSignal.update((st) => ({
        ...st,
        countdown: {
          ...st.countdown,
          endAt: st.countdown.endAt + seconds * 1000,
        },
      }));
    } else if (c.status === 'paused') {
      this.stateSignal.update((st) => ({
        ...st,
        countdown: {
          ...st.countdown,
          remainingBeforePauseMs:
            st.countdown.remainingBeforePauseMs + seconds * 1000,
        },
      }));
    }
  }

  removeTime(seconds: number): void {
    const c = this.stateSignal().countdown;
    if (c.status === 'running') {
      this.stateSignal.update((st) => ({
        ...st,
        countdown: {
          ...st.countdown,
          endAt: Math.max(
            performance.now(),
            st.countdown.endAt - seconds * 1000,
          ),
        },
      }));
    } else if (c.status === 'paused') {
      this.stateSignal.update((st) => ({
        ...st,
        countdown: {
          ...st.countdown,
          remainingBeforePauseMs: Math.max(
            0,
            st.countdown.remainingBeforePauseMs - seconds * 1000,
          ),
        },
      }));
    }
  }

  extend(seconds: number): void {
    const c = this.stateSignal().countdown;
    if (c.status !== 'ended') return;
    if (seconds <= 0) return;
    this.alertSound.stopLoop();
    this.stateSignal.update((st) => ({
      ...st,
      countdown: {
        ...st.countdown,
        status: 'running',
        endAt: performance.now() + seconds * 1000,
        alertPlaying: false,
      },
    }));
    this.startTicker();
  }

  nextRound(): void {
    const s = this.stateSignal();
    if (!s.isActive || s.roundIndex >= this.totalRounds() - 1) return;
    this.stateSignal.update((st) => ({ ...st, roundIndex: st.roundIndex + 1 }));
  }

  prevRound(): void {
    const s = this.stateSignal();
    if (!s.isActive || s.roundIndex <= 0) return;
    this.stateSignal.update((st) => ({ ...st, roundIndex: st.roundIndex - 1 }));
  }

  stopRound(): void {
    this.stopTicker();
    this.alertSound.stopLoop();
    this.stateSignal.update((st) => ({
      ...st,
      countdown: {
        status: 'idle',
        durationMs: st.lastDurationMs,
        endAt: 0,
        remainingBeforePauseMs: st.lastDurationMs,
        alertPlaying: false,
      },
    }));
  }

  exit(): void {
    this.stopTicker();
    this.alertSound.stopLoop();
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    this.stateSignal.update((st) => ({
      ...INITIAL_PROJECTION_STATE,
      lastDurationMs: st.lastDurationMs,
    }));
  }

  clearStatusError(): void {
    this.statusErrorSignal.set('');
  }

  private startTicker(): void {
    this.stopTicker();
    this.ticker = setInterval(() => this.bookkeeping(), TICKER_MS);
  }

  private stopTicker(): void {
    if (this.ticker !== null) {
      clearInterval(this.ticker);
      this.ticker = null;
    }
  }

  private bookkeeping(): void {
    const c = this.stateSignal().countdown;
    if (c.status !== 'running') return;
    this.tickSignal.update((t) => t + 1);
    if (c.endAt - performance.now() <= 0) {
      this.enterEnded();
    }
  }

  private enterEnded(): void {
    this.stopTicker();
    this.stateSignal.update((st) => ({
      ...st,
      countdown: {
        ...st.countdown,
        status: 'ended',
        remainingBeforePauseMs: 0,
        alertPlaying: true,
      },
    }));
    this.alertSound.startLoop();
  }

  silenceAlarm(): void {
    const c = this.stateSignal().countdown;
    if (c.status !== 'ended') return;
    this.alertSound.stopLoop();
    this.stateSignal.update((st) => ({
      ...st,
      countdown: {
        status: 'idle',
        durationMs: st.lastDurationMs,
        endAt: 0,
        remainingBeforePauseMs: st.lastDurationMs,
        alertPlaying: false,
      },
    }));
  }

  private onVisibilityChange = (): void => {
    if (document.visibilityState === 'visible') {
      this.bookkeeping();
    }
  };

  private onFullscreenChange = (): void => {
    if (!document.fullscreenElement) {
      this.stateSignal.update((st) => ({
        ...st,
        useNativeFullscreen: false,
      }));
    }
  };

  private onFullscreenError = (): void => {
    this.stateSignal.update((st) => ({
      ...st,
      useNativeFullscreen: false,
    }));
  };

  private async requestFullscreen(): Promise<void> {
    try {
      const el = document.documentElement;
      if (typeof el.requestFullscreen !== 'function') {
        this.stateSignal.update((st) => ({
          ...st,
          useNativeFullscreen: false,
        }));
        return;
      }
      await el.requestFullscreen();
      this.stateSignal.update((st) => ({
        ...st,
        useNativeFullscreen: true,
      }));
    } catch {
      this.stateSignal.update((st) => ({
        ...st,
        useNativeFullscreen: false,
      }));
    }
  }

  private toMs(d: DurationInput): number {
    return d.minutes * 60_000 + d.seconds * 1_000;
  }

  private formatMs(ms: number): string {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }
}