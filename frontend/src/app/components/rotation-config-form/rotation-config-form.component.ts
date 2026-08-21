import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { MatStepperModule } from '@angular/material/stepper';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCardModule } from '@angular/material/card';
import { MatSelectModule } from '@angular/material/select';
import { RotationService } from '../../services/rotation.service';
import { RotationScheduleComponent } from '../rotation-schedule/rotation-schedule.component';

@Component({
  selector: 'app-rotation-config-form',
  standalone: true,
  imports: [
    CommonModule, FormsModule, MatStepperModule, MatFormFieldModule,
    MatInputModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule,
    MatCardModule, MatSelectModule, RotationScheduleComponent,
  ],
  template: `
    <div class="form-container">
      <div class="brand-header">
        <img class="brand-logo" src="https://latrillacultural.com/img/logo-circular.webp"
             alt="Ampliando el círculo" (error)="onLogoError($event)">
        <h1 class="title">Ampliando el círculo</h1>
        <p class="subtitle">Configura tu evento de rotaciones</p>
      </div>

      <mat-stepper #stepper>
        <mat-step>
          <ng-template matStepLabel>Configuración del evento</ng-template>
          <div class="step-content">
              <mat-form-field appearance="outline">
              <mat-label>Algoritmo de rotación</mat-label>
              <mat-select [ngModel]="rotation.formState().algorithm"
                          (ngModelChange)="onFieldChange('algorithm', $event)">
                <mat-option value="greedy">Greedy (avanzado)</mat-option>
                <mat-option value="two_group_mix">Mezclar dos grupos</mat-option>
                <mat-option value="round_robin">Round Robin (clásico)</mat-option>
              </mat-select>
              <mat-hint>{{ algorithmHint() }}</mat-hint>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Mesas</mat-label>
              <input matInput type="number" min="1" max="50"
                     [ngModel]="rotation.formState().tables"
                     (ngModelChange)="onFieldChange('tables', $event)"
                     placeholder="Número de mesas">
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Puestos por mesa</mat-label>
              <input matInput type="number" min="2" max="20"
                     [ngModel]="rotation.formState().seatsPerTable"
                     (ngModelChange)="onFieldChange('seatsPerTable', $event)"
                     placeholder="Puestos en cada mesa">
            </mat-form-field>

            <mat-form-field appearance="outline" *ngIf="!rotation.isTwoGroup()">
              <mat-label>Participantes</mat-label>
              <input matInput type="number" min="2" max="500"
                     [ngModel]="rotation.formState().participants"
                     (ngModelChange)="onFieldChange('participants', $event)"
                     placeholder="Total de participantes">
            </mat-form-field>

            <div class="group-counts" *ngIf="rotation.isTwoGroup()">
              <mat-form-field appearance="outline">
                <mat-label>Participantes del grupo 1</mat-label>
                <input matInput type="number" min="1" max="500"
                       [ngModel]="rotation.formState().group1Count"
                       (ngModelChange)="onFieldChange('group1Count', $event)"
                       placeholder="Total del grupo 1">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Participantes del grupo 2</mat-label>
                <input matInput type="number" min="1" max="500"
                       [ngModel]="rotation.formState().group2Count"
                       (ngModelChange)="onFieldChange('group2Count', $event)"
                       placeholder="Total del grupo 2">
              </mat-form-field>
              <p class="calculated-label">Total: <strong>{{ totalParticipants() }}</strong></p>
            </div>

            <div class="validation-error" *ngIf="capacityError()">{{ capacityError() }}</div>

            <button mat-stroked-button matStepperNext [disabled]="!canProceedToRounds()">
              Siguiente: Ajustar rondas
            </button>
          </div>
        </mat-step>

        <mat-step>
          <ng-template matStepLabel>Rondas</ng-template>
          <div class="step-content rounds-step">
            <p class="calculated-label">Rondas calculadas: <strong>{{ rotation.formState().rounds ?? '—' }}</strong></p>

            <div class="rounds-controls">
              <button mat-icon-button (click)="decreaseRounds()" [disabled]="(rotation.formState().rounds ?? 0) <= 1">
                <mat-icon>remove_circle</mat-icon>
              </button>
              <mat-form-field appearance="outline" class="rounds-input">
                <mat-label>Rounds</mat-label>
                <input matInput type="number" min="1" max="50"
                       [ngModel]="rotation.formState().rounds"
                       (ngModelChange)="onFieldChange('rounds', $event)">
              </mat-form-field>
              <button mat-icon-button (click)="increaseRounds()" [disabled]="(rotation.formState().rounds ?? 0) >= 50">
                <mat-icon>add_circle</mat-icon>
              </button>
            </div>

            <div class="step-actions">
              <button mat-stroked-button matStepperPrevious>Atrás</button>
              <button mat-stroked-button matStepperNext>Siguiente: Participantes</button>
            </div>
          </div>
        </mat-step>

        <mat-step>
          <ng-template matStepLabel>Nombres (opcional)</ng-template>
          <div class="step-content">
            <mat-form-field appearance="outline" class="names-field" *ngIf="!rotation.isTwoGroup()">
              <mat-label>Nombres de participantes (uno por línea)</mat-label>
              <textarea matInput rows="6"
                        [ngModel]="rotation.formState().participantNames"
                        (ngModelChange)="onFieldChange('participantNames', $event)"
                        placeholder="Ana&#10;Luis&#10;Carmen"></textarea>
              <mat-hint>Déjalo vacío para usar etiquetas genéricas</mat-hint>
            </mat-form-field>

            <ng-container *ngIf="rotation.isTwoGroup()">
              <mat-form-field appearance="outline">
                <mat-label>Nombre del grupo 1 (opcional)</mat-label>
                <input matInput
                       [ngModel]="rotation.formState().groupName1"
                       (ngModelChange)="onFieldChange('groupName1', $event)"
                       placeholder="Hombres">
              </mat-form-field>
              <mat-form-field appearance="outline" class="names-field">
                <mat-label>Nombres grupo 1 (uno por línea)</mat-label>
                <textarea matInput rows="4"
                          [ngModel]="rotation.formState().group1Names"
                          (ngModelChange)="onFieldChange('group1Names', $event)"
                          placeholder="Ana&#10;Luis&#10;Carmen"></textarea>
                <mat-hint>Déjalo vacío para usar etiquetas genéricas</mat-hint>
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Nombre del grupo 2 (opcional)</mat-label>
                <input matInput
                       [ngModel]="rotation.formState().groupName2"
                       (ngModelChange)="onFieldChange('groupName2', $event)"
                       placeholder="Mujeres">
              </mat-form-field>
              <mat-form-field appearance="outline" class="names-field">
                <mat-label>Nombres grupo 2 (uno por línea)</mat-label>
                <textarea matInput rows="4"
                          [ngModel]="rotation.formState().group2Names"
                          (ngModelChange)="onFieldChange('group2Names', $event)"
                          placeholder="Marta&#10;Nora&#10;Olga"></textarea>
                <mat-hint>Déjalo vacío para usar etiquetas genéricas</mat-hint>
              </mat-form-field>
            </ng-container>

            <div class="step-actions">
              <button mat-stroked-button matStepperPrevious>Atrás</button>
              <button mat-raised-button color="primary" (click)="onGenerate()"
                      [disabled]="rotation.generationState() === 'calculating' || !canGenerate()">
                Generar rotación
              </button>
            </div>
          </div>
        </mat-step>
      </mat-stepper>

      <div class="spinner-container" *ngIf="rotation.generationState() === 'calculating'">
        <mat-progress-spinner mode="indeterminate" diameter="48"></mat-progress-spinner>
        <p>Generando programación...</p>
      </div>

      <div class="error-message" *ngIf="rotation.generationState() === 'error'">
        <p class="error-text">{{ rotation.errorMessage() }}</p>
        <button mat-stroked-button (click)="rotation.reset()">Intentar de nuevo</button>
      </div>

      <div class="schedule-container" *ngIf="rotation.generationState() === 'complete'">
        <app-rotation-schedule></app-rotation-schedule>
        <button mat-stroked-button (click)="rotation.reset()" class="start-over">
          <mat-icon>refresh</mat-icon> Empezar de nuevo
        </button>
      </div>
    </div>
  `,
  styles: [`
    .form-container { max-width: 640px; margin: 2rem auto; padding: 0 1rem; }
    .brand-header { text-align: center; margin-bottom: 2rem; }
    .brand-logo { max-height: 90px; width: auto; object-fit: contain; margin-bottom: 0.5rem; }
    .title { font-family: 'Courgette', cursive; font-size: 2rem; color: #a10229; margin-bottom: 0.25rem; }
    .subtitle { font-family: 'Montserrat', sans-serif; color: #666; margin-bottom: 0; }
    .step-content { display: flex; flex-direction: column; gap: 1rem; padding: 1rem 0; }
    .group-counts { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; }
    .group-counts mat-form-field { flex: 1 1 200px; }
    .rounds-step { align-items: center; }
    .rounds-controls { display: flex; align-items: center; gap: 0.5rem; }
    .rounds-input { width: 100px; }
    .rounds-input input { text-align: center; font-size: 1.5rem; }
    .calculated-label { font-family: 'Montserrat', sans-serif; font-size: 1rem; }
    .names-field { width: 100%; }
    .step-actions { display: flex; gap: 1rem; justify-content: flex-end; margin-top: 1rem; }
    .validation-error { color: #a10229; font-size: 0.875rem; }
    .error-message { text-align: center; padding: 2rem; }
    .error-text { color: #a10229; margin-bottom: 1rem; }
    .spinner-container { text-align: center; padding: 3rem; }
    .schedule-container { margin-top: 2rem; }
    .start-over { margin-top: 2rem; display: flex; align-items: center; gap: 0.5rem; }
  `]
})
export class RotationConfigFormComponent {
  capacityError = signal<string>('');

  constructor(public rotation: RotationService) {}

  onLogoError(event: Event): void {
    (event.target as HTMLElement).style.display = 'none';
  }

  onFieldChange(field: string, value: any): void {
    if (field === 'algorithm') {
      this.rotation.updateField('algorithm', value as any);
      return;
    }
    const numVal = value === '' || value === null ? null : Number(value);
    if (['tables', 'seatsPerTable', 'participants', 'group1Count', 'group2Count'].includes(field)) {
      this.rotation.updateField(field as any, numVal);
      this.validateCapacity();
      this.triggerAutoCalculate();
    } else if (field === 'rounds') {
      this.rotation.updateField('rounds', numVal);
    } else if (field === 'participantNames') {
      this.rotation.updateField('participantNames', value || '');
    } else if (['group1Names', 'group2Names', 'groupName1', 'groupName2'].includes(field)) {
      this.rotation.updateField(field as any, value || '');
    }
  }

  totalParticipants(): number {
    const s = this.rotation.formState();
    return s.algorithm === 'two_group_mix'
      ? (s.group1Count ?? 0) + (s.group2Count ?? 0)
      : s.participants ?? 0;
  }

  algorithmHint(): string {
    switch (this.rotation.formState().algorithm) {
      case 'greedy':
        return 'Greedy (avanzado): reparte los participantes maximizando la mezcla en cada ronda.';
      case 'two_group_mix':
        return 'Mezclar dos grupos: mesas con integrantes de ambos grupos (ideal para networking cruzado).';
      case 'round_robin':
      default:
        return 'Round Robin (clásico): rotación uniforme que garantiza que todos se crucen.';
    }
  }

  private validateCapacity(): void {
    const s = this.rotation.formState();
    const participants = this.totalParticipants();
    if (s.tables && s.seatsPerTable && participants > 0) {
      const cap = s.tables * s.seatsPerTable;
      this.capacityError.set(participants > cap
        ? `Los participantes (${participants}) superan la capacidad (${cap} = ${s.tables} mesas × ${s.seatsPerTable} puestos)`
        : '');
    } else {
      this.capacityError.set('');
    }
  }

  private triggerAutoCalculate(): void {
    const s = this.rotation.formState();
    const participants = this.totalParticipants();
    if (s.tables && s.seatsPerTable && participants > 0) {
      this.rotation.autoCalculateRounds();
    }
  }

  canProceedToRounds(): boolean {
    const s = this.rotation.formState();
    return !!(s.tables && s.seatsPerTable && this.totalParticipants() > 0) && !this.capacityError();
  }

  canGenerate(): boolean {
    const s = this.rotation.formState();
    if (!s.tables || !s.seatsPerTable || !s.rounds) return false;
    if (s.algorithm === 'two_group_mix') {
      return !!(s.group1Count && s.group2Count) && !this.capacityError();
    }
    return !!(s.participants && s.participants > 0) && !this.capacityError();
  }

  increaseRounds(): void {
    const current = this.rotation.formState().rounds ?? 0;
    if (current < 50) this.rotation.updateField('rounds', current + 1);
  }

  decreaseRounds(): void {
    const current = this.rotation.formState().rounds ?? 0;
    if (current > 1) this.rotation.updateField('rounds', current - 1);
  }

  onGenerate(): void {
    this.rotation.generate();
  }
}
