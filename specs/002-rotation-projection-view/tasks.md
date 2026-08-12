# Tasks: Rotation Projection View

**Input**: Design documents from `/specs/002-rotation-projection-view/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/ (all present)

**Tests**: Test tasks ARE included (TDD-style, spec-first) because the design
artifacts commit to them — data-model.md ("State transitions validated in
tests"), contracts/projection-contracts.md ("tests and quickstart.md validation
scenarios verify against them"), and quickstart.md Scenario D ("all existing and
new projection specs pass").

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Web app**: `frontend/src/` (feature is frontend-only; `backend/` untouched)
- New files: `frontend/src/app/models/`, `frontend/src/app/services/`, `frontend/src/app/components/rotation-projection/`
- Specs (Karma/Jasmine) are co-located: `*.spec.ts` next to their source file

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm baseline; feature requires no new dependencies, assets, or config

^- [X] T001 [P] Run baseline verification in frontend/ (`cd frontend && npm run lint && npm test`) and note the green result in the tasks log (no code changes)
^- [X] T002 [P] Confirm no config/assets changes needed: frontend/angular.json assets + styles remain as-is (sound is synthesized via Web Audio API per research.md #3 — no audio files to add)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared state types + timer state machine core that ALL user stories depend on (navigation resets per-round timers, adjustments mutate remaining time, expiry arms the alert)

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

^- [X] T003 Create shared projection types in frontend/src/app/models/projection.model.ts (CountdownStatus `'idle'|'running'|'paused'|'ended'`, CountdownTimer, ProjectionState, CountdownView — exact fields per data-model.md)
^- [X] T004 Implement ProjectionService timer core in frontend/src/app/services/projection.service.ts (singleton `providedIn: 'root'`, injects RotationService; signal state per data-model.md; timestamp-based remaining = `endAt − now` using performance.now(); M:SS validation rejecting zero/negative per FR-012; visibilitychange guard per FR-011/research.md #2; `canLaunch` computed from `scheduleData()`)

**Checkpoint**: Foundation ready — user story implementation can now begin

---

## Phase 3: User Story 1 - Project a Round in Full Screen with Countdown Timer (Priority: P1) 🎯 MVP

**Goal**: Launch a full-screen projection of the current round from the generated schedule, set a timer at start, and get sound + visual alerts when it expires.

**Independent Test**: Generate a schedule, click Project, confirm full screen, set `1:00`, observe the MM:SS countdown, and hear the repeating chime with the "TIME UP" banner at zero.

### Tests for User Story 1 (write FIRST — expect them to FAIL)

^- [X] T005 [P] [US1] Write Jasmine spec in frontend/src/app/services/projection.service.spec.ts covering: `canLaunch` gating, launch validation (FR-012), start→running with `endAt` anchored, expiry→`ended` within 1 s (SC-002), visibilitychange recompute (FR-011); expect failure until T004/T008 complete
^- [X] T006 [P] [US1] Write Jasmine spec in frontend/src/app/services/alert-sound.service.spec.ts covering: unlock gating (`isUnlocked`), chime synthesis call, loop arming + stop (FR-014, per Contract 2); expect failure until T007 complete

### Implementation for User Story 1

^- [X] T007 [P] [US1] Implement AlertSoundService in frontend/src/app/services/alert-sound.service.ts (Web Audio concatenated `OscillatorNode`+`GainNode` two-tone chime ~1 s; `unlock()` creates + resumes AudioContext; `startLoop()`/`stopLoop()` 5 s repetition per FR-014; `isUnlocked` signal with muted fallback per research.md #3/FR-013)
^- [X] T008 [US1] Integrate expiry→alert in frontend/src/app/services/projection.service.ts: on transition to `ended`, call `alertSound.startLoop()` + expose visual `ended` flag; stop loop on pause/extend/exit (FR-005, FR-008, FR-014) (depends on T007)
^- [X] T009 [US1] Add fullscreen handling to `launch()` in frontend/src/app/services/projection.service.ts: feature-detect `typeof el.requestFullscreen === 'function'` (research.md #1 — TS lib.dom quirk), call `requestFullscreen()` + `alertSound.unlock()` synchronously inside the user gesture, resolve/fallback to CSS fixed `inset: 0` overlay (z-index ≥ 9999) on rejection/absence; listen for `fullscreenchange`/`fullscreenerror` on `document` and re-apply fallback if force-exited
^- [X] T010 [US1] Implement ProjectionViewComponent in frontend/src/app/components/rotation-projection/rotation-projection.component.ts (standalone Material component, selector `app-rotation-projection`; host layer per Contract 3; header "Ronda N de M" in Courgette + large Teal `MM:SS` countdown; round tables rendered large-type (≥ 2rem content, graceful clipping for long names); flashing Terracotta "TIME UP" banner when `ended`; `aria-live` on countdown; tooltips on icon controls) (depends on T009)
^- [X] T011 [US1] Add duration setter (M:SS fields) + Start button to ProjectionViewComponent UI, wired to service `launch()`/`start()` (validation errors shown per FR-012)
^- [X] T012 [US1] Add "Project" button + launch wiring to frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts (enabled only when schedule exists and projection inactive; initializes round from `currentRoundIndex` per Contract 4)
^- [X] T013 [US1] Render the overlay: conditionally include `<app-rotation-projection>` in frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts when `projection.state().isActive` (single active projection — spec assumption) (depends on T010, T012)

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently (projection launches full screen, timer runs, alert fires)

---

## Phase 4: User Story 2 - Navigate Between Rounds During Projection (Priority: P2)

**Goal**: Move between rounds while in full screen; each round shows its own assignments and re-arms the countdown on start.

**Independent Test**: With a multi-round schedule projecting, press Next/Prev and confirm the display updates and the round label changes; start the timer on a new round and watch it use the configured duration.

### Tests for User Story 2 (write FIRST — expect them to FAIL)

^- [X] T014 [P] [US2] Write Jasmine spec in frontend/src/app/services/projection.service.spec.ts for navigation: `nextRound()`/`prevRound()` bounds at first/last round, `roundIndex` bounds, `stopRound()` reset semantics per Contract 1/FR-009; expect failure until T015 complete

### Implementation for User Story 2

^- [X] T015 [P] [US2] Add `nextRound()`/`prevRound()`/`stopRound()` to frontend/src/app/services/projection.service.ts (clamped index; timer → `idle` via `stopRound()`; `start()` after navigation re-arms with configured duration per FR-009; an already-running timer keeps counting)
^- [X] T016 [US2] Add Next/Prev chevron controls to the ProjectionViewComponent control strip (frontend/src/app/components/rotation-projection/rotation-projection.component.ts) bound to the service, disabled at schedule bounds (depends on T015)

**Checkpoint**: User Stories 1 AND 2 both work independently

---

## Phase 5: User Story 3 - Adjust the Countdown During Projection (Priority: P3)

**Goal**: Pause/resume the timer, add or remove time while paused or running, and extend after expiry — all without leaving full screen.

**Independent Test**: Start a timer, pause it, add `+1 min`, resume, let it hit zero, then Extend `+10 s` — the chime stops and the timer runs again from `0:10`.

### Tests for User Story 3 (write FIRST — expect them to FAIL)

^- [X] T017 [P] [US3] Write Jasmine spec in frontend/src/app/services/projection.service.spec.ts for adjustments: pause freezes remaining, resume re-anchors `endAt`, addTime/removeTime clamp at 0 and apply within 1 s (SC-005), extend from `ended` stops alert loop and resumes (FR-007, FR-008); expect failure until T018 complete

### Implementation for User Story 3

^- [X] T018 [US3] Implement `pause()`/`resume()`/`addTime()`/`removeTime()`/`extend()` in frontend/src/app/services/projection.service.ts per data-model.md state transitions; `ended`→`extend()` calls `alertSound.stopLoop()` (FR-008)
^- [X] T019 [US3] Add adjustment controls to the ProjectionViewComponent control strip (frontend/src/app/components/rotation-projection/rotation-projection.component.ts): Pause/Resume toggle, −10 s, −1 min, +10 s, +1 min, and Extend button visible only when `ended` (FR-007, FR-008); M:SS edit allowed while paused (depends on T018)

**Checkpoint**: All three user stories are independently functional

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Conformance, validation, and cross-cutting quality

^- [X] T020 [P] Run full frontend validation: `cd frontend && npm run lint && npm test` — fix any issues; confirm all projection specs pass (quickstart.md automated verification)
^- [X] T021 [P] Run backend regression: `cd backend && composer test` — confirm suite unaffected (no backend changes expected)
^- [X] T022 [P] Execute quickstart.md validation scenarios A–E manually against `php -S localhost:8080 -t public` + `npm start` (launch/fullscreen, timer adjust, navigation/exit, background accuracy, no-schedule/no-audio guards)
^- [X] T023 [P] Accessibility pass on ProjectionViewComponent: keyboard operability (tab/Enter/Space on all controls), `aria-live` countdown announcement, tooltips on icon-only buttons (Contract 3)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational completion (T003, T004)
  - US1 (Phase 3) → US2 (Phase 4) → US3 (Phase 5) sequentially by priority; US2 and US3 only touch service methods and the component control strip, so they can proceed in parallel with each other once US1 is stable
- **Polish (Phase 6)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Needs Foundational T003/T004 only; self-contained projection
- **User Story 2 (P2)**: Needs US1 stable (component host + control strip exist); navigation tasks only extend service + strip
- **User Story 3 (P3)**: Needs US1 stable (alert loop exists); adjustment tasks only extend service + strip

### Within Each User Story

- Tests (T005/T006, T014, T017) MUST be written and FAIL before implementation
- Types → service core → service integration → component → wiring
- Story complete before moving to the next priority

### Parallel Opportunities

- T001 and T002 (Setup) in parallel
- T005 and T006 (US1 specs) in parallel; T007 and T009 (US1 implementation, different files) in parallel
- T010/T011 and T012 are different files — T010 and T012 in parallel after T009
- T014 (US2 spec) can run while US1 implementation is in progress
- T017 (US3 spec) can run while US2 implementation is in progress
- T020–T023 (Polish) all parallel once stories are complete

---

## Parallel Example: User Story 1

```bash
# Launch both specs for User Story 1 together:
Task: "Write Jasmine spec in frontend/src/app/services/projection.service.spec.ts (T005)"
Task: "Write Jasmine spec in frontend/src/app/services/alert-sound.service.spec.ts (T006)"

# Launch independent implementation files together:
Task: "Implement AlertSoundService in frontend/src/app/services/alert-sound.service.ts (T007)"
Task: "Add fullscreen handling to launch() in frontend/src/app/services/projection.service.ts (T009)"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001–T002)
2. Complete Phase 2: Foundational (T003–T004 — CRITICAL, blocks everything)
3. Complete Phase 3: User Story 1 (T005–T013)
4. **STOP and VALIDATE**: quickstart.md Scenario A — full-screen projection with countdown and alert
5. Deploy/demo if ready

### Incremental Delivery

1. Setup + Foundational → Foundation ready
2. US1 (projection + timer + alert) → Test independently → Demo (MVP!)
3. US2 (round navigation) → Test independently → Demo
4. US3 (timer adjustments) → Test independently → Demo
5. Polish (Phase 6) → full validation + quickstart run-through

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Developer A: US1; Developer B: US2 (needs US1's component host stable); Developer C: US3 (needs US1's alert loop stable)
3. Stories integrate independently; US2/US3 only extend the same two files (service + control strip) — coordinate to avoid concurrent edits on frontend/src/app/services/projection.service.ts and rotation-projection.component.ts

---

## Notes

- [P] tasks = different files, no dependencies (T001/T002, T005/T006, T007/T009, T010/T012, T020–T023)
- [Story] label maps each task to its user story for traceability
- Same-file conflicts to avoid: projection.service.ts (T004 → T008 → T009 → T015 → T018 sequential) and rotation-projection.component.ts (T010 → T011 → T016 → T019 sequential) — never parallelize within the same file
- References for implementers: data-model.md (state machine/validation), contracts/projection-contracts.md (service + component contracts), research.md (browser API decisions), quickstart.md (end-to-end validation)
- Verify specs fail before implementing; commit after each task or logical group
- No backend or database work is required by this feature