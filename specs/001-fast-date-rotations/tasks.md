---

description: "Task list for Fast Date Rotations feature"
---

# Tasks: Fast Date Rotations

**Input**: Design documents from `specs/001-fast-date-rotations/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Not explicitly requested — test tasks omitted.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Web app**: `backend/src/`, `frontend/src/`

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [x] T001 Create project directory structure: `backend/` and `frontend/` with subdirectories per plan.md
- [x] T002 [P] Initialize Angular 18+ project in `frontend/` with TypeScript strict mode
- [x] T003 [P] Initialize PHP 8.3+ project with Composer in `backend/` (composer.json with autoload PSR-4)
- [x] T004 [P] Configure Angular Material M3 theme with brand tokens (primary #a10229, secondary #00696d, tertiary #F6C143, background #fff8f5, surfaces #ffffff) in `frontend/src/styles.scss`
- [x] T005 [P] Configure PHP code style and linting in `backend/.php-cs-fixer.dist.php`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T006 Setup PHP API routing and CORS middleware in `backend/src/Router.php`
- [x] T007 Implement PDO database abstraction layer in `backend/src/Services/Database.php` (SQLite for dev, MySQL for prod)
- [x] T008 Setup database schema and migrations in `backend/migrations/`
- [x] T009 ~~[P] Implement JWT authentication middleware in `backend/src/Services/AuthMiddleware.php`~~ — **removed**: spec.md explicitly states no authentication is required; middleware was dead code (never wired into the Router). `AuthMiddleware.php` deleted; `jwt_secret` removed from `backend/config/app.php`. See research.md Authentication section.
- [x] T010 Create Angular services module and HTTP client with interceptors in `frontend/src/app/services/api.service.ts`
- [x] T011 [P] Configure environment files (dev/prod) in `backend/config/` and `frontend/src/environments/`
- [x] T012 Implement input validation and error response utilities in `backend/src/Services/Validator.php`

**Checkpoint**: Foundation ready — user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Configure Event and Generate Rotation Schedule (Priority: P1) 🎯 MVP

**Goal**: Event organizer fills out the rotation form with tables, seats, and participant count; system auto-calculates optimal rounds; user adjusts rounds; system generates and displays a round-by-round schedule.

**Independent Test**: Enter 8 tables, 4 seats, 32 participants; confirm rounds field auto-populates; adjust rounds up/down; submit; verify schedule shows all 32 participants assigned to tables across all rounds.

### Implementation for User Story 1

- [x] T013 [P] [US1] Create EventConfiguration model in `backend/src/Models/EventConfiguration.php`
- [x] T014 [P] [US1] Create Participant model in `backend/src/Models/Participant.php`
- [x] T015 [P] [US1] Create Round model in `backend/src/Models/Round.php`
- [x] T016 [P] [US1] Create TableAssignment model in `backend/src/Models/TableAssignment.php`
- [x] T017 [US1] Implement RotationCalculator service with rounds formula in `backend/src/Services/Rotation/RotationCalculator.php`
- [x] T018 [US1] Implement RoundRobinAlgorithm service in `backend/src/Services/Algorithm/RoundRobinAlgorithm.php`
- [x] T019 [US1] Implement POST /api/rotation/calculate-rounds endpoint in `backend/src/Controllers/CalculateRoundsController.php`
- [x] T020 [US1] Implement POST /api/rotation/generate endpoint in `backend/src/Controllers/GenerateRotationController.php`
- [x] T021 [US1] Create RotationConfigFormComponent with MatStepper wizard in `frontend/src/app/components/rotation-config-form/`
- [x] T022 [US1] Implement RotationService in `frontend/src/app/services/rotation.service.ts` (API calls to calculate-rounds and generate)
- [x] T023 [US1] Wire auto-calculate rounds on form input change in `frontend/src/app/components/rotation-config-form/rotation-config-form.component.ts`
- [x] T024 [US1] Add form validation (positive integers, participants ≤ tables × seats) in `frontend/src/app/components/rotation-config-form/rotation-config-form.component.ts`
- [x] T025 [US1] Implement basic schedule display component in `frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts`
- [x] T026 [US1] Implement "start over" reset functionality in `frontend/src/app/components/rotation-config-form/rotation-config-form.component.ts`

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently

---

## Phase 4: User Story 2 - View and Understand the Rotation Schedule (Priority: P2)

**Goal**: Organizer can navigate rounds (select a round number to view), inspect all table assignments per round, and see a pairings summary showing achieved vs total possible unique participant pairs.

**Independent Test**: Generate a schedule for 32 participants; select round 3; verify table assignments display correctly; inspect pairings summary and confirm 100% coverage.

### Implementation for User Story 2

- [x] T027 [P] [US2] Create RotationSchedule model in `backend/src/Models/RotationSchedule.php`
- [x] T028 [P] [US2] Create PairingsSummary model in `backend/src/Models/PairingsSummary.php`
- [x] T029 [US2] Implement pairings calculation in `backend/src/Services/Rotation/RotationCalculator.php`
- [x] T030 [US2] Implement round navigation controls (MatStepper or increment/decrement) in `frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts`
- [x] T031 [US2] Implement pairings summary display (MatCard) in `frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts`
- [x] T032 [US2] Configure MatTable for desktop schedule view (>=1024px) in `frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts`
- [x] T033 [US2] Implement responsive mobile layout (<1024px) with stacked MatCards and terracotta shadows in `frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts`

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently

---

## Phase 5: User Story 3 - Optional Named Participants (Priority: P3)

**Goal**: Organizer can optionally provide participant names via a text field; names used in schedule display instead of generic identifiers; mismatch between name count and participant count triggers validation error.

**Independent Test**: Enter 4 participant names for a 4-participant event; generate schedule; verify names appear in schedule. Enter 3 names for a 4-participant event; verify validation error displays.

### Implementation for User Story 3

- [x] T034 [P] [US3] Add optional names textarea to RotationConfigFormComponent in `frontend/src/app/components/rotation-config-form/rotation-config-form.component.ts`
- [x] T035 [US3] Implement name count validation (names count must match participant count) in `frontend/src/app/services/rotation.service.ts`
- [x] T036 [US3] Pass participant_names in API request payload in `frontend/src/app/services/rotation.service.ts`
- [x] T037 [US3] Update schedule display to show participant names instead of generic IDs in `frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts`

**Checkpoint**: All user stories should now be independently functional

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [x] T038 [P] Configure Courgette and Montserrat font imports in `frontend/src/index.html`
- [x] T039 Apply Courgette to titles/wizard headers and Montserrat to body/controls in `frontend/src/styles.scss`
- [x] T040 Add MatProgressSpinner tinted in Terracotta/Mustard for calculation states in `frontend/src/app/components/rotation-config-form/rotation-config-form.component.html`
- [x] T041 Run validation scenarios from quickstart.md

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - User stories can proceed in parallel (if staffed)
  - Or sequentially in priority order (P1 → P2 → P3)
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) — No dependencies on other stories
- **User Story 2 (P2)**: Depends on US1 schedule display (T025) — requires schedule data to exist, but the pairings summary (T031) and responsive layout (T033) are independent additions
- **User Story 3 (P3)**: Modifies US1 form (T021) and US1 display (T025) — best done after US1 is stable, but could theoretically run in parallel if form component extension points are defined

### Within Each User Story

- Models before services
- Services before controllers
- Controllers before frontend integration
- Backend API before frontend display
- Story complete before moving to next priority

### Parallel Opportunities

- All Setup tasks marked [P] can run in parallel
- All Foundational tasks marked [P] can run in parallel (within Phase 2)
- Once Foundational phase completes, US1 tasks can begin
- US2 can start after US1 backend is complete (T017-T020)
- US3 can start after US1 form component (T021) is ready

---

## Parallel Example: User Story 1

```bash
# Launch all models for User Story 1 together:
Task: "T013 [P] [US1] Create EventConfiguration model"
Task: "T014 [P] [US1] Create Participant model"
Task: "T015 [P] [US1] Create Round model"
Task: "T016 [P] [US1] Create TableAssignment model"

# Launch backend services together (after models done):
Task: "T017 [US1] Implement RotationCalculator service"
Task: "T018 [US1] Implement RoundRobinAlgorithm service"

# Launch controllers together (after services done):
Task: "T019 [US1] CalculateRoundsController"
Task: "T020 [US1] GenerateRotationController"

# Launch frontend pieces together (after API ready):
Task: "T022 [US1] RotationService"
Task: "T023 [US1] Auto-calculate rounds"
Task: "T024 [US1] Form validation"
Task: "T025 [US1] Schedule display"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test User Story 1 independently
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo
4. Add User Story 3 → Test independently → Deploy/Demo
5. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: Phase 3 — User Story 1 (41 tasks)
   - Developer B: Phase 4 — User Story 2 (7 tasks, waits on US1 backend)
   - Developer C: Phase 5 — User Story 3 (4 tasks, waits on US1 form)
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
- Tests are not included in this task list — the feature spec did not request them
