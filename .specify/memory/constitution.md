<!--
  Sync Impact Report
  ==================
  Version change: 0.0.0 → 1.0.0
  Modified principles: All — initial population from template placeholders
  Added sections: 5 Core Principles, "User Experience & Brand Design Standards",
                  "Data Privacy & Security Policies", Governance
  Removed sections: None
  Templates requiring updates:
    ✅ .specify/templates/plan-template.md — No update needed (generic, reads constitution dynamically)
    ✅ .specify/templates/spec-template.md — No update needed (generic)
    ✅ .specify/templates/tasks-template.md — No update needed (generic)
    ✅ .specify/templates/checklist-template.md — No update needed (generic)
  Follow-up TODOs: None — all placeholders resolved
-->

# Rotaciones Constitution

## Core Principles

### I. Angular SPA Frontend

Frontend MUST be built exclusively as an Angular SPA (v18+) using strict TypeScript
typing. All UI layouts, interactive components, forms, and data tables MUST leverage
Angular Material components. No other frontend framework or rendering engine is
permitted.

### II. PHP API-First Backend

Backend MUST use PHP 8.3+ with a lightweight API-first framework or vanilla
object-oriented PHP. All responses MUST be clean JSON. PHP MUST NOT render
server-side HTML under any circumstance.

### III. Decoupled REST Architecture

Angular frontend and PHP API MUST be completely separate deployable units. All
data exchange MUST occur over standard RESTful endpoints. Authentication MUST
use JWT or secure session cookies. Direct coupling or shared rendering contexts
are forbidden.

### IV. Algorithmic Flexibility

The PHP backend MUST expose two selectable algorithmic endpoints: one executing
a deterministic Round Robin loop, and one executing the Gale-Shapley (Stable
Marriage) algorithm based on user preference tables. Both endpoints MUST accept
and return identically structured JSON payloads.

### V. Dual-Database Abstraction

All database access MUST use PDO with parameterized queries exclusively. The
system MUST run identically on SQLite (local development) and MySQL (production).
No raw database-specific dialects, vendor functions, or platform-dependent SQL
constructs are permitted.

## User Experience & Brand Design Standards

The UI MUST embody the warmth of "Puebliando en la ciudad" and an Antioquian
"convite", breaking away from rigid corporate aesthetics through tactile, warm
visual elements. Refer to [DESIGN.md](./DESIGN.md) for official brand mappings.

### Color Tokens (Antioquia Vibrante)

Angular Material M3/M2 theming MUST map to these exact color tokens:
- **Primary** (Rojo Terracotta): #a10229
- **Secondary** (Azul Profundo/Teal): #00696d
- **Tertiary** (Amarillo Ocre/Mustard): #F6C143
- **Background** (Warm): #fff8f5
- **Surfaces** (Pure white): #ffffff

### Typography Rules

- **Courgette**: Main titles, wizard headers, and hero moments only. MUST NOT
  be used in body text or all-caps contexts.
- **Montserrat**: Body text, MatTable, MatCard, forms, and all UI controls.

### Angular Material Consistency

- **MatStepper**: Matching setup wizard
- **MatTable**: Desktop rotation schedules
- **MatProgressSpinner**: Calculation states (tinted Terracotta/Mustard)

### Responsive Mobile Optimization

Layout MUST pivot automatically: MatTable on desktop (>=1024px) transitions to
stacked, rounded MatCards (border-radius: 1rem) with soft terracotta-tinted
shadows (rgba(196, 39, 62, 0.08)) on mobile viewports (<1024px).

## Data Privacy & Security Policies

Participant matching matrixes and preference tables MUST be stored securely. The
PHP backend MUST provide a routine that truncates and securely wipes all
event-specific match data within 24 hours after an event concludes. Expired data
MUST be irrecoverable after deletion.

## Governance

This Constitution supersedes all ad-hoc practices. Amendments require (a)
documented rationale, (b) team approval, and (c) a migration plan when
applicable.

All feature specifications, implementation plans, and pull requests MUST verify
compliance with the principles herein. Complexity introduced beyond what the
principles prescribe MUST be justified in the Complexity Tracking section of the
corresponding plan.

**Version**: 1.0.0 | **Ratified**: 2026-07-24 | **Last Amended**: 2026-07-24
