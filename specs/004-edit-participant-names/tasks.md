# Tasks: Edit Participant Names After Generation

**Input**: Design documents from `specs/004-edit-participant-names/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Unit tests are included because the implementation plan explicitly
specifies a new `rotation.service.spec.ts` and smoke-test updates, matching the
project's existing Karma/Jasmine testing culture.

**Organization**: Tasks are grouped by user story to enable independent
implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Web app**: `backend/src/`, `frontend/src/` — this feature is **frontend-only**
- All tasks touch `frontend/src/app/` unless noted otherwise

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Existing project — confirm the Angular Material dialog surface is
ready; no new packages are required.

- [X] T001 Confirm Angular Material dialog prerequisites are available: `provideAnimationsAsync()` is already registered in `frontend/src/app/app.config.ts` and `@angular/material` is installed in `frontend/package.json`. No new dependencies to add.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Service-level capability that MUST be complete before ANY user
story can be implemented.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T002 Add a `participantList = signal<string[]>([])` to `frontend/src/app/services/rotation.service.ts` and populate it on `generate()` success by flattening `schedule[0].assignments` (tables sorted by table number, participant arrays concatenated in order), per `contracts/participant-relabel.md`. Reset it to `[]` in `reset()`.
- [X] T003 Implement `rename(names: string[]): void` in `frontend/src/app/services/rotation.service.ts`: trim each name; validate (empty / >60 chars / case-insensitive duplicates, per FR-006..008, FR-011); build a `name → canonicalIndex` map from `participantList`; rebuild every round's tables through that map (seating structure unchanged, `pairings_summary` untouched); set `scheduleData` and `participantList`; sync `formState.participantNames = names.join('\n')` (FR-010). Collect errors as a readable list for the dialog.

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Edit Participant Names in the Generated Schedule (Priority: P1) 🎯 MVP

**Goal**: The organizer can open an "Edit names" view from the generated
schedule, change one or more names, save, and see every occurrence updated
without reseating anyone.

**Independent Test**: Generate a schedule with names, open "Editar nombres",
change a name, save; assert the new name appears in every round/table where
that participant sits and that seating is unchanged (quickstart Scenario 2).

### Implementation for User Story 1

- [X] T004 [P] [US1] Create standalone `ParticipantNamesDialogComponent` in `frontend/src/app/components/rotation-schedule/participant-names-dialog.component.ts` (MatDialog + MatFormField + MatInput + MatButton): injects `MAT_DIALOG_DATA` = current `participantList`; renders one name field per participant in canonical order, prefilled; Save and Cancel actions (FR-001, FR-002, FR-009).
- [X] T005 [US1] Wire the dialog into `frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts`: add an "Editar nombres" button next to "Proyectar", inject `MatDialog`, open the dialog on click, call `rotation.rename(...)` on confirmed save, and show a general error message if `rename()` rejects (FR-001, FR-003, FR-004). All strings es-CO.
- [X] T006 [P] [US1] Create `frontend/src/app/services/rotation.service.spec.ts` with unit tests for: canonical-list derivation from a generated response; rename applied across all rounds/tables with seating invariant (SC-003); `formState.participantNames` carry-forward (FR-010).

**Checkpoint**: At this point, User Story 1 is fully functional and testable
independently (MVP).

---

## Phase 4: User Story 2 - Name Participants Who Currently Have Generic Labels (Priority: P2)

**Goal**: A schedule generated without names shows generic "Participante N"
labels that the organizer can replace with real names through the same edit
flow.

**Independent Test**: Generate a schedule with no names, open "Editar nombres",
enter real names, save; assert labels are replaced everywhere and untouched rows
keep their labels (quickstart Scenario 3).

**Note**: US2 requires no new UI code — the canonical-list derivation from
T002 already captures generic labels. It is verified by test and scenario.

### Implementation for User Story 2

- [X] T007 [US2] Add unit tests to `frontend/src/app/services/rotation.service.spec.ts` (sequential after T006, same file) for the generic-label flow: generic labels are captured in `participantList`; naming some/all of them via `rename()` replaces labels everywhere; untouched entries keep their labels (FR-005).

**Checkpoint**: At this point, User Stories 1 AND 2 both work independently.

---

## Phase 5: User Story 3 - Reject Invalid Name Changes (Priority: P3)

**Goal**: Empty, duplicate, or over-long names are rejected with clear inline
errors and the schedule is left unchanged.

**Independent Test**: Attempt to save an empty, duplicate, and over-60-char
name; assert each is blocked with a clear error and the schedule is unchanged
(quickstart Scenario 4).

### Implementation for User Story 3

- [X] T008 [US3] Add per-field inline validation to `ParticipantNamesDialogComponent` in `frontend/src/app/components/rotation-schedule/participant-names-dialog.component.ts`: mark invalid fields, show es-CO messages ("El nombre no puede estar vacío", "El nombre no puede exceder 60 caracteres", duplicate-identifying message), and disable Save until all fields are valid (FR-006, FR-007, FR-008).
- [X] T009 [US3] Add validation unit tests to `frontend/src/app/services/rotation.service.spec.ts`: `rename()` rejects empty, duplicate, and over-long names; trims whitespace (FR-011); rejected saves leave `scheduleData` and `participantList` unchanged (FR-006..008).

**Checkpoint**: All user stories are independently functional.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Verification across all stories.

- [ ] T010 [P] Update `/tmp/opencode/smoke.js` with the rename scenario: generate with names, open "Editar nombres", change one name, save, assert new name present and seating unchanged; plus a duplicate-name rejection check. **⚠️ BLOCKED in this environment — the smoke harness `/tmp/opencode/smoke.js` does not exist here (only log files). Re-run on the environment that hosts the harness.**
- [X] T011 [P] Add any new es-CO UI strings introduced by this feature to `specs/003-branding-and-localization/contracts/localization-contracts.md` (glossary).
- [X] T012 Run the full unit suite (`ng test --watch=false --browsers=ChromeHeadless`) — all specs pass.
- [ ] T013 Run the full smoke run (`/tmp/opencode/run-smoke.sh`) — all Q-checks pass incl. the new rename checks. **⚠️ BLOCKED in this environment — `/tmp/opencode/run-smoke.sh` is not present here.**

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational completion
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational — no dependencies on other stories (MVP)
- **User Story 2 (P2)**: Depends on the canonical-list derivation (Foundational T002); reuses the US1 edit flow with no new UI code; its test is sequential with the US1 test (same file `rotation.service.spec.ts`)
- **User Story 3 (P3)**: Depends on the dialog (US1) and `rename()` validation (Foundational T003); its test is sequential with earlier spec-file tasks

### Within Each User Story

- Service core before UI (T002/T003 → T004/T005)
- Dialog before wiring (T004 → T005)
- Test file tasks execute sequentially in one spec file (T006 → T007 → T009)

### Parallel Opportunities

- T004 [P] (dialog component) and T006 [P] (service unit tests) can run in parallel after Foundational
- T010 [P] (smoke script) and T011 [P] (glossary) can run in parallel in Polish
- Tasks touching different files are marked [P]; tasks editing the same file (T002/T003, T006/T007/T009) are sequential

---

## Parallel Example: User Story 1

```bash
# Launch US1's parallel tasks together:
Task: "Create ParticipantNamesDialogComponent in frontend/src/app/components/rotation-schedule/participant-names-dialog.component.ts"
Task: "Create rotation.service.spec.ts unit tests for canonical list + rename relabel"

# Then wire the dialog (depends on the dialog component):
Task: "Wire 'Editar nombres' button + MatDialog into rotation-schedule.component.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (verify Material prerequisites)
2. Complete Phase 2: Foundational (T002, T003 — CRITICAL, blocks all stories)
3. Complete Phase 3: User Story 1 (T004, T005, T006)
4. **STOP and VALIDATE**: quickstart Scenario 2 — rename applied, seating unchanged
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 (generic labels) → Test independently → Deploy/Demo
4. Add User Story 3 (validation UX) → Test independently → Deploy/Demo
5. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1 (dialog + wiring)
   - Developer B: User Story 1 tests (`rotation.service.spec.ts`) in parallel with A
3. Developer A: User Story 3 dialog validation
4. Both: Polish (smoke + glossary) once stories are green

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
- Backend and database are untouched by this feature (frontend-only per plan.md)