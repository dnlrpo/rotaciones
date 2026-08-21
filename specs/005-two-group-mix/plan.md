# Implementation Plan: Two-Group Mix Rotation Mode

**Branch**: `005-two-group-mix` | **Date**: 2026-08-20 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/005-two-group-mix/spec.md`

## Summary

Add a third rotation mode, "mix two groups," beside the existing round-robin and
greedy algorithms. The organizer selects the mode, provides the two groups as
separate name lists (with optional group labels), and the system generates a
schedule in which every table is composed of both groups whenever sizes allow,
targeting full cross-group coverage across rounds. The API contract is extended
(not replaced): `/api/rotation/generate` and `/api/rotation/calculate-rounds`
accept `algorithm: "two_group_mix"` plus group lists/counts, and the response
carries `group_membership`, `group_names`, and a cross-group-aware
`pairings_summary`. The Angular SPA gains a two-group configuration flow, group
badges in the schedule and projection views (Terracotta/Teal brand tokens), and
a cross-group line in the pairings card. A new self-contained
`TwoGroupMixAlgorithm` enforces group-quota table composition and minimizes
cross-group repeats; the existing rename flow keeps group membership by
position.

## Technical Context

**Language/Version**: PHP 8.3+ (backend), TypeScript 5.x / Angular 18+ standalone
(frontend)

**Primary Dependencies**: Angular Material (MatStepper, MatSelect, MatFormField,
MatInput, MatCard, MatTable, MatDialog) — no new packages; PHP vanilla OOP /
built-in server (no new composer deps)

**Storage**: N/A — session-based, in-memory generation, no persistence (per
spec assumptions)

**Testing**: Frontend Karma/Jasmine (`ng test --watch=false
--browsers=ChromeHeadless`), extended `rotation.service.spec.ts`; backend
verified via quickstart curl scenarios against the PHP dev server (no PHP test
framework exists)

**Target Platform**: Modern web browsers — desktop (>=1024px) and mobile
(<1024px), Material responsive layout

**Project Type**: Web application — Angular SPA + PHP API (REST), frontend-only
+ backend service changes

**Performance Goals**: Schedule generated within 5s for events up to 500
participants (SC-005); cross-group round auto-calculation returns instantly
(FR-011)

**Constraints**: Combined participant names unique (FR-012); both groups ≥ 1
(FR-003); capacity rule unchanged (SC-006); es-CO labels per the 003 glossary;
badges use Terracotta `#a10229` / Teal `#00696d` tokens; Montserrat typography;
round count capped at 50

**Scale/Scope**: Up to 500 participants; two groups; single organizer;
session-based; schedule shape unchanged; group membership carried as a parallel
name→index map

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Compliance | Notes |
|-----------|------------|-------|
| I. Angular SPA Frontend | ✅ Compliant | Two-group config flow, group badges, cross-group summary line — all Angular Material standalone components |
| II. PHP API-First Backend | ✅ Compliant | Extends the two PHP controllers/services; clean JSON responses; no server-rendered HTML |
| III. Decoupled REST Architecture | ✅ Compliant | Same two REST endpoints, extended JSON contract; no shared rendering context |
| IV. Algorithmic Flexibility | ✅ Compliant | New third selectable algorithm (`two_group_mix`) with an identical request/response contract |
| V. Dual-Database Abstraction | ✅ Compliant | No database access — generation is in-memory and session-based |
| Brand & UX Standards | ✅ Compliant | es-CO labels; group badges in Terracotta/Teal brand tokens; Montserrat/Courgette respected; Material components throughout |
| Data Privacy | ✅ Compliant | No data stored or transmitted beyond the session; ephemeral state only |

**Gate result**: PASS — no violations. Complexity Tracking section is not
needed.

## Project Structure

### Documentation (this feature)

```text
specs/005-two-group-mix/
├── plan.md              # This file (/speckit.plan command output)
├── spec.md              # Feature specification
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/
│   └── two-group-mix-api.md  # Phase 1 output (/speckit.plan command)
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
backend/
├── src/
│   ├── Controllers/
│   │   ├── CalculateRoundsController.php    # MODIFY: group-aware rounds
│   │   └── GenerateRotationController.php   # MODIFY: two_group_mix validation + dispatch
│   ├── Models/
│   │   ├── EventConfiguration.php           # MODIFY: group1/group2, group names
│   │   └── PairingsSummary.php              # MODIFY: cross-group fields
│   └── Services/
│       ├── Algorithm/
│       │   └── TwoGroupMixAlgorithm.php     # NEW: group-quota mixing algorithm
│       ├── Rotation/
│       │   └── RotationCalculator.php       # MODIFY: calculateOptimalRoundsForGroups + cross-group pairings
│       └── Validator.php                    # MODIFY: group validators

frontend/
└── src/
    └── app/
        ├── components/
        │   ├── rotation-config-form/
        │   │   └── rotation-config-form.component.ts   # MODIFY: two-group stepper UI
        │   ├── rotation-schedule/
        │   │   └── rotation-schedule.component.ts      # MODIFY: group badges + cross-group line
        │   └── rotation-projection/
        │       └── rotation-projection.component.ts    # MODIFY: group badges
        └── services/
            ├── api.service.ts               # MODIFY: request/response types
            ├── rotation.service.ts          # MODIFY: FormState, generate, auto-calc, groupByIndex
            └── rotation.service.spec.ts     # MODIFY: two-group tests
```

**Structure Decision**: Both sides of the existing web application are extended
in place — no new modules, packages, or endpoints. The backend gains one new
algorithm class and extended validators/calculators; the frontend extends the
existing config form, schedule, projection, and rotation service. The schedule's
`RoundSchedule`/`TableAssignment` shapes are intentionally left unchanged so the
rename, projection, and existing algorithms are untouched.

## Phase 0 — Research

Key unknowns were resolved during codebase analysis; consolidated in
[research.md](research.md). The central findings:

1. The two existing endpoints and the `algorithm` `oneOf` validation are the
   single extension point for the new mode; no new routes are needed.
2. Group membership is best carried as a `name → groupIndex` map in the response
   so the schedule shape stays name-only and the rename flow keeps working.
3. A new self-contained `TwoGroupMixAlgorithm` (mirroring `GreedyAlgorithm`'s
   variable-table, history-penalty, local-search, seedable design) enforces the
   group-quota composition that guarantees "every table has both groups" when
   sizes allow, and spreads a smaller group otherwise.
4. Round auto-calculation gains `calculateOptimalRoundsForGroups` using
   `max(ceil(g2/ceil(k/2)), ceil(g1/ceil(k/2))) + 2` (capped 50) for full
   cross-group coverage.
5. The frontend derives a position-aligned `groupByIndex` array at generation
   from `group_membership`; rename preserves it by position, so group badges
   follow edited names.

## Phase 1 — Design

Design artifacts (output of `/speckit.plan`):

- **Data model**: [data-model.md](data-model.md) — Participant Group entity,
  Event Configuration extension, membership/identity invariants, group-by-index
  alignment rule.
- **API contract**: [contracts/two-group-mix-api.md](contracts/two-group-mix-api.md) —
  extended request/response for both endpoints, server-side validation table,
  scheduling guarantees.
- **Validation guide**: [quickstart.md](quickstart.md) — unit-test, curl, and
  browser scenarios covering balanced/uneven groups, rejections, auto-calc,
  badges, and rename-keeps-groups.

**Constitution re-check after design**: PASS — all principles remain compliant
(see Constitution Check above; no new violations introduced by the design).

## Phase 2 — Tasks

Deferred to `/speckit.tasks` (not created by `/speckit.plan`).

## References

- Feature specification: [spec.md](spec.md)
- Phase 0 research: [research.md](research.md)
- Data model: [data-model.md](data-model.md)
- API contract: [contracts/two-group-mix-api.md](contracts/two-group-mix-api.md)
- Validation guide: [quickstart.md](quickstart.md)