import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ProjectionService } from '../../services/projection.service';
import { RotationService } from '../../services/rotation.service';
import { AlertSoundService } from '../../services/alert-sound.service';

@Component({
  selector: 'app-rotation-projection',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatButtonModule, MatIconModule,
    MatInputModule, MatFormFieldModule, MatTooltipModule,
  ],
  template: `
    <div class="projection-layer" (click)="retryAudio()">
      <header class="projection-header">
        <div class="brand-group">
          <img class="brand-logo" src="https://latrillacultural.com/img/logo-circular.webp"
               alt="Ampliando el círculo" (error)="onLogoError($event)">
          <span class="brand-name">Ampliando el círculo</span>
        </div>

        <div class="round-group">
          <h1 class="round-title">
            Ronda {{ state().roundIndex + 1 }} de {{ totalRounds() }}
          </h1>
        </div>

        <div class="timer-area">
          <div class="duration-setter" *ngIf="countdown().status === 'idle'">
            <mat-form-field appearance="outline" class="time-field">
              <mat-label>Min</mat-label>
              <input matInput type="number" min="0" max="999"
                     [(ngModel)]="minutes" (ngModelChange)="clearError()">
            </mat-form-field>
            <span class="time-sep">:</span>
            <mat-form-field appearance="outline" class="time-field">
              <mat-label>Seg</mat-label>
              <input matInput type="number" min="0" max="59"
                     [(ngModel)]="seconds" (ngModelChange)="clearError()">
            </mat-form-field>
            <button mat-raised-button color="primary" class="start-btn"
                    [disabled]="!durationValid()" (click)="onStart()">
              <mat-icon>play_arrow</mat-icon> Iniciar
            </button>
          </div>

          <div class="clock-display" *ngIf="countdown().status !== 'idle'">
            <span class="clock-label" [attr.aria-live]="'polite'"
                  [class.clock-ended]="countdown().status === 'ended'"
                  [class.clock-warning]="countdown().status === 'running' && countdown().remainingMs < 60000">
              {{ countdown().remainingLabel }}
            </span>
            <mat-form-field appearance="outline" class="time-field time-field-paused"
                            *ngIf="countdown().status === 'paused'">
              <mat-label>Min</mat-label>
              <input matInput type="number" min="0" [(ngModel)]="pausedMinutes">
            </mat-form-field>
            <mat-form-field appearance="outline" class="time-field time-field-paused"
                            *ngIf="countdown().status === 'paused'">
              <mat-label>Seg</mat-label>
              <input matInput type="number" min="0" max="59" [(ngModel)]="pausedSeconds">
            </mat-form-field>
          </div>

          <div class="timeup-banner" [class.show]="countdown().status === 'ended'">
            ¡TIEMPO AGOTADO!
          </div>
          <div class="error-text" *ngIf="statusError()">{{ statusError() }}</div>
          <button class="audio-note" (click)="retryAudio()"
                  *ngIf="countdown().status === 'ended' && !alertSound.unlocked()"
                  matTooltip="Haz clic para habilitar el sonido">
            <mat-icon>volume_off</mat-icon>
            Audio bloqueado — haz clic para habilitar el sonido
          </button>
          </div>
      </header>

      <main class="tables-area" [style.--proj-scale]="scale()">
        <div class="table-card" *ngFor="let a of assignments()">
          <h2 class="table-title">Mesa {{ a.table }}</h2>
          <ul class="participants">
            <li *ngFor="let p of a.participants">
              <span class="group-badge"
                    *ngIf="rotation.isTwoGroupResult()"
                    [class.badge-g1]="rotation.groupOf(p) === 0"
                    [class.badge-g2]="rotation.groupOf(p) === 1">{{ groupLabel(p) }}</span>{{ p }}
            </li>
          </ul>
        </div>
      </main>

      <footer class="control-strip">
        <button mat-raised-button color="accent" (click)="onPrev()"
                [disabled]="state().roundIndex <= 0"
                matTooltip="Ronda anterior">
          <mat-icon>chevron_left</mat-icon>
        </button>

        <ng-container *ngIf="countdown().status === 'running' || countdown().status === 'paused'">
          <button mat-raised-button (click)="onPauseResume()"
                  matTooltip="Pausar / Reanudar">
            <mat-icon>{{ countdown().status === 'running' ? 'pause' : 'play_arrow' }}</mat-icon>
          </button>
          <button mat-raised-button (click)="onAdjust(-60)" matTooltip="-1 min">
            <mat-icon>remove_circle</mat-icon>
          </button>
          <button mat-raised-button (click)="onAdjust(60)" matTooltip="+1 min">
            <mat-icon>add_circle</mat-icon>
          </button>
          <button mat-raised-button (click)="onAdjust(-10)" matTooltip="-10 seg">
            <mat-icon>keyboard_double_arrow_left</mat-icon>
          </button>
          <button mat-raised-button (click)="onAdjust(10)" matTooltip="+10 seg">
            <mat-icon>keyboard_double_arrow_right</mat-icon>
          </button>
        </ng-container>

        <button mat-raised-button color="primary" *ngIf="countdown().status === 'ended'"
                (click)="onExtend()" matTooltip="Extender tiempo">
          <mat-icon>schedule</mat-icon> Extender
        </button>

        <button mat-raised-button color="warn" *ngIf="countdown().status === 'ended'"
                (click)="onSilence()" matTooltip="Detén la alarma, continúa en esta ronda">
          <mat-icon>volume_off</mat-icon> Detener alarma
        </button>

        <button mat-raised-button color="accent" (click)="onNext()"
                [disabled]="state().roundIndex >= totalRounds() - 1"
                matTooltip="Siguiente ronda">
          <mat-icon>chevron_right</mat-icon>
        </button>

        <button mat-raised-button color="warn" (click)="onExit()"
                matTooltip="Salir de proyección">
          <mat-icon>fullscreen_exit</mat-icon> Salir
        </button>

        <span class="zoom-group">
          <button mat-icon-button (click)="zoomOut()" matTooltip="Alejar">
            <mat-icon>zoom_out</mat-icon>
          </button>
          <button mat-icon-button (click)="resetZoom()" matTooltip="Restablecer zoom">
            <span class="zoom-label">{{ zoomPercent() }}</span>
          </button>
          <button mat-icon-button (click)="zoomIn()" matTooltip="Acercar">
            <mat-icon>zoom_in</mat-icon>
          </button>
        </span>

        <span class="audio-group">
          <select class="style-select" [value]="alertSound.alertStyle()"
                  (change)="onStyleChange($event)" matTooltip="Estilo de sonido">
            <option value="chime">Campana</option>
            <option value="klaxon">Bocina</option>
            <option value="siren">Sirena</option>
          </select>
          <button mat-icon-button (click)="onTestSound()" matTooltip="Probar sonido">
            <mat-icon>music_note</mat-icon>
          </button>
          <button mat-icon-button (click)="toggleMute()" matTooltip="Silenciar / Activar sonido">
            <mat-icon>{{ volumeIcon() }}</mat-icon>
          </button>
          <input type="range" class="volume-slider" min="0" max="100" step="5"
                 [value]="volumePercent()" (input)="onVolumeInput($event)">
        </span>
      </footer>
    </div>
  `,
  styles: [`
    .projection-layer {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100dvh;
      z-index: 9999;
      background: #fff8f5;
      display: flex;
      flex-direction: column;
      color: #1e1b18;
      font-family: 'Montserrat', sans-serif;
    }
    .projection-header {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: start;
      padding: 1.25rem 2rem 0.5rem;
    }
    .brand-group {
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-self: start;
      gap: 0.75rem;
    }
    .brand-name {
      font-family: 'Courgette', cursive;
      color: #a10229;
      font-size: 2.5rem;
      line-height: 1;
    }
    .round-group {
      display: flex;
      align-items: center;
      justify-self: center;
    }
    .brand-logo { max-height: 56px; width: auto; object-fit: contain; }
    .round-title {
      font-family: 'Courgette', cursive;
      color: #a10229;
      font-size: 2.5rem;
      margin: 0;
    }
    .timer-area { display: flex; flex-direction: column; align-items: flex-end; justify-self: end; gap: 0.5rem; }
    .duration-setter { display: flex; align-items: center; gap: 0.5rem; }
    .time-field { width: 80px; }
    .time-field input { font-size: 1.25rem; text-align: center; }
    .time-field-paused { width: 64px; }
    .time-sep { font-size: 1.5rem; font-weight: 600; color: #00696d; }
    .start-btn { font-family: 'Montserrat', sans-serif; font-size: 1rem; height: 40px; }
    .clock-display { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; justify-content: center; }
    .clock-label {
      font-size: 3.5rem;
      font-weight: 700;
      color: #00696d;
      font-variant-numeric: tabular-nums;
      line-height: 1;
    }
    .clock-warning { color: #a10229; }
    .clock-ended { color: #a10229; animation: pulse 1s infinite; }
    @keyframes pulse { 50% { opacity: 0.35; } }
    .timeup-banner {
      font-size: 1.5rem;
      font-weight: 700;
      color: #fff;
      background: #a10229;
      padding: 0.4rem 1.1rem;
      border-radius: 1rem;
      display: none;
    }
    .timeup-banner.show {
      display: block;
      animation: alarm-pulse 1s infinite;
    }
    @keyframes alarm-pulse {
      0% { transform: scale(1); box-shadow: 0 0 0 rgba(196, 39, 62, 0); }
      50% { transform: scale(1.07); box-shadow: 0 0 32px rgba(196, 39, 62, 0.55); }
      100% { transform: scale(1); box-shadow: 0 0 0 rgba(196, 39, 62, 0); }
    }
    .error-text { color: #a10229; font-size: 1rem; }
    .audio-note {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      margin-top: 0.75rem;
      padding: 0.5rem 1.1rem;
      border: 2px solid #c4273e;
      border-radius: 999px;
      background: #fff5f2;
      color: #c4273e;
      font-family: 'Montserrat', sans-serif;
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
    }
    .audio-note:hover { background: #fdeae5; }
    .tables-area {
      flex: 1;
      overflow: auto;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(calc(320px * var(--proj-scale, 1)), 1fr));
      gap: calc(1.5rem * var(--proj-scale, 1));
      padding: calc(1rem * var(--proj-scale, 1)) calc(2rem * var(--proj-scale, 1)) calc(1.5rem * var(--proj-scale, 1));
      align-content: start;
    }
    .table-card {
      background: #ffffff;
      border-radius: calc(1rem * var(--proj-scale, 1));
      box-shadow: 0 4px 20px rgba(196, 39, 62, 0.08);
      padding: calc(1.25rem * var(--proj-scale, 1)) calc(1.5rem * var(--proj-scale, 1));
      border-top: calc(6px * var(--proj-scale, 1)) solid #00696d;
      overflow: hidden;
    }
    .table-title { color: #00696d; font-size: calc(1.75rem * var(--proj-scale, 1)); margin: 0 0 calc(0.5rem * var(--proj-scale, 1)); }
    .participants { margin: 0; padding: 0; list-style: none; }
    .participants li {
      font-size: calc(1.5rem * var(--proj-scale, 1));
      padding: calc(0.25rem * var(--proj-scale, 1)) 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .participants li + li { border-top: 1px solid #f5e3de; }
    .group-badge {
      display: inline-block;
      font-size: calc(0.85rem * var(--proj-scale, 1));
      font-weight: 600;
      color: #fff;
      padding: calc(0.1rem * var(--proj-scale, 1)) calc(0.6rem * var(--proj-scale, 1));
      border-radius: 999px;
      margin-right: calc(0.45rem * var(--proj-scale, 1));
      vertical-align: middle;
    }
    .badge-g1 { background: #a10229; }
    .badge-g2 { background: #00696d; }
    .control-strip {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.75rem;
      padding: 1rem 2rem;
      background: #ffffff;
      border-top: 2px solid #f5e3de;
      flex-wrap: wrap;
    }
    .zoom-group { display: inline-flex; align-items: center; gap: 0.25rem; }
    .zoom-label { font-family: 'Montserrat', sans-serif; font-size: 0.875rem; color: #00696d; font-weight: 600; }
    .audio-group { display: inline-flex; align-items: center; gap: 0.4rem; }
    .style-select {
      font-family: 'Montserrat', sans-serif;
      font-size: 0.875rem;
      font-weight: 600;
      color: #00696d;
      background: #f2faf9;
      border: 2px solid #b8e3e2;
      border-radius: 8px;
      padding: 0.35rem 0.5rem;
      cursor: pointer;
    }
    .volume-slider { width: 110px; accent-color: #00696d; cursor: pointer; }
    @media (max-width: 1023px) {
      .round-title { font-size: 2rem; }
      .clock-label { font-size: 2.75rem; }
      .brand-name { font-size: 2rem; }
      .participants li { font-size: 1.25rem; }
    }
  `],
})
export class RotationProjectionComponent {
  readonly minutes = signal<number>(10);
  readonly seconds = signal<number>(0);
  readonly pausedMinutes = signal<number>(0);
  readonly pausedSeconds = signal<number>(0);
  readonly scale = signal<number>(1);

  readonly zoomPercent = computed(() => `${Math.round(this.scale() * 100)}%`);
  readonly volumePercent = computed(() => Math.round(this.alertSound.volume() * 100));
  readonly volumeIcon = computed(() => (this.alertSound.volume() > 0 ? 'volume_up' : 'volume_off'));
  private lastNonZeroVolume = 1;

  constructor(
    public projection: ProjectionService,
    public rotation: RotationService,
    public alertSound: AlertSoundService,
  ) {}

  state = this.projection.state;
  countdown = this.projection.countdown;
  statusError = this.projection.statusError;
  totalRounds = this.projection.totalRounds;
  assignments = this.projection.currentAssignments;

  groupLabel(p: string): string {
    const g = this.rotation.groupOf(p);
    return g === null ? '' : this.rotation.groupName(g);
  }

  readonly durationValid = computed(
    () => this.minutes() * 60 + this.seconds() > 0,
  );

  clearError(): void {
    this.projection.clearStatusError();
  }

  async onStart(): Promise<void> {
    if (!this.durationValid()) return;
    await this.projection.launch({
      minutes: this.minutes(),
      seconds: this.seconds(),
    });
    this.projection.start();
  }

  onPauseResume(): void {
    if (this.countdown().status === 'running') {
      this.projection.pause();
      const remaining = this.projection.countdown().remainingMs;
      this.pausedMinutes.set(Math.floor(remaining / 60_000));
      this.pausedSeconds.set(Math.floor((remaining % 60_000) / 1000));
    } else if (this.countdown().status === 'paused') {
      const desired = this.pausedMinutes() * 60_000 + this.pausedSeconds() * 1000;
      const delta = desired - this.projection.countdown().remainingMs;
      if (Math.abs(delta) > 0) {
        if (delta > 0) {
          this.projection.addTime(Math.round(delta / 1000));
        } else {
          this.projection.removeTime(Math.round(-delta / 1000));
        }
      }
      this.projection.resume();
    }
  }

  onAdjust(seconds: number): void {
    if (seconds > 0) {
      this.projection.addTime(seconds);
    } else {
      this.projection.removeTime(-seconds);
    }
  }

  onExtend(): void {
    this.projection.extend(60);
  }

  onSilence(): void {
    this.projection.silenceAlarm();
    const ms = this.projection.state().lastDurationMs;
    this.minutes.set(Math.floor(ms / 60_000));
    this.seconds.set(Math.floor((ms % 60_000) / 1000));
  }

  onStyleChange(event: Event): void {
    this.alertSound.setStyle((event.target as HTMLSelectElement).value as any);
  }

  onTestSound(): void {
    this.alertSound.testAlert();
  }

  onVolumeInput(event: Event): void {
    const v = Number((event.target as HTMLInputElement).value) / 100;
    if (v > 0) {
      this.lastNonZeroVolume = v;
    }
    this.alertSound.setVolume(v);
  }

  toggleMute(): void {
    if (this.alertSound.volume() > 0) {
      this.lastNonZeroVolume = this.alertSound.volume();
      this.alertSound.setVolume(0);
    } else {
      this.alertSound.setVolume(this.lastNonZeroVolume);
    }
  }

  onNext(): void {
    const before = this.state().roundIndex;
    this.projection.nextRound();
    if (this.state().roundIndex !== before) {
      this.projection.stopRound();
    }
  }

  onPrev(): void {
    const before = this.state().roundIndex;
    this.projection.prevRound();
    if (this.state().roundIndex !== before) {
      this.projection.stopRound();
    }
  }

  onExit(): void {
    this.projection.exit();
  }

  zoomIn(): void {
    this.scale.update((s) => Math.min(3, Math.round((s + 0.25) * 100) / 100));
  }

  zoomOut(): void {
    this.scale.update((s) => Math.max(0.5, Math.round((s - 0.25) * 100) / 100));
  }

  resetZoom(): void {
    this.scale.set(1);
  }

  retryAudio(): void {
    void this.alertSound.unlock();
  }

  onLogoError(event: Event): void {
    (event.target as HTMLElement).style.display = 'none';
  }
}