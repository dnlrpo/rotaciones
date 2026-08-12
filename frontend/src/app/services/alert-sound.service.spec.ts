import { TestBed } from '@angular/core/testing';
import { AlertSoundService } from './alert-sound.service';

describe('AlertSoundService', () => {
  let service: AlertSoundService;
  let FakeAudioContext: any;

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

  class FakeBiquadFilterNode {
    frequency = new FakeAudioParam();
    Q = new FakeAudioParam();
    type = '';
    connect(): void {}
    disconnect(): void {}
  }

  interface FakeCtxShape {
    state: string;
    currentTime: number;
    createdNodes: Array<FakeOscillatorNode | FakeGainNode | FakeBiquadFilterNode>;
    resume(): Promise<void>;
    createOscillator(): FakeOscillatorNode;
    createGain(): FakeGainNode;
    createBiquadFilter(): FakeBiquadFilterNode;
    destination: object;
  }

  FakeAudioContext = class {
    state = 'suspended';
    currentTime = 0;
    createdNodes: Array<FakeOscillatorNode | FakeGainNode | FakeBiquadFilterNode> = [];

    resume(): Promise<void> {
      this.state = 'running';
      return Promise.resolve();
    }

    createOscillator(): FakeOscillatorNode {
      const n = new FakeOscillatorNode();
      this.createdNodes.push(n);
      return n;
    }

    createGain(): FakeGainNode {
      const n = new FakeGainNode();
      this.createdNodes.push(n);
      return n;
    }

    createBiquadFilter(): FakeBiquadFilterNode {
      const n = new FakeBiquadFilterNode();
      this.createdNodes.push(n);
      return n;
    }

    createBufferSource(): { connect(): void; start(): void } {
      return { connect(): void {}, start(): void {} };
    }

    destination = { connect(): void {}, disconnect(): void {} };
  };

  beforeEach(() => {
    (window as any).AudioContext = FakeAudioContext;
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(AlertSoundService);
  });

  it('starts locked', () => {
    expect(service.unlocked()).toBe(false);
    expect(service.loopPlaying()).toBe(false);
  });

  it('unlock() creates and resumes the AudioContext', async () => {
    await service.unlock();
    expect(service.unlocked()).toBe(true);
  });

  it('playAlert() is a silent no-op while locked', () => {
    expect(() => service.playAlert()).not.toThrow();
    expect((service as any).ctx as FakeCtxShape).toBeNull();
  });

  it('playAlert() synthesizes a two-tone chime once unlocked', async () => {
    await service.unlock();
    const fakeCtx = (service as any).ctx as FakeCtxShape;
    const before = fakeCtx.createdNodes.length;
    service.playAlert();
    expect(fakeCtx.createdNodes.length).toBeGreaterThan(before);
  });

  it('startLoop() arms the 5s repetition and stopLoop() disarms it', async () => {
    await service.unlock();
    spyOn(service, 'playAlert').and.callThrough();
    service.startLoop();
    expect(service.loopPlaying()).toBe(true);
    expect(service.playAlert).toHaveBeenCalled();
    service.stopLoop();
    expect(service.loopPlaying()).toBe(false);
  });

  it('unlock() retries a previously blocked context on later calls', async () => {
    await service.unlock();
    const fakeCtx = (service as any).ctx as FakeCtxShape;
    fakeCtx.state = 'suspended';
    let resumes = 0;
    fakeCtx.resume = () => {
      resumes += 1;
      if (resumes === 1) return Promise.reject(new Error('blocked'));
      fakeCtx.state = 'running';
      return Promise.resolve();
    };
    await service.unlock();
    expect(service.unlocked()).toBe(false);
    await service.unlock();
    expect(service.unlocked()).toBe(true);
  });

  it('playAlert() retries resuming a suspended context', async () => {
    await service.unlock();
    const fakeCtx = (service as any).ctx as FakeCtxShape;
    fakeCtx.state = 'suspended';
    fakeCtx.resume = () => {
      fakeCtx.state = 'running';
      return Promise.resolve();
    };
    service.playAlert();
    await Promise.resolve();
    await Promise.resolve();
    expect(service.unlocked()).toBe(true);
  });

  it('unlock() replays the alert immediately when the loop is armed', async () => {
    await service.unlock();
    service.startLoop();
    const fakeCtx = (service as any).ctx as FakeCtxShape;
    fakeCtx.state = 'suspended';
    fakeCtx.resume = () => {
      fakeCtx.state = 'running';
      return Promise.resolve();
    };
    const before = fakeCtx.createdNodes.length;
    await service.unlock();
    expect(service.unlocked()).toBe(true);
    expect(fakeCtx.createdNodes.length).toBeGreaterThan(before);
    service.stopLoop();
  });

  it('setStyle() switches the sound and persists the choice', async () => {
    await service.unlock();
    service.setStyle('klaxon');
    expect(service.alertStyle()).toBe('klaxon');
    service.playAlert();
    const fakeCtx = (service as any).ctx as FakeCtxShape;
    expect(fakeCtx.createdNodes.filter((n) => n instanceof FakeOscillatorNode).length).toBe(7);
    expect(fakeCtx.createdNodes.filter((n) => n instanceof FakeBiquadFilterNode).length).toBe(1);
    expect(localStorage.getItem('rotaciones.alertStyle')).toBe('klaxon');
  });

  it('chime style renders two tones without a filter', async () => {
    await service.unlock();
    service.setStyle('chime');
    const fakeCtx = (service as any).ctx as FakeCtxShape;
    const before = fakeCtx.createdNodes.length;
    service.playAlert();
    const created = fakeCtx.createdNodes.slice(before);
    expect(created.filter((n) => n instanceof FakeOscillatorNode).length).toBe(2);
    expect(created.filter((n) => n instanceof FakeGainNode).length).toBe(2);
    expect(created.filter((n) => n instanceof FakeBiquadFilterNode).length).toBe(0);
  });

  it('siren style renders one sweeping tone through a filter', async () => {
    await service.unlock();
    service.setStyle('siren');
    const fakeCtx = (service as any).ctx as FakeCtxShape;
    const before = fakeCtx.createdNodes.length;
    service.playAlert();
    const created = fakeCtx.createdNodes.slice(before);
    expect(created.filter((n) => n instanceof FakeOscillatorNode).length).toBe(1);
    expect(created.filter((n) => n instanceof FakeBiquadFilterNode).length).toBe(1);
  });

  it('setVolume() drives the master gain live and persists', async () => {
    await service.unlock();
    service.setVolume(0.4);
    expect((service as any).masterGain.gain.value).toBe(0.4);
    expect(localStorage.getItem('rotaciones.alertVolume')).toBe('0.4');
  });

  it('style and volume are restored from localStorage on a fresh instance', () => {
    localStorage.setItem('rotaciones.alertStyle', 'siren');
    localStorage.setItem('rotaciones.alertVolume', '0.25');
    const fresh = new AlertSoundService();
    expect(fresh.alertStyle()).toBe('siren');
    expect(fresh.volume()).toBe(0.25);
  });

  it('testAlert() attempts unlock while locked, then plays once unlocked', async () => {
    service.testAlert();
    await Promise.resolve();
    await Promise.resolve();
    expect(service.unlocked()).toBe(true);
    spyOn(service, 'playAlert');
    service.testAlert();
    expect(service.playAlert).toHaveBeenCalled();
  });

  it('testAlert() plays the current style once unlocked', async () => {
    await service.unlock();
    spyOn(service, 'playAlert');
    service.testAlert();
    expect(service.playAlert).toHaveBeenCalled();
  });
});