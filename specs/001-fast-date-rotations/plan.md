# Implementation Plan: Fast Date Rotations

**Branch**: `001-fast-date-rotations` | **Date**: 2026-07-24 | **Spec**: spec.md

**Input**: Feature specification from `specs/001-fast-date-rotations/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

A single-page web application that lets an event organizer configure a "Fast
Date" networking rotation — setting tables, seats, participants, and optionally
names — then generates a rotation schedule optimized so every participant meets
every other participant at least once. The organizer can adjust round counts
before generation.

## Technical Context

**Language/Version**: TypeScript 5.x (Angular 18+), PHP 8.3+

**Primary Dependencies**: Angular + Angular Material (frontend); lightweight
PHP API framework or vanilla OOP PHP (backend)

**Storage**: SQLite via PDO (development), MySQL via PDO (production)

**Testing**: Karma/Jasmine (frontend), PHPUnit (backend)

**Target Platform**: Modern web browsers — desktop (>=1024px) and mobile
(<1024px) with responsive layout pivot

**Project Type**: Web application — decoupled Angular SPA + PHP REST API

**Performance Goals**: Schedule generation within 5 seconds for up to 500
participants and 25 table-slots

**Constraints**: Participants must not exceed tables × seats per table; no
authentication (single-user ephemeral app per spec); no server-side HTML
rendering; PDO abstraction layer only (no raw DB dialects)

**Scale/Scope**: Single-user event organizer; up to 500 participants; up to 50
tables; ephemeral sessions with no persistent event history

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Compliance | Notes |
|-----------|------------|-------|
| I. Angular SPA Frontend | ✅ Compliant | Angular 18+ SPA with Material components for form, schedule display, and loading spinner |
| II. PHP API-First Backend | ✅ Compliant | JSON-only PHP 8.3+ API; no server-side HTML |
| III. Decoupled REST Architecture | ✅ Compliant | Separated Angular SPA ↔ PHP API with REST endpoints; auth not required per spec (single-user ephemeral app) |
| IV. Algorithmic Flexibility | ✅ Compliant | Rotation generation uses Round Robin endpoint; Gale-Shapley endpoint available for future preference-based matching |
| V. Dual-Database Abstraction | ✅ Compliant | PDO with SQLite/MySQL parity |
| Brand & UX Standards | ✅ Compliant | Material theme tokens, Courgette/Montserrat typography, responsive mobile pivot |
| Data Privacy | ✅ Compliant | Ephemeral session data; no persistent event storage required by spec |

**Gate result**: PASS — no violations. Complexity Tracking section is not
needed.

## Project Structure

### Documentation (this feature)

```text
specs/001-fast-date-rotations/
├── plan.md              # This file (/speckit.plan command output)
├── spec.md              # Feature specification
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 output (/speckit.tasks command)
```

### Source Code (repository root)

```text
backend/
├── src/
│   ├── Models/
│   ├── Services/
│   │   ├── Rotation/
│   │   └── Algorithm/
│   └── Controllers/
├── config/
├── migrations/
└── tests/

frontend/
├── src/
│   ├── app/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── models/
│   └── assets/
└── tests/
```

**Structure Decision**: Option 2 — Web application with decoupled `backend/`
(PHP API) and `frontend/` (Angular SPA), per Constitution Principle III.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

All gates pass. No complexity justification required.
