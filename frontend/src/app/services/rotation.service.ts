import { Injectable, signal } from '@angular/core';
import { ApiService, CalculateRoundsRequest, GenerateRotationRequest, GenerateRotationResponse, RotationAlgorithm, RoundSchedule } from './api.service';

export interface FormState {
  tables: number | null;
  seatsPerTable: number | null;
  participants: number | null;
  rounds: number | null;
  participantNames: string;
  algorithm: RotationAlgorithm;
  group1Count: number | null;
  group2Count: number | null;
  group1Names: string;
  group2Names: string;
  groupName1: string;
  groupName2: string;
}

export type GenerationState = 'idle' | 'calculating' | 'complete' | 'error';

@Injectable({ providedIn: 'root' })
export class RotationService {
  formState = signal<FormState>({
    tables: null, seatsPerTable: null, participants: null, rounds: null, participantNames: '',
    algorithm: 'two_group_mix',
    group1Count: null, group2Count: null, group1Names: '', group2Names: '', groupName1: '', groupName2: '',
  });
  generationState = signal<GenerationState>('idle');
  scheduleData = signal<GenerateRotationResponse | null>(null);
  participantList = signal<string[]>([]);
  groupByIndex = signal<number[]>([]);
  errorMessage = signal<string>('');

  constructor(private api: ApiService) {}

  isTwoGroup(): boolean {
    return this.formState().algorithm === 'two_group_mix';
  }

  /** True when the current schedule carries group membership data. */
  isTwoGroupResult(): boolean {
    return this.groupByIndex().length > 0;
  }

  /**
   * Group index (0|1) for a participant name, resolved through the canonical
   * list position so renamed participants keep their group. Null when the
   * schedule is not a two-group result or the name is unknown.
   */
  groupOf(name: string): number | null {
    const idx = this.participantList().indexOf(name);
    if (idx < 0) return null;
    const groups = this.groupByIndex();
    return idx < groups.length ? groups[idx] : null;
  }

  /** Display label for a group index, falling back to generic names. */
  groupName(groupIdx: number): string {
    const names = this.scheduleData()?.group_names;
    return names?.[groupIdx] ?? (groupIdx === 0 ? 'Grupo 1' : 'Grupo 2');
  }

  updateField<K extends keyof FormState>(field: K, value: FormState[K]): void {
    this.formState.update(s => ({ ...s, [field]: value }));
  }

  async autoCalculateRounds(): Promise<void> {
    const state = this.formState();
    if (!state.tables || !state.seatsPerTable) return;

    const participants = state.algorithm === 'two_group_mix'
      ? (state.group1Count ?? 0) + (state.group2Count ?? 0)
      : state.participants;
    if (!participants) return;

    try {
      const req: CalculateRoundsRequest = {
        tables: state.tables,
        seats_per_table: state.seatsPerTable,
        participants,
        algorithm: state.algorithm,
      };
      if (state.algorithm === 'two_group_mix') {
        req.group1_count = state.group1Count ?? 0;
        req.group2_count = state.group2Count ?? 0;
      }
      const res = await this.api.calculateRounds(req).toPromise();
      this.formState.update(s => ({ ...s, rounds: res!.rounds }));
    } catch {
      // Silently fail if API not available; rounds left as-is
    }
  }

  async generate(): Promise<void> {
    const state = this.formState();
    if (!state.tables || !state.seatsPerTable || !state.rounds) {
      this.errorMessage.set('Completa todos los campos obligatorios');
      this.generationState.set('error');
      return;
    }

    if (state.algorithm === 'two_group_mix') {
      await this.generateTwoGroup(state);
      return;
    }

    if (!state.participants) {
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

    const names = parseNameList(state.participantNames);

    const req: GenerateRotationRequest = {
      tables: state.tables,
      seats_per_table: state.seatsPerTable,
      participants: state.participants,
      rounds: state.rounds,
      participant_names: names.length > 0 ? names : undefined,
      algorithm: state.algorithm,
    };

    // Fewer names than participants is allowed — the backend fills the rest
    // with generic "Participante N" labels. Only too many names is rejected.
    if (names.length > state.participants) {
      this.errorMessage.set(`La cantidad de nombres (${names.length}) supera los participantes (${state.participants})`);
      this.generationState.set('error');
      return;
    }

    try {
      const res = await this.api.generateRotation(req).toPromise();
      this.scheduleData.set(res!);
      this.participantList.set(deriveParticipantList(res!.schedule));
      this.groupByIndex.set([]);
      this.generationState.set('complete');
    } catch (err: any) {
      this.errorMessage.set(err.message || 'Falló la generación de la rotación');
      this.generationState.set('error');
    }
  }

  private async generateTwoGroup(state: FormState): Promise<void> {
    const g1Count = state.group1Count;
    const g2Count = state.group2Count;
    if (!g1Count || !g2Count) {
      this.errorMessage.set('Ambos grupos deben tener al menos un participante');
      this.generationState.set('error');
      return;
    }

    const participants = g1Count + g2Count;
    if (participants > state.tables! * state.seatsPerTable!) {
      this.errorMessage.set(`Los participantes (${participants}) superan la capacidad (${state.tables! * state.seatsPerTable!})`);
      this.generationState.set('error');
      return;
    }

    const g1Names = parseNameList(state.group1Names);
    const g2Names = parseNameList(state.group2Names);

    // Fewer names than a group's size is allowed — missing names are filled with
    // generic "Participante N" labels. Only too many names is rejected.
    if (g1Names.length > g1Count) {
      this.errorMessage.set(`La cantidad de nombres del grupo 1 (${g1Names.length}) supera su total (${g1Count})`);
      this.generationState.set('error');
      return;
    }
    if (g2Names.length > g2Count) {
      this.errorMessage.set(`La cantidad de nombres del grupo 2 (${g2Names.length}) supera su total (${g2Count})`);
      this.generationState.set('error');
      return;
    }

    const dup = findDuplicate([...g1Names, ...g2Names]);
    if (dup !== null) {
      this.errorMessage.set(`El nombre "${dup}" está duplicado entre los grupos`);
      this.generationState.set('error');
      return;
    }

    // Pad each group list up to its size with generic "Participante N" labels so
    // the backend always receives the exact per-group size.
    const finalG1 = fillGroup(g1Names, g1Count, 1);
    const finalG2 = fillGroup(g2Names, g2Count, g1Count + 1);

    this.generationState.set('calculating');
    this.errorMessage.set('');

    const req: GenerateRotationRequest = {
      tables: state.tables!,
      seats_per_table: state.seatsPerTable!,
      participants,
      rounds: state.rounds!,
      algorithm: 'two_group_mix',
      group1_names: finalG1,
      group2_names: finalG2,
      group_names: [
        state.groupName1.trim() || 'Grupo 1',
        state.groupName2.trim() || 'Grupo 2',
      ],
    };

    try {
      const res = await this.api.generateRotation(req).toPromise();
      this.scheduleData.set(res!);
      const list = deriveParticipantList(res!.schedule);
      this.participantList.set(list);
      this.groupByIndex.set(deriveGroupByIndex(list, res!.group_membership));
      this.formState.update(s => ({
        ...s,
        participants,
        participantNames: list.join('\n'),
      }));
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

    const updated: GenerateRotationResponse = { ...schedule, schedule: relabeledSchedule };
    const groups = this.groupByIndex();
    if (groups.length === trimmed.length) {
      // Rebuild the membership map so it references the new names (FR-010).
      updated.group_membership = Object.fromEntries(trimmed.map((n, i) => [n, groups[i]]));
    }

    this.scheduleData.set(updated);
    this.participantList.set(trimmed);
    this.formState.update(s => ({ ...s, participantNames: trimmed.join('\n') }));
    return [];
  }

  reset(): void {
    this.formState.set({
      tables: null, seatsPerTable: null, participants: null, rounds: null, participantNames: '',
    algorithm: 'two_group_mix',
      group1Count: null, group2Count: null, group1Names: '', group2Names: '', groupName1: '', groupName2: '',
    });
    this.generationState.set('idle');
    this.scheduleData.set(null);
    this.participantList.set([]);
    this.groupByIndex.set([]);
    this.errorMessage.set('');
  }
}

function parseNameList(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map(n => n.trim())
    .filter(n => n.length > 0);
}

function findDuplicate(names: string[]): string | null {
  const seen = new Set<string>();
  for (const name of names) {
    const key = name.trim().toLowerCase();
    if (key.length === 0) continue;
    if (seen.has(key)) return name.trim();
    seen.add(key);
  }
  return null;
}

function genericNames(count: number, start: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) out.push(`Participante ${start + i}`);
  return out;
}

// Pads `names` up to `count` with sequential "Participante N" labels, continuing
// the numbering after the existing entries and skipping any labels that collide
// with a name already present.
function fillGroup(names: string[], count: number, start: number): string[] {
  const out = [...names];
  let idx = start + names.length;
  while (out.length < count) {
    const label = `Participante ${idx}`;
    if (!out.includes(label)) out.push(label);
    idx++;
  }
  return out;
}

function deriveGroupByIndex(list: string[], membership?: Record<string, number>): number[] {
  if (!membership) return [];
  return list.map(name => membership[name] ?? 0);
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