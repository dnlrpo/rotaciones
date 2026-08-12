# Research: Fast Date Rotations

## Technology Decisions

### Frontend Framework

**Decision**: Angular 18+ with Angular Material
**Rationale**: Constitution Principle I mandates Angular SPA + Angular Material
for all UI components.
**Alternatives considered**: React, Vue — excluded by constitution.

### Backend Framework

**Decision**: PHP 8.3+ lightweight API framework (Slim PHP or vanilla OOP)
**Rationale**: Constitution Principle II mandates JSON-only PHP API with no
server-side HTML. A micro-framework like Slim provides routing and middleware
without the overhead of a full MVC framework.
**Alternatives considered**: Laravel — heavier than needed for pure API; Symfony
— overly complex for this scope.

### Rotation Algorithm

**Decision**: Round Robin variant adapted for table-based seating
**Rationale**: The spec requires full pairwise coverage (every participant meets
every other participant at least once). A classic Round Robin with cyclic seat
rotation at each round achieves this when given sufficient rounds equal to
ceil((participants-1)/(seats_per_table-1)).
**Alternatives considered**: Gale-Shapley — available as separate endpoint per
Principle IV but requires preference data the organizer may not have; Random
pairing — cannot guarantee full coverage.

### Database Abstraction

**Decision**: PDO with SQLite (dev) / MySQL (prod)
**Rationale**: Constitution Principle V mandates PDO abstraction with identical
query execution across both environments.
**Alternatives considered**: Raw mysqli — excluded by constitution; Eloquent
(Laravel ORM) — constitution requires lightweight framework.

### Authentication

**Decision**: No authentication — API endpoints are publicly accessible
**Rationale**: Spec.md (`Assumptions`) explicitly states "no authentication,
accounts, or persistent user profiles are required"; events are single-user,
single-session with no persistent data.

### Frontend Testing

**Decision**: Jasmine + Karma (Angular standard toolchain)
**Rationale**: Angular's built-in testing framework; zero additional
configuration.

### Backend Testing

**Decision**: PHPUnit
**Rationale**: Industry standard for PHP testing; PDO abstraction makes
database testing straightforward with in-memory SQLite.

## Domain Research

### Round Calculation Formula

For N participants seated in groups of S at T tables (total capacity C = T × S):

- Each round, a participant meets (S-1) new people at their table
- To meet all (N-1) other participants, minimum rounds needed:
  `rounds_min = ceil((N - 1) / (S - 1))`
- The algorithm assigns table positions cyclically so each participant
  rotates through different table-mates each round
- When calculated rounds exceed a practical limit (e.g., >20), the system
  still displays the calculated value but the user may reduce it

### Maximum Input Bounds

- Participants: 2 to 500
- Tables: 1 to 50
- Seats per table: 2 to 20
- Rounds: 1 to 50 (user-adjustable after auto-calculation)
- Validation: participants must not exceed tables × seats

### Pairings Summary Metric

Success criteria SC-002 requires 100% of possible unique pairs within the
mathematical limits. The pairings summary displays:
- Total possible unique pairs: `N × (N - 1) / 2`
- Achieved unique pairs: count of distinct pairings across all rounds
- Coverage percentage

### State Management

The Angular frontend manages state via a service with BehaviorSubject:
- Form state → EventConfiguration
- Generation state → Idle | Calculating | Complete | Error
- Schedule state → generated schedule data or null
- On "start over": reset all state to initial values
- Schedule is held in-memory only (no localStorage or API persistence)
