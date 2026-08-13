# Implementation Plan: Edit Participant Names After Generation

**Branch**: `004-edit-participant-names` | **Date**: 2026-08-13 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/004-edit-participant-names/spec.md`

## Summary

Let the organizer rename participants after a rotation schedule has been
generated, as a pure client-side label swap. The frontend captures a canonical
ordered participant list at generation time, exposes an "Edit names" dialog
from the schedule view, and relabels every occurrence of a renamed participant
across all rounds and tables (schedule and projection) without altering seating
structure. Validation rejects empty, duplicate, and over-long names. The
pairings summary (counts only) is untouched, and no backend changes or new
endpoints are required. All new UI strings follow the es-CO localization
glossary from `specs/003-branding-and-localization/contracts/localization-contracts.md`.

## Technical Context

**Language/Version**: TypeScript 5.x (Angular 18+, standalone components, signals)

**Primary Dependencies**: Angular Material (MatDialog, MatFormField, MatInput, MatButton) — no new packages

**Storage**: N/A — session-based, no persistence (per spec assumptions)

**Testing**: Karma/Jasmine (`ng test`, ChromeHeadless); external smoke script `/tmp/opencode/smoke.js`

**Target Platform**: Modern web browsers — desktop (>=1024px) and mobile (<1024px), MatDialog responsive panel

**Project Type**: Web application — frontend-only change (Angular SPA); PHP API untouched

**Performance Goals**: Rename applies instantly on save (client-side rebuild, no network round-trip); spec SC-001 (5s) is trivially met

**Constraints**: Name uniqueness enforced at edit time; 60-char name limit; whitespace trimming; es-CO strings only

**Scale/Scope**: Up to 500 participants (edit dialog renders a scrollable list); single organizer; label change only — no reseating, no persistence

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Compliance | Notes |
|-----------|------------|-------|
| I. Angular SPA Frontend | ✅ Compliant | Frontend-only feature; new standalone Angular Material dialog component |
| II. PHP API-First Backend | ✅ Compliant | No backend changes; label swap is client-side |
| III. Decoupled REST Architecture | ✅ Compliant | No new endpoints; relabel relies on the existing generation response contract, adding no coupling |
| IV. Algorithmic Flexibility | ✅ Compliant | Algorithms untouched; rename works identically for both algorithms' output |
| V. Dual-Database Abstraction | ✅ Compliant | No database access involved |
| Brand & UX Standards | ✅ Compliant | MatDialog/MatFormField/MatInput; es-CO Spanish labels; brand color tokens and Courgette/Montserrat typography respected |
| Data Privacy | ✅ Compliant | No data stored or transmitted; ephemeral session state only |

**Gate result**: PASS — no violations. Complexity Tracking section is not
needed.

## Project Structure

### Documentation (this feature)

```text
specs/004-edit-participant-names/
├── plan.md              # This file (/speckit.plan command output)
├── spec.md              # Feature specification
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/
│   └── participant-relabel.md  # Phase 1 output (/speckit.plan command)
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
frontend/
└── src/
    └── app/
        ├── components/
        │   └── rotation-schedule/
        │       ├── rotation-schedule.component.ts     # Edit button + dialog wiring
        │       └── participant-names-dialog.component.ts  # NEW standalone dialog
        └── services/
            ├── rotation.service.ts                    # Canonical list + rename()
            └── rotation.service.spec.ts               # NEW unit tests
```

**Structure Decision**: Single Angular SPA change (Option 2 frontend only). The
feature is wholly contained in `frontend/src/app`; the PHP backend is untouched
and no shared rendering context is introduced.

## Phase 0 — Research

Key unknowns were resolved during codebase analysis; consolidated in
[research.md](research.md). The central findings:

1. The generation response serializes only names (`TableAssignment::toArray()`
   drops participant `id`), but every participant appears **exactly once per
   round**, so a canonical ordered participant list can be derived client-side
   by flattening the first round's assignments.
2. The pairings summary is counts-only (`PairingsSummary` returns three
   integers), so renaming has zero impact on it — no recomputation needed.
3. The backend's own pairings computation keys pairs by name strings, making
   unique names the de-facto app contract; edit-time uniqueness validation
   aligns the rename flow with that contract.
4. Both algorithms iterate participants by index and resolve names only at
   `formatResult()` time, confirming renaming is a pure display-label concern.

## Phase 1 — Design & Contracts

Design decisions and invariants are captured in [data-model.md](data-model.md)
and [contracts/participant-relabel.md](contracts/participant-relabel.md).
Validation scenarios are documented in [quickstart.md](quickstart.md).

## Implementation Steps

### Phase 1 — Canonical list + relabel core (RotationService)
1. `frontend/src/app/services/rotation.service.ts`:
   - Add `participantList = signal<string[]>([])`.
   - On `generate()` success, derive the canonical list by flattening
     `schedule[0].assignments` (sorted by table number, concatenating
     `participants` in order) and store it.
   - Add `rename(names: string[]): void` that: trims each name; validates
     (empty / >60 chars / duplicates); builds a `name → canonicalIndex` map
     from the current `participantList`; rebuilds every round by mapping each
     table's participants through the map to the new names (seating
     structure — table numbers, round membership — unchanged); replaces
     `scheduleData` (keeping `pairings_summary` untouched); sets
     `participantList = names`; and updates `formState.participantNames` to
     `names.join('\n')` so the config step reflects edits (FR-010).
   - Validation errors are collected and surfaced as a readable list for the
     dialog (empty → "El nombre no puede estar vacío", >60 → "El nombre no
     puede exceder 60 caracteres", duplicate → message identifying the
     duplicated name).
2. New `frontend/src/app/services/rotation.service.spec.ts`:
   - Canonical list derivation from a generated response (named and generic).
   - Rename applied across all rounds/tables; seating invariant (SC-003).
   - Rejections: empty, duplicate, over-long; whitespace trimming (FR-006..008, 011).
   - `formState.participantNames` carry-forward (FR-010).

### Phase 2 — Edit UI (Material dialog)
3. New `frontend/src/app/components/rotation-schedule/participant-names-dialog.component.ts`
   (standalone, `MatDialogModule` + `MatFormFieldModule` + `MatInputModule` +
   `MatButtonModule`):
   - Injects `MAT_DIALOG_DATA` = current `participantList`; renders one
     `mat-form-field` per participant in canonical order, prefilled.
   - Per-field inline error display; Save disabled until all fields valid.
   - Cancel closes with no changes (FR-009).
4. `frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts`:
   - Add an "Editar nombres" button (mat-raised-button, alongside "Proyectar").
   - Inject `MatDialog`; open the dialog on click; on confirmed save call
     `rotation.rename(...)`.
   - All visible strings in es-CO per the localization glossary.

### Phase 3 — Test & tooling updates (lockstep)
5. `/tmp/opencode/smoke.js`: add a rename scenario — generate a schedule with
   names, open "Editar nombres", change one name, save, assert the new name
   appears in every round where the participant sits and that seating is
   unchanged; plus a validation-rejection check (duplicate name blocked).
6. Full unit suite (`ng test`, Karma/ChromeHeadless) — all specs pass.

### Phase 4 — Verification
7. Full smoke run (`/tmp/opencode/run-smoke.sh`) — all Q-checks pass including
   the new rename checks.
8. Manual check of the projection view showing edited names, and of
   regeneration using edited names (config step reflects them).

## Risks

- **Schedules generated with duplicate names** (allowed today) — mitigated: the
  edit dialog's uniqueness validation blocks save until the organizer
  disambiguates, so an ambiguous relabel can never be persisted; the first
  successful save always makes names unique.
- **Reliance on the "each participant appears exactly once per round" response
  invariant** — confirmed in research for both algorithms and asserted by the
  unit tests and smoke test.
- **New es-CO strings** — mitigated by reusing the 003 localization glossary and
  adding any new labels to it during implementation.