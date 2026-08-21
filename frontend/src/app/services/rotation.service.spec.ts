import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { RotationService, FormState } from './rotation.service';
import { ApiService, GenerateRotationResponse, RoundSchedule } from './api.service';

function baseState(overrides: Partial<FormState>): FormState {
  return {
    tables: null, seatsPerTable: null, participants: null, rounds: null, participantNames: '',
    algorithm: 'round_robin',
    group1Count: null, group2Count: null, group1Names: '', group2Names: '', groupName1: '', groupName2: '',
    ...overrides,
  };
}

function buildResponse(schedule: RoundSchedule[]): GenerateRotationResponse {
  return {
    schedule,
    pairings_summary: { total_possible_pairs: 6, achieved_unique_pairs: 6, coverage_percent: 100 },
  };
}

/** Round 1 flatten = [Ana, Luis, Carmen, Diana] = canonical order (index order). */
function namedSchedule(): RoundSchedule[] {
  return [
    { round: 1, assignments: [
      { table: 1, participants: ['Ana', 'Luis'] },
      { table: 2, participants: ['Carmen', 'Diana'] },
    ] },
    { round: 2, assignments: [
      { table: 1, participants: ['Carmen', 'Diana'] },
      { table: 2, participants: ['Ana', 'Luis'] },
    ] },
    { round: 3, assignments: [
      { table: 1, participants: ['Ana', 'Carmen'] },
      { table: 2, participants: ['Luis', 'Diana'] },
    ] },
  ];
}

function genericSchedule(): RoundSchedule[] {
  return [
    { round: 1, assignments: [
      { table: 1, participants: ['Participante 1', 'Participante 2'] },
      { table: 2, participants: ['Participante 3', 'Participante 4'] },
    ] },
    { round: 2, assignments: [
      { table: 1, participants: ['Participante 3', 'Participante 4'] },
      { table: 2, participants: ['Participante 1', 'Participante 2'] },
    ] },
  ];
}

function tableOf(schedule: RoundSchedule[], roundIdx: number, name: string): number {
  const round = schedule[roundIdx];
  const table = round.assignments.find(a => a.participants.includes(name));
  return table ? table.table : -1;
}

describe('RotationService', () => {
  let service: RotationService;
  let apiMock: jasmine.SpyObj<ApiService>;

  beforeEach(() => {
    apiMock = jasmine.createSpyObj('ApiService', ['calculateRounds', 'generateRotation']);
    apiMock.calculateRounds.and.returnValue(of({ rounds: 3, formula: 'x' }));

    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: apiMock },
      ],
    });
    service = TestBed.inject(RotationService);
  });

  describe('canonical participant list (FR-004, FR-005)', () => {
    it('derives the canonical list from the first round when names are provided', async () => {
      const response = buildResponse(namedSchedule());
      apiMock.generateRotation.and.returnValue(of(response));

      service.formState.set(baseState({
        tables: 2, seatsPerTable: 2, participants: 4, rounds: 3,
        participantNames: 'Ana\nLuis\nCarmen\nDiana',
      }));
      await service.generate();

      expect(service.participantList()).toEqual(['Ana', 'Luis', 'Carmen', 'Diana']);
    });

    it('derives the canonical list from generic labels when no names are provided', async () => {
      const response = buildResponse(genericSchedule());
      apiMock.generateRotation.and.returnValue(of(response));

      service.formState.set(baseState({
        tables: 2, seatsPerTable: 2, participants: 4, rounds: 2,
        participantNames: '',
      }));
      await service.generate();

      expect(service.participantList()).toEqual([
        'Participante 1', 'Participante 2', 'Participante 3', 'Participante 4',
      ]);
    });

    it('sends fewer names than participants and lets the backend fill the rest', async () => {
      const response = buildResponse(namedSchedule());
      apiMock.generateRotation.and.returnValue(of(response));

      service.formState.set(baseState({
        tables: 2, seatsPerTable: 2, participants: 4, rounds: 3,
        participantNames: 'Ana\nLuis',
      }));
      await service.generate();

      const req = apiMock.generateRotation.calls.mostRecent().args[0];
      expect(req.participant_names).toEqual(['Ana', 'Luis']);
      expect(req.participants).toBe(4);
      expect(service.generationState()).toBe('complete');
    });

    it('rejects when there are more names than participants', async () => {
      service.formState.set(baseState({
        tables: 2, seatsPerTable: 2, participants: 4, rounds: 3,
        participantNames: 'Ana\nLuis\nCarmen\nDiana\nNora',
      }));
      await service.generate();

      expect(service.generationState()).toBe('error');
      expect(service.errorMessage()).toContain('supera');
      expect(apiMock.generateRotation).not.toHaveBeenCalled();
    });
  });

  describe('rename (FR-004, FR-010)', () => {
    beforeEach(() => {
      service.scheduleData.set(buildResponse(namedSchedule()));
      service.participantList.set(['Ana', 'Luis', 'Carmen', 'Diana']);
    });

    it('relabels every occurrence across all rounds and tables', () => {
      const errors = service.rename(['Ana María', 'Luis', 'Carmen', 'Diana']);
      expect(errors).toEqual([]);

      const schedule = service.scheduleData()!.schedule;
      expect(schedule[0].assignments).toEqual([
        { table: 1, participants: ['Ana María', 'Luis'] },
        { table: 2, participants: ['Carmen', 'Diana'] },
      ]);
      expect(schedule[1].assignments).toEqual([
        { table: 1, participants: ['Carmen', 'Diana'] },
        { table: 2, participants: ['Ana María', 'Luis'] },
      ]);
      expect(schedule[2].assignments[0].participants).toEqual(['Ana María', 'Carmen']);
      expect(schedule[2].assignments[1].participants).toEqual(['Luis', 'Diana']);
    });

    it('does not change seating structure (SC-003)', () => {
      const before = service.scheduleData()!.schedule;
      const beforeTables = before.map((_, r) => tableOf(before, r, 'Ana'));

      service.rename(['Ana María', 'Luis', 'Carmen', 'Diana']);

      const after = service.scheduleData()!.schedule;
      const afterTables = after.map((_, r) => tableOf(after, r, 'Ana María'));
      expect(afterTables).toEqual(beforeTables);
    });

    it('keeps the pairings summary untouched', () => {
      service.rename(['Ana María', 'Luis', 'Carmen', 'Diana']);
      expect(service.scheduleData()!.pairings_summary).toEqual({
        total_possible_pairs: 6, achieved_unique_pairs: 6, coverage_percent: 100,
      });
    });

    it('updates the config form names for regeneration (FR-010)', () => {
      service.rename(['Ana María', 'Luis', 'Carmen', 'Diana']);
      expect(service.formState().participantNames).toBe('Ana María\nLuis\nCarmen\nDiana');
    });

    it('trims leading and trailing whitespace on save (FR-011)', () => {
      service.rename(['  Ana  ', 'Luis', 'Carmen', 'Diana']);
      expect(service.participantList()).toEqual(['Ana', 'Luis', 'Carmen', 'Diana']);
      expect(service.formState().participantNames).toBe('Ana\nLuis\nCarmen\nDiana');
    });

    it('relabels same-named participants by canonical occurrence order', () => {
      const duplicateSchedule: RoundSchedule[] = [
        { round: 1, assignments: [
          { table: 1, participants: ['Ana', 'Luis'] },
          { table: 2, participants: ['Ana', 'Diana'] },
        ] },
        { round: 2, assignments: [
          { table: 1, participants: ['Ana', 'Ana'] },
          { table: 2, participants: ['Luis', 'Diana'] },
        ] },
      ];
      service.scheduleData.set(buildResponse(duplicateSchedule));
      service.participantList.set(['Ana', 'Luis', 'Ana', 'Diana']);

      service.rename(['Ana María', 'Luis', 'Ana', 'Diana']);

      const schedule = service.scheduleData()!.schedule;
      expect(schedule[1].assignments[0].participants).toEqual(['Ana María', 'Ana']);
    });
  });

  describe('US2 - generic labels (FR-005)', () => {
    it('replaces generic labels with provided names everywhere', () => {
      service.scheduleData.set(buildResponse(genericSchedule()));
      service.participantList.set(['Participante 1', 'Participante 2', 'Participante 3', 'Participante 4']);

      service.rename(['Ana', 'Luis', 'Carmen', 'Participante 4']);

      const schedule = service.scheduleData()!.schedule;
      expect(schedule[0].assignments).toEqual([
        { table: 1, participants: ['Ana', 'Luis'] },
        { table: 2, participants: ['Carmen', 'Participante 4'] },
      ]);
      expect(schedule[1].assignments[0].participants).toEqual(['Carmen', 'Participante 4']);
      expect(service.participantList()).toEqual(['Ana', 'Luis', 'Carmen', 'Participante 4']);
    });
  });

  describe('US3 - validation rejections (FR-006, FR-007, FR-008)', () => {
    beforeEach(() => {
      service.scheduleData.set(buildResponse(namedSchedule()));
      service.participantList.set(['Ana', 'Luis', 'Carmen', 'Diana']);
    });

    it('rejects an empty name without modifying state', () => {
      const errors = service.rename(['', 'Luis', 'Carmen', 'Diana']);
      expect(errors.length).toBeGreaterThan(0);
      expect(service.scheduleData()!.schedule[0].assignments[0].participants).toEqual(['Ana', 'Luis']);
      expect(service.participantList()).toEqual(['Ana', 'Luis', 'Carmen', 'Diana']);
    });

    it('rejects a name longer than 60 characters', () => {
      const long = 'A'.repeat(61);
      const errors = service.rename([long, 'Luis', 'Carmen', 'Diana']);
      expect(errors.length).toBeGreaterThan(0);
      expect(service.participantList()).toEqual(['Ana', 'Luis', 'Carmen', 'Diana']);
    });

    it('rejects duplicate names and identifies the pair', () => {
      const errors = service.rename(['Ana', 'Ana', 'Carmen', 'Diana']);
      expect(errors.some(e => e.includes('duplicado'))).toBeTrue();
      expect(service.scheduleData()!.schedule[0].assignments[0].participants).toEqual(['Ana', 'Luis']);
    });

    it('rejects duplicate names case-insensitively', () => {
      const errors = service.rename(['Ana', 'ANA', 'Carmen', 'Diana']);
      expect(errors.some(e => e.includes('duplicado'))).toBeTrue();
    });

    it('rejects a rename when the name count mismatches', () => {
      const errors = service.rename(['Ana', 'Luis', 'Carmen']);
      expect(errors.length).toBeGreaterThan(0);
    });
  });

  describe('US1 - two-group mix (FR-002, FR-010)', () => {
    it('isTwoGroup reflects the algorithm selection', () => {
      expect(service.isTwoGroup()).toBeTrue();
      service.formState.set(baseState({ algorithm: 'round_robin' }));
      expect(service.isTwoGroup()).toBeFalse();
    });

    it('autoCalculateRounds sends group counts for the mix algorithm', async () => {
      service.formState.set(baseState({
        tables: 2, seatsPerTable: 4, group1Count: 4, group2Count: 4, algorithm: 'two_group_mix',
      }));
      await service.autoCalculateRounds();

      const req = apiMock.calculateRounds.calls.mostRecent().args[0];
      expect(req.algorithm).toBe('two_group_mix');
      expect(req.participants).toBe(8);
      expect(req.group1_count).toBe(4);
      expect(req.group2_count).toBe(4);
    });

    it('rejects when a group has no participants', async () => {
      service.formState.set(baseState({
        tables: 2, seatsPerTable: 4, rounds: 4, group1Count: 4, group2Count: null, algorithm: 'two_group_mix',
      }));
      await service.generate();

      expect(service.generationState()).toBe('error');
      expect(service.errorMessage()).toContain('Ambos grupos');
      expect(apiMock.generateRotation).not.toHaveBeenCalled();
    });

    it('rejects when group names conflict across groups', async () => {
      service.formState.set(baseState({
        tables: 2, seatsPerTable: 4, rounds: 4,
        group1Count: 2, group2Count: 2, algorithm: 'two_group_mix',
        group1Names: 'Ana\nLuis', group2Names: 'ana\nNora',
      }));
      await service.generate();

      expect(service.generationState()).toBe('error');
      expect(service.errorMessage()).toContain('duplicado');
      expect(apiMock.generateRotation).not.toHaveBeenCalled();
    });

    it('builds the mix request and derives group membership by position', async () => {
      const response: GenerateRotationResponse = {
        schedule: namedSchedule(),
        pairings_summary: { total_possible_pairs: 6, achieved_unique_pairs: 6, coverage_percent: 100 },
        group_membership: { Ana: 0, Luis: 0, Carmen: 1, Diana: 1 },
        group_names: ['Hombres', 'Mujeres'],
      };
      apiMock.generateRotation.and.returnValue(of(response));

      service.formState.set(baseState({
        tables: 2, seatsPerTable: 2, rounds: 3,
        group1Count: 2, group2Count: 2, algorithm: 'two_group_mix',
        group1Names: 'Ana\nLuis', group2Names: 'Carmen\nDiana',
        groupName1: 'Hombres', groupName2: 'Mujeres',
      }));
      await service.generate();

      const req = apiMock.generateRotation.calls.mostRecent().args[0];
      expect(req.algorithm).toBe('two_group_mix');
      expect(req.participants).toBe(4);
      expect(req.group1_names).toEqual(['Ana', 'Luis']);
      expect(req.group2_names).toEqual(['Carmen', 'Diana']);
      expect(req.group_names).toEqual(['Hombres', 'Mujeres']);

      expect(service.participantList()).toEqual(['Ana', 'Luis', 'Carmen', 'Diana']);
      expect(service.groupByIndex()).toEqual([0, 0, 1, 1]);
      expect(service.formState().participants).toBe(4);
    });

    it('defaults group labels and generic names when none are provided', async () => {
      const response: GenerateRotationResponse = {
        schedule: namedSchedule(),
        pairings_summary: { total_possible_pairs: 6, achieved_unique_pairs: 6, coverage_percent: 100 },
        group_membership: { Ana: 0, Luis: 0, Carmen: 1, Diana: 1 },
        group_names: ['Grupo 1', 'Grupo 2'],
      };
      apiMock.generateRotation.and.returnValue(of(response));

      service.formState.set(baseState({
        tables: 2, seatsPerTable: 2, rounds: 3,
        group1Count: 2, group2Count: 2, algorithm: 'two_group_mix',
      }));
      await service.generate();

      const req = apiMock.generateRotation.calls.mostRecent().args[0];
      expect(req.group1_names).toEqual(['Participante 1', 'Participante 2']);
      expect(req.group2_names).toEqual(['Participante 3', 'Participante 4']);
      expect(req.group_names).toEqual(['Grupo 1', 'Grupo 2']);
    });

    it('fills partial group names with generic labels (fewer names than group size)', async () => {
      const response: GenerateRotationResponse = {
        schedule: namedSchedule(),
        pairings_summary: { total_possible_pairs: 6, achieved_unique_pairs: 6, coverage_percent: 100 },
        group_membership: { Ana: 0, 'Participante 2': 0, Carmen: 1, 'Participante 4': 1 },
        group_names: ['Grupo 1', 'Grupo 2'],
      };
      apiMock.generateRotation.and.returnValue(of(response));

      service.formState.set(baseState({
        tables: 2, seatsPerTable: 2, rounds: 3,
        group1Count: 2, group2Count: 2, algorithm: 'two_group_mix',
        group1Names: 'Ana', group2Names: 'Carmen',
      }));
      await service.generate();

      const req = apiMock.generateRotation.calls.mostRecent().args[0];
      expect(req.group1_names).toEqual(['Ana', 'Participante 2']);
      expect(req.group2_names).toEqual(['Carmen', 'Participante 4']);
      expect(service.generationState()).toBe('complete');
    });

    it('rejects when a group has more names than its size', async () => {
      service.formState.set(baseState({
        tables: 2, seatsPerTable: 2, rounds: 3,
        group1Count: 2, group2Count: 2, algorithm: 'two_group_mix',
        group1Names: 'Ana\nLuis\nNora', group2Names: '',
      }));
      await service.generate();

      expect(service.generationState()).toBe('error');
      expect(service.errorMessage()).toContain('supera');
      expect(apiMock.generateRotation).not.toHaveBeenCalled();
    });

    it('rename keeps group membership by position (FR-010)', async () => {
      const response: GenerateRotationResponse = {
        schedule: namedSchedule(),
        pairings_summary: { total_possible_pairs: 6, achieved_unique_pairs: 6, coverage_percent: 100 },
        group_membership: { Ana: 0, Luis: 0, Carmen: 1, Diana: 1 },
        group_names: ['Hombres', 'Mujeres'],
      };
      apiMock.generateRotation.and.returnValue(of(response));

      service.formState.set(baseState({
        tables: 2, seatsPerTable: 2, rounds: 3,
        group1Count: 2, group2Count: 2, algorithm: 'two_group_mix',
        group1Names: 'Ana\nLuis', group2Names: 'Carmen\nDiana',
      }));
      await service.generate();

      const errors = service.rename(['Ana María', 'Luis', 'Carmen', 'Diana']);
      expect(errors).toEqual([]);

      expect(service.groupOf('Ana María')).toBe(0);
      expect(service.groupOf('Carmen')).toBe(1);
      expect(service.scheduleData()!.group_membership).toEqual({
        'Ana María': 0, Luis: 0, Carmen: 1, Diana: 1,
      });
    });
  });
});