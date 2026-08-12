# Implementation Plan: Rotation Projection View

**Branch**: `002-rotation-projection-view` | **Date**: 2026-08-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-rotation-projection-view/spec.md`

## Summary

A full-screen projection layer for the Fast Date rotations SPA: from an existing
generated rotation schedule, the organizer launches a projection view (native
browser fullscreen with a CSS-overlay fallback) that displays one round's table
assignments at a time on a projector. A countdown timer (minutes:seconds) is
configured at projection start, can be paused/resumed, have time added/removed,
and be extended after expiry; when it reaches zero the app plays a synthesized
Web Audio two-tone chime that repeats every ~5 s until the organizer acts, plus
a visual "TIME UP" banner. The timer is computed from a stored end timestamp so
it stays accurate even while the tab is hidden. The feature is entirely
frontend-side: it reuses the schedule payload already held in `RotationService`
and introduces no backend changes, no new endpoints, and no persistence.

## Technical Context

**Language/Version**: TypeScript 5.x (strict, Angular 18+); PHP 8.3+ (backend — unchanged)

**Primary Dependencies**: Angular + Angular Material 18 (frontend); existing
vanilla OOP PHP API backend (reused as-is); Web Audio API and Fullscreen API
(native browser, no libraries)

**Storage**: None — projection/timer state lives in Angular signals in memory;
no DB tables, no server persistence (Constitution V applies to existing data layer only)

**Testing**: Karma/Jasmine (frontend — `ng test`), `ng lint`; PHPUnit backend suite unchanged (`composer test`)

**Target Platform**: Modern desktop browsers driving a projector (Chrome/Edge/Firefox/desktop Safari); iOS iPhone fullscreen unsupported → CSS overlay fallback (research.md #1)

**Project Type**: Web application — Angular SPA client-side feature; REST API untouched

**Performance Goals**: Timer display updates in real time; countdown reaches zero within 1 s of configured duration even with a hidden tab (timestamp recomputation, FR-011/SC-002); alert begins within 1 s of expiry (SC-003); timer adjustments reflected within 1 s (SC-005)

**Constraints**: Fullscreen request must occur within a user gesture; `AudioContext` must be created/resumed synchronously in the start-click handler; no audio asset files (synthesized chime only); never decrement the countdown — derive remaining from `endAt − now`; single active projection session; no modifications to the existing schedule data; strict TypeScript typing

**Scale/Scope**: Single-user organizer; up to 50 rounds, 50 tables, 500
participants per rendered round; projection is a display-only layer

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Compliance | Notes |
|-----------|------------|-------|
| I. Angular SPA Frontend | ✅ Compliant | New standalone Angular components/services (ProjectionViewComponent, ProjectionService, AlertSoundService) using Material buttons/icons; signals for state |
| II. PHP API-First Backend | ✅ Compliant | Zero backend changes; projection consumes the already-generated schedule JSON in the SPA; no server-side HTML |
| III. Decoupled REST Architecture | ✅ Compliant | No new coupling; schedule payload flows through existing `ApiService`/`RotationService` only |
| IV. Algorithmic Flexibility | ✅ Compliant | Rotation algorithms untouched; projection is presentation-only |
| V. Dual-Database Abstraction | ✅ Compliant | No database access required by this feature (in-memory UI state); PDO/SQLite/MySQL layer unaffected |
| Brand & UX Standards | ✅ Compliant | Courgette for the round title/hero, Montserrat for controls and content; Terracotta `#a10229` countdown-warning/primary, Teal `#00696d` timer, Mustard `#F6C143` accents, warm background `#fff8f5`; Material control consistency; large-type projection legibility |
| Data Privacy | ✅ Compliant | Ephemeral client memory only; nothing persisted or transmitted |

**Gate result**: PASS — no violations. Complexity Tracking section is not
needed.

## Project Structure

### Documentation (this feature)

```text
specs/002-rotation-projection-view/
├── plan.md              # This file (/speckit.plan command output)
├── spec.md              # Feature specification
├── research.md          # Phase 0 output (browser API research)
├── data-model.md        # Phase 1 output (client state model)
├── quickstart.md        # Phase 1 output (validation guide)
├── contracts/
│   └── projection-contracts.md  # Phase 1 output (UI/service contracts)
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
frontend/src/
├── app/
│   ├── services/
│   │   ├── api.service.ts            # existing (unchanged)
│   │   ├── rotation.service.ts       # existing (unchanged)
│   │   ├── projection.service.ts     # NEW — projection session + countdown state machine
│   │   └── alert-sound.service.ts    # NEW — Web Audio chime + 5 s repeat loop
│   ├── components/
│   │   ├── rotation-config-form/     # existing (add Project launch wiring)
│   │   ├── rotation-schedule/        # existing (add Project button + bind exit round)
│   │   └── rotation-projection/      # NEW — fullscreen projection view
│   └── models/
│       └── projection.model.ts       # NEW — ProjectionState/CountdownTimer types
└── tests/                            # Jasmine specs co-located with components/services
```

**Structure Decision**: Extends the existing Option 2 web-app split — feature is
frontend-only; no backend directory changes. New services/models/components
follow the existing standalone-component + signal-service conventions in the
`frontend/src/app` tree.

## Phase 0 — Research (complete)

Browser API research consolidated in [research.md](research.md). Resolved:
fullscreen detection + CSS-overlay fallback; timestamp-based countdown with
`visibilitychange` recomputation; Web Audio synthesized chime unlocked in the
start-gesture handler. No remaining `NEEDS CLARIFICATION` items.

## Phase 1 — Design (complete)

- [data-model.md](data-model.md): `ProjectionState`/`CountdownTimer` state
  machine (idle → running → paused/ended, extend/exit transitions),
  validation rules (M:SS, positive duration), lifecycle guards.
- [contracts/projection-contracts.md](contracts/projection-contracts.md):
  stable `ProjectionService`, `AlertSoundService`, `ProjectionViewComponent`,
  and schedule-view integration contracts (FR-001..FR-014 mapping).
- [quickstart.md](quickstart.md): five manual validation scenarios (launch,
  timer adjustment, navigation/exit, background accuracy, guards) + automated
  `ng lint`/`ng test` commands mapped to SC-001..SC-005.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

All gates pass. No complexity justification required.