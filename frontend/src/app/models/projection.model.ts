export type CountdownStatus = 'idle' | 'running' | 'paused' | 'ended';

export interface CountdownTimer {
  status: CountdownStatus;
  durationMs: number;
  endAt: number;
  remainingBeforePauseMs: number;
  alertPlaying: boolean;
}

export interface ProjectionState {
  isActive: boolean;
  roundIndex: number;
  countdown: CountdownTimer;
  useNativeFullscreen: boolean;
  lastDurationMs: number;
}

export const INITIAL_COUNTDOWN: CountdownTimer = {
  status: 'idle',
  durationMs: 0,
  endAt: 0,
  remainingBeforePauseMs: 0,
  alertPlaying: false,
};

export const INITIAL_PROJECTION_STATE: ProjectionState = {
  isActive: false,
  roundIndex: 0,
  countdown: INITIAL_COUNTDOWN,
  useNativeFullscreen: false,
  lastDurationMs: 10 * 60 * 1000,
};

export interface CountdownView {
  status: CountdownStatus;
  remainingMs: number;
  remainingLabel: string;
  durationLabel: string;
}

export interface DurationInput {
  minutes: number;
  seconds: number;
}