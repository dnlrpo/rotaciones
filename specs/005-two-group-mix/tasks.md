# Tasks: Two-Group Mix Rotation Mode

**Input**: Design documents from `/specs/005-two-group-mix/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/two-group-mix-api.md

**Tests**: Frontend unit-test tasks are included below because `plan.md` (research decision 9) and `quickstart.md` explicitly define the `rotation.service.spec.ts` extension as the feature's verification approach. Backend has no test framework; it is verified via the quickstart curl scenarios in the Polish phase.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3, US4)
- Include exact file paths in descriptions

## Path Conventions

- **Backend**: `backend/src/` (PHP 8.3+)
- **Frontend**: `frontend/src/` (Angular 18+)
- See `plan.md` → Project Structure for the full layout

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Baseline confirmation — the project already exists; no scaffolding needed.

- [x] T001 Read design docs (`plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/two-group-mix-api.md`) and confirm scope: third algorithm `two_group_mix`, extended contracts, Angular two-group flow
- [x] T002 [P] Confirm baseline before changes: `cd frontend && ng test --watch=false --browsers=ChromeHeadless` passes (44/44) and `./start.sh` serves backend `:8080` + frontend `:4200`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Contract and model extensions that MUST be complete before ANY user story can be implemented.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T003 [P] Extend API contract types in `frontend/src/app/services/api.service.ts`: widen `algorithm` union to `'round_robin' | 'greedy' | 'two_group_mix'`, add `group1_names`, `group2_names`, `group_names` to `GenerateRotationRequest`, `algorithm`/`group1_count`/`group2_count` to `CalculateRoundsRequest`, and `group_membership` (Record<string, number>) + `group_names` (string[]) to `GenerateRotationResponse`
- [x] T004 Extend `EventConfiguration` in `backend/src/Models/EventConfiguration.php` with `group1Names`, `group2Names`, `groupNames` (defaults `["Grupo 1","Grupo 2"]`), plus `fromArray()`/`toArray()` support per `contracts/two-group-mix-api.md`
- [x] T005 Add group validation to `backend/src/Services/Validator.php`: `groupsValid(...)` enforcing both groups ≥ 1, `count(g1)+count(g2) == participants`, and combined-list name uniqueness (case-insensitive, after trim)

**Checkpoint**: Foundation ready — user story implementation can now begin

---

## Phase 3: User Story 1 - Configure an Event with Two Participant Groups (Priority: P1) 🎯 MVP

**Goal**: The organizer selects the "Mezclar dos grupos" mode and enters both groups as two counts (step 1) and two name lists with optional group names (step 3); rounds auto-calculate for full cross-group coverage.

**Independent Test**: With the API mocked, selecting the mode, entering two valid groups (counts + names), and proceeding passes client validation and enables the Generate button; empty groups, total mismatch, and cross-list duplicate names are each rejected with a clear es-CO message. Round auto-calculation returns the group-aware formula (verified via curl against `calculate-rounds`).

### Implementation for User Story 1

- [x] T006 [P] [US1] Extend `FormState` in `frontend/src/app/services/rotation.service.ts` with `group1Count`, `group2Count`, `group1Names`, `group2Names`, `groupName1`, `groupName2`
- [x] T007 [US1] Add the "Mezclar dos grupos" option to the algorithm `mat-select` in `frontend/src/app/components/rotation-config-form/rotation-config-form.component.ts` (value `two_group_mix`, with an es-CO hint)
- [x] T008 [US1] In two-group mode, swap the step-1 participants field for two count fields ("Participantes grupo 1"/"grupo 2") with a read-only total in `frontend/src/app/components/rotation-config-form/rotation-config-form.component.ts`; derive `participants` as their sum
- [x] T009 [US1] In two-group mode, render two name textareas (one per group) plus optional group-name fields in step 3 of `frontend/src/app/components/rotation-config-form/rotation-config-form.component.ts`
- [x] T010 [US1] Implement client-side two-group validation in `frontend/src/app/services/rotation.service.ts` and `rotation-config-form.component.ts`: both counts ≥ 1, total matches capacity, combined names unique across lists
- [x] T011 [US1] Extend `autoCalculateRounds()` in `frontend/src/app/services/rotation.service.ts` to send `algorithm: 'two_group_mix'` + `group1_count`/`group2_count` when in two-group mode
- [x] T012 [P] [US1] Add `calculateOptimalRoundsForGroups(g1, g2, seatsPerTable)` to `backend/src/Services/Rotation/RotationCalculator.php` per research Unknown 6 (max of `ceil(g2/ceil(k/2))`, `ceil(g1/ceil(k/2))` + 2 buffer, cap 50)
- [x] T013 [US1] Extend `backend/src/Controllers/CalculateRoundsController.php` to use the group formula when `algorithm == 'two_group_mix'` and validate `group1_count + group2_count == participants`
- [x] T014 [P] [US1] Add frontend unit tests for two-group form state, validation (empty group, total mismatch, cross-list duplicate), and auto-calc request building in `frontend/src/app/services/rotation.service.spec.ts`

**Checkpoint**: At this point, User Story 1 is fully functional and testable independently — the mode is selectable, groups are entered, and rounds auto-calculate correctly.

---

## Phase 4: User Story 2 - Generate a Schedule That Mixes Both Groups (Priority: P1)

**Goal**: The backend generates a two-group schedule (every table has both groups when sizes allow; the smaller group is spread otherwise; no participant dropped; repeats minimized) and the frontend `generate()` works end-to-end.

**Independent Test**: curl Scenario 2 and 3 from `quickstart.md` against the PHP server: balanced configs produce both groups at every table in every round with no drops; uneven configs spread the smaller group and still seat everyone. Browser generate returns a schedule.

### Implementation for User Story 2

- [x] T015 [US2] Create `backend/src/Services/Algorithm/TwoGroupMixAlgorithm.php` (per research Unknown 5): group-quota table composition, group-aware history-penalty assignment (cross-group repeats weighted higher), local search preserving quotas, variable table sizes, optional `mt_srand` seeding, `Participante N` generic labels when a group list is empty
- [x] T016 [US2] Wire `two_group_mix` into `backend/src/Controllers/GenerateRotationController.php`: run `Validator::groupsValid`, build `EventConfiguration` with group fields, dispatch `TwoGroupMixAlgorithm`, and include `group_membership` (name → 0|1) + `group_names` in the JSON response
- [x] T017 [US2] Implement the two-group branch of `generate()` in `frontend/src/app/services/rotation.service.ts`: build `group1_names`/`group2_names` from the textareas (empty ⇒ `[]`), validate per-group counts and combined uniqueness, call the API
- [x] T018 [US2] Derive `groupByIndex: number[]` aligned positionally with `participantList` from the response `group_membership` in `frontend/src/app/services/rotation.service.ts`
- [x] T019 [P] [US2] Add frontend unit tests for two-group request building and `groupByIndex` derivation in `frontend/src/app/services/rotation.service.spec.ts`

**Checkpoint**: At this point, User Stories 1 AND 2 work together — a valid two-group configuration generates a mixed schedule.

---

## Phase 5: User Story 3 - Understand Cross-Group Results (Priority: P2)

**Goal**: The organizer sees cross-group results: the pairings summary reports cross-group vs same-group pairings, and the schedule and projection show each participant's group as a colored badge.

**Independent Test**: curl Scenario 2 asserts `total_cross_group_pairs` and cross-group coverage fields. Browser shows Terracotta/Teal group badges next to every name in the schedule (desktop + mobile) and projection, and a cross-group line in the pairings card.

### Implementation for User Story 3

- [x] T020 [P] [US3] Extend `backend/src/Models/PairingsSummary.php` with `totalCrossGroupPairs`, `achievedCrossGroupPairs`, `crossGroupCoveragePercent`, `achievedSameGroupPairs` (legacy fields kept)
- [x] T021 [US3] Extend `RotationCalculator::calculatePairings()` in `backend/src/Services/Rotation/RotationCalculator.php` to accept an optional name→group map and compute the cross-group counts per data-model.md
- [x] T022 [US3] Include the extended pairings summary in the generate response for two-group mode in `backend/src/Controllers/GenerateRotationController.php`
- [x] T023 [US3] Add the cross-group fields to the `PairingsSummary` interface in `frontend/src/app/services/api.service.ts`
- [x] T024 [P] [US3] Render group badges (Terracotta `#a10229` for group 1, Teal `#00696d` for group 2, Montserrat) next to each name in `frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts` (desktop MatTable cell + mobile MatCards)
- [x] T025 [P] [US3] Render the same group badges in `frontend/src/app/components/rotation-projection/rotation-projection.component.ts` per participant `<li>`
- [x] T026 [US3] Add a cross-group line ("X de Y pares entre grupos logrados (Z%)") to the pairings card in `frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts`

**Checkpoint**: All three user stories should now be independently functional.

---

## Phase 6: User Story 4 - Use Generic Participants in Both Groups (Priority: P3)

**Goal**: The mode works without names — generic labels with group badges — and the rename flow preserves group membership.

**Independent Test**: Generate with empty name lists but valid counts (curl Scenario 2 variant with `group1_names: []`) — generic "Participante N" labels are returned with correct `group_membership`. In the browser, editing a participant's name after generation keeps their group badge (FR-010).

### Implementation for User Story 4

- [x] T027 [US4] Ensure empty group name lists flow through `generate()` (send `[]`, rely on counts for generic labels) in `frontend/src/app/services/rotation.service.ts` and `rotation-config-form.component.ts`
- [x] T028 [US4] Preserve `groupByIndex` across `rename()` in `frontend/src/app/services/rotation.service.ts` (position-aligned; groups must not be relabeled or dropped)
- [x] T029 [P] [US4] Add frontend unit tests for generic-label two-group generation and rename-keeps-group in `frontend/src/app/services/rotation.service.spec.ts`

**Checkpoint**: All four user stories are independently functional.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [x] T030 [P] Audit new user-facing strings against the es-CO glossary in `specs/003-branding-and-localization/contracts/localization-contracts.md` and add any new entries (mode label, group fields, cross-group summary line, validation messages)
- [x] T031 Run `quickstart.md` Scenarios 1–8 end-to-end (unit tests + curl API scenarios + browser flows) and fix any failures
- [x] T032 Regression check: run `cd frontend && ng test --watch=false --browsers=ChromeHeadless` and smoke round-robin + greedy generation to confirm the existing algorithms are unaffected

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories (contract types, `EventConfiguration`, `Validator` rules)
- **User Stories (Phase 3+)**: All depend on Foundational completion
  - US1 → US2 (config must accept the mode before generation is exercised end-to-end)
  - US2 → US3 (the cross-group summary and badges consume the two-group response produced by generation)
  - US4 depends on US2 (generic labels are produced by the algorithm) and is independent of US3
- **Polish (Final Phase)**: Depends on all desired user stories

### User Story Dependencies

- **US1 (P1)**: Foundational only — no story dependencies
- **US2 (P1)**: Foundational + US1 — needs the two-group config to drive `generate()`
- **US3 (P2)**: Foundational + US2 — needs the two-group response with `group_membership` and cross-group pairings
- **US4 (P3)**: Foundational + US2 — generic labels come from the algorithm; rename preservation needs `groupByIndex` (US2)

### Within Each User Story

- Contract/model types before services
- Backend model/calculator changes before controller wiring
- Service logic before component/UI integration
- Tests (included for the frontend) added within the same story phase before UI polish

### Parallel Opportunities

- Phase 1 and Phase 2 `[P]` tasks can run in parallel
- Within US1: T006, T012, T014 are parallel (different files)
- Within US2: T019 is parallel; T015→T018 are sequential
- Within US3: T020, T024, T025 are parallel; T021→T022→T023 sequential
- Within US4: T029 is parallel
- US3 badge rendering (T024, T025) can run in parallel with US4 work once US2 is complete

---

## Parallel Example: User Story 1

```bash
# Launch parallel model/state tasks together:
Task: "Extend FormState in frontend/src/app/services/rotation.service.ts (T006)"
Task: "Add calculateOptimalRoundsForGroups in backend/src/Services/Rotation/RotationCalculator.php (T012)"
Task: "Add two-group unit tests in frontend/src/app/services/rotation.service.spec.ts (T014)"

# Then the sequential UI wiring:
Task: "Two-group count fields + name lists in rotation-config-form.component.ts (T007-T009)"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1 (config + group-aware round auto-calculation)
4. **STOP and VALIDATE**: US1 independent test (mocked-API unit tests + `calculate-rounds` curl)
5. Deploy/demo if ready

### Incremental Delivery

1. Setup + Foundational → contract and model foundation ready
2. Add User Story 1 → config accepts two-group mode, rounds auto-calculate → demo
3. Add User Story 2 → backend generates mixed schedule → demo (core value: men-with-women mixing)
4. Add User Story 3 → cross-group summary + badges → demo
5. Add User Story 4 → generic labels + rename keeps groups → demo
6. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: US1 (frontend config + backend rounds formula)
   - Developer B: US2 (TwoGroupMixAlgorithm + generate dispatch) — can start in parallel since it only needs the contract types (T003) and `EventConfiguration` (T004)
3. Developer C: US3 badge rendering (T024, T025) once US2's response shape is fixed
4. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to the spec's user stories (US1–US4)
- Each user story is independently completable and testable
- Frontend tests should fail before implementation (extend `rotation.service.spec.ts` first where practical)
- Backend verification is curl-based per `quickstart.md` (no PHP test framework exists)
- Commit after each task or logical group
- Stop at any checkpoint to validate the story independently
- Avoid: vague tasks, same-file conflicts, cross-story dependencies that break independence