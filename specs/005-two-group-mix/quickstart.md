# Quickstart: Two-Group Mix Rotation Mode

## Prerequisites

- Node.js 20+ and npm; Angular CLI 18+.
- PHP 8.3+.
- A running app instance: backend on `http://localhost:8080` and frontend on
  `http://localhost:4200` (see `start.sh` at repo root, or the
  `specs/001-fast-date-rotations/quickstart.md` base setup).

## Setup

```bash
cd frontend
npm install
```

Run the app with `./start.sh` (or separately: `php -S localhost:8080 -t backend/public`
and `cd frontend && npm start`).

## Validation Scenarios

### Scenario 1: Unit Tests — Frontend Service

```bash
cd frontend
ng test --watch=false --browsers=ChromeHeadless
```

**Expected**: The extended `rotation.service.spec.ts` passes, covering:
- two-group request building (`group1_names`, `group2_names`, algorithm),
- group-by-index derivation from `group_membership`,
- rejection of cross-list duplicate names and empty groups,
- total-count mismatch rejection,
- rename preserving group membership (badges follow new names).

### Scenario 2: API — Balanced Groups Produce Mixed Tables

```bash
curl -s http://localhost:8080/api/rotation/generate -H 'Content-Type: application/json' -d '{
  "tables": 4, "seats_per_table": 4, "participants": 16, "rounds": 6,
  "algorithm": "two_group_mix",
  "group_names": ["Hombres", "Mujeres"],
  "group1_names": ["H1","H2","H3","H4","H5","H6","H7","H8"],
  "group2_names": ["M1","M2","M3","M4","M5","M6","M7","M8"]
}'
```

**Expected** (SC-002, SC-004):
- Every round's every table contains at least one `H*` and one `M*`.
- No participant repeats a partner within a round; each appears exactly once
  per round.
- `pairings_summary.total_cross_group_pairs == 64` and the schedule achieves the
  majority of them (SC-003).
- Response includes `group_membership` (16 entries) and `group_names`.

### Scenario 3: API — Uneven Groups Spread the Smaller Group

```bash
curl -s http://localhost:8080/api/rotation/generate -H 'Content-Type: application/json' -d '{
  "tables": 5, "seats_per_table": 4, "participants": 20, "rounds": 6,
  "algorithm": "two_group_mix",
  "group1_names": ["H1","H2","H3","H4"],
  "group2_names": ["M1","M2","M3","M4","M5","M6","M7","M8","M9","M10","M11","M12","M13","M14","M15","M16"]
}'
```

**Expected** (FR-005): generation succeeds; the 4 `H*` members are spread one
per table in each round; tables without an `H*` hold only `M*`; no participant
is dropped (SC-004).

### Scenario 4: API — Rejections

```bash
# empty group
curl -s http://localhost:8080/api/rotation/generate -H 'Content-Type: application/json' -d '{
  "tables": 4, "seats_per_table": 4, "participants": 12, "rounds": 6,
  "algorithm": "two_group_mix",
  "group1_names": [], "group2_names": ["M1","M2","M3","M4","M5","M6","M7","M8","M9","M10","M11","M12"]
}'

# duplicate name across lists
curl -s http://localhost:8080/api/rotation/generate -H 'Content-Type: application/json' -d '{
  "tables": 4, "seats_per_table": 4, "participants": 8, "rounds": 6,
  "algorithm": "two_group_mix",
  "group1_names": ["Ana","Luis"], "group2_names": ["Ana","Diana","Eva","Fede","Gina","Hugo"]
}'
```

**Expected** (SC-006, FR-003, FR-012): each returns `422 VALIDATION_ERROR` with
a clear Spanish message; no schedule is produced.

### Scenario 5: API — Rounds Auto-Calculation

```bash
curl -s http://localhost:8080/api/rotation/calculate-rounds -H 'Content-Type: application/json' -d '{
  "tables": 4, "seats_per_table": 4, "participants": 16,
  "algorithm": "two_group_mix", "group1_count": 8, "group2_count": 8
}'
```

**Expected** (FR-011 / SC-007): `rounds` equals `ceil(8 / 2) + 2 = 6` (capped at
50); the same payload without `algorithm` returns the generic formula value.

### Scenario 6: Browser — Configuration Flow

1. In step 1, choose **Mezclar dos grupos**.
2. **Expected**: the participants field is replaced by two count fields
   ("Participantes grupo 1" / "Participantes grupo 2"); the total is shown.
3. In step 3, enter names for both groups (or leave one list empty for generic
   labels) and optional group names; click **Generar rotación**.
4. **Expected**: the schedule shows the two groups as colored badges
   (Terracotta for group 1, Teal for group 2) on desktop and mobile; the
   pairings card shows the cross-group line (FR-008, FR-013).
5. Launch **Proyectar** — **Expected**: the projection shows the same badges.

### Scenario 7: Browser — Rename Keeps Groups

1. After generating a two-group schedule, click **Editar nombres** and change a
   participant's name; save.
2. **Expected**: the new name appears everywhere with the same group badge as
   before (FR-010); seating and pairings summary unchanged.

### Scenario 8: Browser — Rejections

In two-group mode attempt to generate with:
- one group count set to 0 → blocked with a clear message;
- the same name entered in both group lists → blocked, error identifies the
  duplicate (FR-012).

**Expected**: each attempt is blocked in the form with a clear es-CO message and
no schedule is generated.

## Data Model & Contract References

- Entities, validation, identity/membership invariants:
  [data-model.md](./data-model.md)
- API request/response contract, guarantees, and validation table:
  [contracts/two-group-mix-api.md](./contracts/two-group-mix-api.md)

## Constitution Compliance

The scenarios exercise the Angular SPA (Material form fields, chips, es-CO
labels) and the PHP API-first backend (two extended REST endpoints, clean JSON),
with no database access, consistent with the constitution's Angular SPA,
decoupled REST, algorithmic flexibility, and ephemeral-data principles. Badge
colors use the Terracotta/Teal brand tokens and Montserrat typography.