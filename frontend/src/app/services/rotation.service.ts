import { Injectable, signal } from '@angular/core';
import { ApiService, CalculateRoundsRequest, GenerateRotationRequest, GenerateRotationResponse } from './api.service';

export interface FormState {
  tables: number | null;
  seatsPerTable: number | null;
  participants: number | null;
  rounds: number | null;
  participantNames: string;
  algorithm: 'round_robin' | 'greedy';
}

export type GenerationState = 'idle' | 'calculating' | 'complete' | 'error';

@Injectable({ providedIn: 'root' })
export class RotationService {
  formState = signal<FormState>({
    tables: null, seatsPerTable: null, participants: null, rounds: null, participantNames: '',
    algorithm: 'round_robin'
  });
  generationState = signal<GenerationState>('idle');
  scheduleData = signal<GenerateRotationResponse | null>(null);
  errorMessage = signal<string>('');

  constructor(private api: ApiService) {}

  updateField<K extends keyof FormState>(field: K, value: FormState[K]): void {
    this.formState.update(s => ({ ...s, [field]: value }));
  }

  async autoCalculateRounds(): Promise<void> {
    const state = this.formState();
    if (!state.tables || !state.seatsPerTable || !state.participants) return;

    try {
      const req: CalculateRoundsRequest = {
        tables: state.tables,
        seats_per_table: state.seatsPerTable,
        participants: state.participants,
      };
      const res = await this.api.calculateRounds(req).toPromise();
      this.formState.update(s => ({ ...s, rounds: res!.rounds }));
    } catch {
      // Silently fail if API not available; rounds left as-is
    }
  }

  async generate(): Promise<void> {
    const state = this.formState();
    if (!state.tables || !state.seatsPerTable || !state.participants || !state.rounds) {
      this.errorMessage.set('Completa todos los campos obligatorios');
      this.generationState.set('error');
      return;
    }

    if (state.participants > state.tables * state.seatsPerTable) {
      this.errorMessage.set(`Los participantes (${state.participants}) superan la capacidad (${state.tables * state.seatsPerTable})`);
      this.generationState.set('error');
      return;
    }

    this.generationState.set('calculating');
    this.errorMessage.set('');

    const names = state.participantNames
      .split(/[\n,]/)
      .map(n => n.trim())
      .filter(n => n.length > 0);

    const req: GenerateRotationRequest = {
      tables: state.tables,
      seats_per_table: state.seatsPerTable,
      participants: state.participants,
      rounds: state.rounds,
      participant_names: names.length > 0 ? names : undefined,
      algorithm: state.algorithm,
    };

    if (names.length > 0 && names.length !== state.participants) {
      this.errorMessage.set(`La cantidad de nombres (${names.length}) no coincide con los participantes (${state.participants})`);
      this.generationState.set('error');
      return;
    }

    try {
      const res = await this.api.generateRotation(req).toPromise();
      this.scheduleData.set(res!);
      this.generationState.set('complete');
    } catch (err: any) {
      this.errorMessage.set(err.message || 'Falló la generación de la rotación');
      this.generationState.set('error');
    }
  }

  reset(): void {
    this.formState.set({ tables: null, seatsPerTable: null, participants: null, rounds: null, participantNames: '', algorithm: 'round_robin' });
    this.generationState.set('idle');
    this.scheduleData.set(null);
    this.errorMessage.set('');
  }
}
