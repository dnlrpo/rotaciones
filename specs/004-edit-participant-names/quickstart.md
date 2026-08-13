# Quickstart: Edit Participant Names After Generation

## Prerequisites

- Node.js 20+ and npm
- Angular CLI 18+
- A running app instance: backend on `http://localhost:8080` (PHP 8.3+) and
  frontend on `http://localhost:4200` (see `specs/001-fast-date-rotations/quickstart.md`
  for the base app setup)

## Setup

```bash
cd frontend
npm install
```

Run the app (see `start.sh` at repo root or the 001 quickstart): backend on
`:8080`, frontend on `:4200`.

## Validation Scenarios

### Scenario 1: Unit Tests — Relabel Core

```bash
cd frontend
ng test --watch=false --browsers=ChromeHeadless
```

**Expected**: New `rotation.service.spec.ts` passes, covering:
- canonical list derivation (named and generic-label schedules),
- rename applied across all rounds/tables with seating unchanged,
- rejection of empty, duplicate (>60-char, duplicate) names, and whitespace
  trimming,
- configuration step carry-forward after rename.

### Scenario 2: Rename After Generation (named schedule)

1. Generate a rotation with 8 participants and real names.
2. In the schedule view, click **Editar nombres**.
3. Change one participant's name; save.
4. **Expected**: the new name appears in every round and table where that
   participant sits; the participant's table membership per round is unchanged
   (compare against the pre-edit schedule); the pairings summary counts are
   unchanged.

### Scenario 3: Generic Labels → Real Names

1. Generate a rotation with no names (generic "Participante N" labels).
2. Open **Editar nombres**; enter real names for some participants; leave others
   as their generic label; save.
3. **Expected**: provided names replace labels everywhere; untouched rows keep
   their generic labels.

### Scenario 4: Validation Rejections

In the edit dialog attempt to save:
- an empty name → rejected with "El nombre no puede estar vacío";
- two participants with the same name → rejected, error identifies the
  duplicate;
- a name over 60 characters → rejected.

**Expected**: each attempt is blocked, an inline error is shown, and the
schedule is unchanged (SC-004).

### Scenario 5: Cancel Leaves Schedule Unchanged

1. Open **Editar nombres**, change names, click **Cancelar**.
2. **Expected**: the schedule still shows the original names (FR-009).

### Scenario 6: Rename → Projection → Regenerate

1. After a rename, launch **Proyectar**.
2. **Expected**: the projection shows the edited names (consistency with
   schedule).
3. Return to the configuration step and generate a new schedule.
4. **Expected**: the names field reflects the edited names (FR-010).

## Data Model & Contract References

- Entities, validation, and relabel invariant: [data-model.md](./data-model.md)
- Relabel operation and validation rules: [contracts/participant-relabel.md](./contracts/participant-relabel.md)

## Constitution Compliance

The validation scenarios exercise a frontend-only Angular Material feature with
no backend or database involvement, consistent with the constitution's Angular
SPA, decoupled REST, and ephemeral-data principles.