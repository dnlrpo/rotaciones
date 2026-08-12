import { TestBed } from '@angular/core/testing';
import { ProjectionService } from './projection.service';
import { RotationService } from './rotation.service';
import { AlertSoundService } from './alert-sound.service';
import { GenerateRotationResponse } from './api.service';
import { provideHttpClient } from '@angular/common/http';

class FakeAudioParam {
  value: number | null = null;
  setValueAtTime(): void {}
  exponentialRampToValueAtTime(): void {}
  linearRampToValueAtTime(): void {}
}

class FakeGainNode {
  gain = new FakeAudioParam();
  connect(): void {}
  disconnect(): void {}
}

class FakeOscillatorNode {
  frequency = new FakeAudioParam();
  type = '';
  connect(): void {}
  start(): void {}
  stop(): void {}
}

class FakeAudioContext {
  state = 'suspended';
  currentTime = 0;
  resume(): Promise<void> {
    this.state = 'running';
    return Promise.resolve();
  }
  createOscillator(): FakeOscillatorNode {
    return new FakeOscillatorNode();
  }
  createGain(): FakeGainNode {
    return new FakeGainNode();
  }
  createBiquadFilter(): { frequency: FakeAudioParam; type: string; connect(): void; disconnect(): void } {
    return { frequency: new FakeAudioParam(), type: '', connect(): void {}, disconnect(): void {} };
  }
  destination = { connect(): void {}, disconnect(): void {} };
}

beforeEach(() => {
  (window as any).AudioContext = FakeAudioContext;
  localStorage.clear();
});

const stubSchedule: GenerateRotationResponse = {
  schedule: [
    { round: 1, assignments: [{ table: 1, participants: ['A', 'B'] }] },
    { round: 2, assignments: [{ table: 1, participants: ['C', 'D'] }] },
  ],
  pairings_summary: { total_possible_pairs: 1, achieved_unique_pairs: 1, coverage_percent: 100 },
};

describe('ProjectionService — core timer (US1)', () => {
  let service: ProjectionService;
  let rotation: RotationService;
  let alert: AlertSoundService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    service = TestBed.inject(ProjectionService);
    rotation = TestBed.inject(RotationService);
    alert = TestBed.inject(AlertSoundService);
    rotation.scheduleData.set(stubSchedule);
  });

  it('canLaunch is false without a schedule and true with one', () => {
    rotation.scheduleData.set(null);
    expect(service.canLaunch()).toBe(false);
    rotation.scheduleData.set(stubSchedule);
    expect(service.canLaunch()).toBe(true);
  });

  it('launch() with zero or negative duration is rejected (FR-012)', async () => {
    await service.launch({ minutes: 0, seconds: 0 });
    expect(service.state().isActive).toBe(false);
    expect(service.statusError()).toContain('duración');
    await service.launch({ minutes: 0, seconds: -5 });
    expect(service.state().isActive).toBe(false);
    expect(service.statusError()).toContain('duración');
  });

  it('launch() with a valid duration activates projection and lets start() run', async () => {
    await service.launch({ minutes: 0, seconds: 1 });
    expect(service.state().isActive).toBe(true);
    expect(service.countdown().status).toBe('idle');
    service.start();
    expect(service.countdown().status).toBe('running');
    const remaining = service.countdown().remainingMs;
    expect(remaining).toBeGreaterThan(0);
    expect(remaining).toBeLessThanOrEqual(1000);
  });

  it('expiry transitions to ended within 1 second (SC-002, FR-005)', (done) => {
    service.launch({ minutes: 0, seconds: 1 }).then(() => {
      service.start();
      const endAt = service.state().countdown.endAt;
      spyOn(performance, 'now').and.returnValue(endAt + 100);
      setTimeout(() => {
        expect(service.countdown().status).toBe('ended');
        expect(service.countdown().remainingMs).toBe(0);
        done();
      }, 400);
    });
  });

  it('arms the repeating alert loop when the timer ends (FR-014)', (done) => {
    spyOn(alert, 'startLoop').and.callFake(() => {});
    service.launch({ minutes: 0, seconds: 1 }).then(() => {
      service.start();
      const endAt = service.state().countdown.endAt;
      spyOn(performance, 'now').and.returnValue(endAt + 100);
      setTimeout(() => {
        expect(service.countdown().status).toBe('ended');
        expect(alert.startLoop).toHaveBeenCalled();
        expect(service.state().countdown.alertPlaying).toBe(true);
        done();
      }, 400);
    });
  });

  it('silenceAlarm() stops the alert and returns to idle keeping the duration (FR-011c)', (done) => {
    spyOn(alert, 'startLoop').and.callThrough();
    service.launch({ minutes: 0, seconds: 1 }).then(() => {
      service.start();
      const endAt = service.state().countdown.endAt;
      spyOn(performance, 'now').and.returnValue(endAt + 100);
      setTimeout(() => {
        expect(service.countdown().status).toBe('ended');
        expect(alert.loopPlaying()).toBe(true);
        service.silenceAlarm();
        expect(service.countdown().status).toBe('idle');
        expect(service.state().countdown.durationMs).toBe(1000);
        expect(service.state().countdown.alertPlaying).toBe(false);
        expect(alert.loopPlaying()).toBe(false);
        done();
      }, 400);
    });
  });

  it('silenceAlarm() is a no-op outside the ended state', async () => {
    await service.launch({ minutes: 0, seconds: 5 });
    const spy = spyOn(alert, 'stopLoop');
    service.silenceAlarm();
    expect(spy).not.toHaveBeenCalled();
    expect(service.countdown().status).toBe('idle');
  });

  it('recomputes on visibilitychange and ends if expired while hidden (FR-011)', (done) => {
    service.launch({ minutes: 0, seconds: 1 }).then(() => {
      service.start();
      const endAt = service.state().countdown.endAt;
      spyOn(performance, 'now').and.returnValue(endAt + 500);
      document.dispatchEvent(new Event('visibilitychange'));
      setTimeout(() => {
        expect(service.countdown().status).toBe('ended');
        done();
      }, 100);
    });
  });

  it('exit() deactivates projection and stops the timer (FR-010)', async () => {
    await service.launch({ minutes: 0, seconds: 1 });
    service.start();
    service.exit();
    expect(service.state().isActive).toBe(false);
    expect(service.countdown().status).toBe('idle');
  });

  it('the displayed countdown ticks down while running', (done) => {
    service.launch({ minutes: 0, seconds: 5 }).then(() => {
      service.start();
      const first = service.countdown().remainingMs;
      expect(first).toBeGreaterThan(0);
      setTimeout(() => {
        const later = service.countdown().remainingMs;
        expect(later).toBeLessThan(first);
        expect(later).toBeLessThanOrEqual(5000);
        done();
      }, 700);
    });
  });
});

describe('ProjectionService — navigation (US2)', () => {
  let service: ProjectionService;
  let rotation: RotationService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    service = TestBed.inject(ProjectionService);
    rotation = TestBed.inject(RotationService);
    rotation.scheduleData.set(stubSchedule);
    service.launch({ minutes: 0, seconds: 1 }).then(() => {});
  });

  it('nextRound()/prevRound() move within round bounds (FR-009)', () => {
    expect(service.state().roundIndex).toBe(0);
    service.nextRound();
    expect(service.state().roundIndex).toBe(1);
    service.nextRound();
    expect(service.state().roundIndex).toBe(1);
    service.prevRound();
    expect(service.state().roundIndex).toBe(0);
    service.prevRound();
    expect(service.state().roundIndex).toBe(0);
  });

  it('stopRound() resets the timer to idle; start() re-arms with the configured duration', async () => {
    await service.launch({ minutes: 1, seconds: 0 });
    service.start();
    service.stopRound();
    expect(service.countdown().status).toBe('idle');
    service.start();
    expect(service.countdown().status).toBe('running');
    expect(service.countdown().remainingMs).toBeGreaterThan(59_000);
    expect(service.countdown().remainingMs).toBeLessThanOrEqual(60_000);
  });
});

describe('ProjectionService — timer adjustments (US3)', () => {
  let service: ProjectionService;
  let rotation: RotationService;
  let alert: AlertSoundService;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    service = TestBed.inject(ProjectionService);
    rotation = TestBed.inject(RotationService);
    alert = TestBed.inject(AlertSoundService);
    rotation.scheduleData.set(stubSchedule);
    await service.launch({ minutes: 1, seconds: 0 });
  });

  it('pause() freezes the remaining time and resume() continues (FR-006)', () => {
    service.start();
    service.pause();
    expect(service.countdown().status).toBe('paused');
    const frozen = service.countdown().remainingMs;
    expect(frozen).toBeGreaterThan(0);
    service.resume();
    expect(service.countdown().status).toBe('running');
    expect(service.countdown().remainingMs).toBeLessThanOrEqual(frozen);
    expect(service.countdown().remainingMs).toBeGreaterThan(frozen - 1000);
  });

  it('addTime()/removeTime() adjust the countdown and clamp at zero (FR-007)', () => {
    service.start();
    service.pause();
    const frozen = service.countdown().remainingMs;
    service.addTime(10);
    expect(service.countdown().remainingMs).toBe(frozen + 10_000);
    const afterRemoval = Math.max(0, frozen + 10_000 - 60_000);
    service.removeTime(60);
    expect(service.countdown().remainingMs).toBe(afterRemoval);
    service.removeTime(10_000);
    expect(service.countdown().remainingMs).toBe(0);
    service.addTime(30);
    expect(service.countdown().remainingMs).toBe(30_000);
  });

  it('extend() after expiry stops the alert loop and resumes running (FR-008)', (done) => {
    spyOn(alert, 'startLoop').and.callFake(() => {});
    spyOn(alert, 'stopLoop').and.callThrough();
    service.start();
    const endAt = service.state().countdown.endAt;
    spyOn(performance, 'now').and.returnValue(endAt + 100);
    setTimeout(() => {
      expect(service.countdown().status).toBe('ended');
      expect(service.state().countdown.alertPlaying).toBe(true);
      service.extend(10);
      expect(service.countdown().status).toBe('running');
      expect(service.state().countdown.alertPlaying).toBe(false);
      expect(alert.stopLoop).toHaveBeenCalled();
      expect(service.countdown().remainingMs).toBeLessThanOrEqual(10_000);
      done();
    }, 400);
  });
});