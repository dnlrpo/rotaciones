import { Injectable, signal } from '@angular/core';
import { ApiService, CalculateRoundsRequest, GenerateRotationRequest, GenerateRotationResponse, RoundSchedule } from './api.service';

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
  participantList = signal<string[]>([]);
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
      this.participantList.set(deriveParticipantList(res!.schedule));
      this.generationState.set('complete');
    } catch (err: any) {
      this.errorMessage.set(err.message || 'Falló la generación de la rotación');
      this.generationState.set('error');
    }
  }

  /**
   * Rename participants by position. The candidate list aligns with the
   * canonical participant list. Returns a list of validation errors (empty on
   * success). On success the schedule is relabeled without changing seating,
   * the canonical list is updated, and the config form is kept in sync.
   */
  rename(names: string[]): string[] {
    const current = this.participantList();
    const schedule = this.scheduleData();
    if (!schedule || current.length !== names.length) {
      return ['No hay una rotación generada para editar'];
    }

    const trimmed = names.map(n => n.trim());
    const errors = validateNames(trimmed);
    if (errors.length > 0) {
      return errors;
    }

    const relabeledSchedule = relabelSchedule(schedule.schedule, current, trimmed);

    this.scheduleData.set({ ...schedule, schedule: relabeledSchedule });
    this.participantList.set(trimmed);
    this.formState.update(s => ({ ...s, participantNames: trimmed.join('\n') }));
    return [];
  }

  reset(): void {
    this.formState.set({ tables: null, seatsPerTable: null, participants: null, rounds: null, participantNames: '', algorithm: 'round_robin' });
    this.generationState.set('idle');
    this.scheduleData.set(null);
    this.participantList.set([]);
    this.errorMessage.set('');
  }
}

function deriveParticipantList(schedule: RoundSchedule[]): string[] {
  const first = schedule[0];
  if (!first) return [];
  const tables = [...first.assignments].sort((a, b) => a.table - b.table);
  return tables.flatMap(t => t.participants);
}

function validateNames(names: string[]): string[] {
  const errors: string[] = [];
  const seen = new Map<string, number>();

  names.forEach((name, i) => {
    if (name.length === 0) {
      errors.push(`El nombre del participante ${i + 1} no puede estar vacío`);
    } else if (name.length > 60) {
      errors.push(`El nombre del participante ${i + 1} no puede exceder 60 caracteres`);
    }

    if (name.length > 0) {
      const key = name.toLowerCase();
      if (seen.has(key)) {
        errors.push(`El nombre "${name}" está duplicado (participantes ${seen.get(key)! + 1} y ${i + 1})`);
      } else {
        seen.set(key, i);
      }
    }
  });

  return errors;
}

/**
 * Rebuild every round's table assignments with the new names. Identity is
 * anchored to the canonical list's occurrence order: occurrence k of a name
 * in a round maps to occurrence k of that name in the canonical list. This is
 * exact when names are unique and when the algorithm preserves relative order
 * of same-named participants across rounds (round-robin does).
 */
function relabelSchedule(
  schedule: RoundSchedule[],
  canonical: string[],
  newNames: string[],
): RoundSchedule[] {
  const positionsByName = new Map<string, number[]>();
  canonical.forEach((name, idx) => {
    const list = positionsByName.get(name) ?? [];
    list.push(idx);
    positionsByName.set(name, list);
  });

  return schedule.map(round => {
    const occurrences = new Map<string, number>();
    return {
      ...round,
      assignments: round.assignments.map(a => ({
        ...a,
        participants: a.participants.map(p => {
          const positions = positionsByName.get(p);
          if (!positions) return p;
          const k = occurrences.get(p) ?? 0;
          occurrences.set(p, k + 1);
          return newNames[positions[k % positions.length]];
        }),
      })),
    };
  });
}