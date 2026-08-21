# Phase 0 Research: Two-Group Mix Rotation Mode

**Date**: 2026-08-20 | **Source**: Codebase review (frontend Angular 18 + backend PHP 8.3) — no web research required

## Unknown 1: How does the existing generation contract flow, and where does a two-group mode fit?

- **Findings**: The backend exposes two REST endpoints under `backend/src/Controllers/`:
  - `POST /api/rotation/calculate-rounds` → `{ rounds, formula }` via `RotationCalculator::calculateOptimalRounds(participants, seatsPerTable)` (`CalculateRoundsController.php:39-47`).
  - `POST /api/rotation/generate` → `{ schedule, pairings_summary }`. The controller validates the body, builds an `EventConfiguration`, and dispatches to `RoundRobinAlgorithm` or `GreedyAlgorithm` based on `algorithm` (`GenerateRotationController.php:54-59`). `RotationCalculator::calculatePairings()` computes the summary from name-pair keys.
  - `Validator::oneOf($body['algorithm'], 'algorithm', ['round_robin', 'greedy'])` is the only gate on algorithm selection.
- **Decision**: Add a third algorithm value `two_group_mix` to the existing contract. The two existing endpoints are extended (not replaced) so both algorithms and the new mode share one request/response shape, per Constitution IV.
- **Rationale**: Reuses validation, `EventConfiguration`, response serialization, and the frontend's single `generate()` path; keeps the mode as a selectable option beside round-robin and greedy.
- **Alternatives considered**: A dedicated `/api/rotation/generate-mixed` endpoint — rejected: duplicates the controller/serialization plumbing and fragments the contract.

## Unknown 2: What extra request fields does the mode need, and how are participants identified?

- **Findings**: `EventConfiguration` carries `participant_names` (single flat list) plus `tables`, `seatsPerTable`, `participants`, `rounds`, `algorithm`, `seed`. `TableAssignment::toArray()` serializes only participant names (no ids) — the frontend derives identity from the first round's flattened assignments (`rotation.service.ts:133-138`). Names must be unique for the rename flow and for pair-key computation (`RotationCalculator` keys pairs by `"$a|$b"`).
- **Decision**: In two-group mode the participant set is provided as two lists, `group1_names` and `group2_names`, plus an optional `group_names` label pair. Total `participants` = count(group1) + count(group2). The backend concatenates `group1_names ++ group2_names` into the internal ordered name array (index order ⇒ group index 0 for group 1, 1 for group 2). Uniqueness is validated across the combined set (FR-012), consistent with the rename flow's uniqueness rule.
- **Rationale**: Two separate lists are the clarification-approved input (Q1 → Option A). Keeping the flat `participants` total preserves the existing capacity/range validators. Group membership is derivable from list membership, so no separate per-participant group flag is needed in the request.
- **Alternatives considered**: A single tagged list (`G1: Ana`) — rejected during clarification. A numeric-only split — rejected during clarification.

## Unknown 3: How does the response expose group membership so the UI can render tags?

- **Findings**: The schedule is an array of rounds of `{ table, participants: string[] }`. Both views (schedule table/cards and projection) iterate participant name strings; they have no group notion today. The rename flow rebuilds names by canonical index and must keep working.
- **Decision**: Extend the generate response with two optional fields when `algorithm == 'two_group_mix'`:
  - `group_membership`: object mapping each participant name → group index (`0`|`1`). Because names are unique (validated), the map is unambiguous.
  - `group_names`: the two display labels (`["Hombres", "Mujeres"]` or `["Grupo 1", "Grupo 2"]` when the organizer left them blank).
  The schedule's `assignments[].participants` stay plain strings (no shape change). The frontend derives a `groupByIndex: number[]` array aligned with its canonical `participantList` by looking each canonical name up in `group_membership` at generation time; the rename flow reuses this array by position (rename never reorders).
- **Rationale**: Keeps `RoundSchedule`/`TableAssignment` shapes intact (schedule, projection, and rename all keep working), while giving the UI everything needed for FR-013 badges. Aligning group membership to the canonical index array makes renames trivially group-preserving (FR-010).
- **Alternatives considered**: Embedding `{ name, group }` objects in assignments — rejected: would ripple through every consumer of `TableAssignment` and the rename relabel logic. A parallel `groups: number[]` array in first-round order — rejected: implicitly couples the client's canonical derivation to backend ordering.

## Unknown 4: How should the pairings summary report cross-group results?

- **Findings**: `PairingsSummary` has only `total_possible_pairs`, `achieved_unique_pairs`, `coverage_percent`. `RotationCalculator::calculatePairings(schedule, participantCount)` counts unique name-pairs.
- **Decision**: Extend `calculatePairings()` to accept an optional `groupOf: ?array` (name → group index). When present, it adds: `total_cross_group_pairs` (= a·b), `achieved_cross_group_pairs`, `cross_group_coverage_percent`, and `achieved_same_group_pairs` (existing three fields remain, preserving backward compatibility). The schedule view shows the existing pairings line plus a cross-group line in two-group mode (FR-008, US3).
- **Rationale**: Cross-group coverage is the mode's primary objective (FR-011/SC-007); reporting it separately lets the organizer verify mixing (SC-003). Keeping the old fields means non-group modes and the rename flow are untouched.
- **Alternatives considered**: Replacing the summary shape entirely — rejected: breaks the shared contract and existing UI.

## Unknown 5: What does the mixing algorithm guarantee, and how is it built?

- **Findings**: `GreedyAlgorithm` (the closest model) builds each round with (a) table-size computation, (b) a stochastic best-fit assignment driven by an interaction-history penalty, (c) local search swaps, and (d) optional `mt_srand` seeding for reproducibility. `RotationCalculator::calculateOptimalRounds` returns `ceil((N-1)/(k-1)) + 2` as a coverage buffer.
- **Decision**: A new self-contained `TwoGroupMixAlgorithm` (mirrors GreedyAlgorithm's structure — variable table sizes, history matrix, local search, optional seed) with two extra mechanisms:
  1. **Group-quota table composition**: for each round, compute each table's target number of group-1 seats `q_j`. When the group covers every table (`a ≥ activeTables`), every `q_j ≥ 1` and quotas are as even as possible (guarantees FR-004/SC-002). When a group is smaller than the table count, `q_j ∈ {0,1}` — the smaller group is spread one-per-table and any remaining tables are filled by the other group (FR-005). Group-2 quotas fill the remainder of each table up to its computed size.
  2. **Group-aware assignment**: participants are sorted by unique-partner count ascending (fewest-met first, same as today), then placed into the lowest-cost table that still has a quota slot for their group, where cost = exponential repeat penalty on `history` (cross-group repeats weighted higher than same-group, since cross-group coverage is the primary objective). Local search swaps that preserve per-table group quotas reduce cost further. Seeding via `mt_srand` matches the greedy precedent.
- **Rationale**: Reuses the proven greedy architecture and honors Constitution IV (a distinct selectable algorithm with the same contract). Quota-based composition makes SC-002 and FR-005 structural guarantees rather than best-effort heuristics.
- **Alternatives considered**: Modifying `GreedyAlgorithm` in place — rejected: would couple a generic algorithm to group semantics and risk regressions in the existing two algorithms. A pure round-robin/cyclic pairing for equal sizes — rejected: fragile for uneven groups and fewer-than-tables cases.

## Unknown 6: How should round auto-calculation target full cross-group coverage?

- **Findings**: The frontend calls `calculate-rounds` when tables/seats/participants change (`rotation-config-form.component.ts:206-211`). The existing formula targets full pair coverage with a +2 buffer.
- **Decision**: Add `calculateOptimalRoundsForGroups(int g1, int g2, int seatsPerTable): int` to `RotationCalculator`. With balanced tables each round seats about `ceil(k/2)` members of the *other* group at a participant's table, so the rounds needed for a group-1 member to meet all `g2` members is `ceil(g2 / ceil(k/2))`, and symmetrically `ceil(g1 / ceil(k/2))`; the mode's target is `max` of the two, plus the existing +2 coverage buffer, capped at 50 (SC-007). The `calculate-rounds` endpoint accepts optional `algorithm`, `group1_count`, `group2_count`; when `algorithm == 'two_group_mix'` it uses the group formula, otherwise the existing one (FR-011).
- **Rationale**: Matches the clarification answer (full cross-group coverage) and the existing "formula + buffer" convention; a single endpoint serves both modes.
- **Alternatives considered**: Frontend-only computation — rejected: puts algorithm policy in the SPA and duplicates the formula. Reusing the generic formula — rejected: ignores group sizes and under-delivers cross-group coverage.

## Unknown 7: Where do the group inputs live in the Angular setup flow, and what state changes?

- **Findings**: The wizard is a 3-step `MatStepper` (`rotation-config-form.component.ts`): step 1 (Mesas / Puestos / Participantes + algoritmo select), step 2 (rondas), step 3 (nombres textarea + generar). `FormState` holds `tables, seatsPerTable, participants, rounds, participantNames, algorithm`. `RotationService.generate()` builds `GenerateRotationRequest` and validates names-count match.
- **Decision**: Extend `FormState` with `group1Count`, `group2Count`, `group1Names`, `group2Names`, `groupName1`, `groupName2`. When `algorithm == 'two_group_mix'`:
  - Step 1 shows two count fields (Participantes grupo 1 / grupo 2) with the total shown read-only; `participants` is derived as the sum.
  - Step 3 shows two name textareas (one per group) and two optional group-name fields; empty textarea ⇒ generic labels for that group.
  - `autoCalculateRounds()` sends `group1_count`/`group2_count`; `generate()` builds `group1_names`/`group2_names`, validates per-group count matches (or empty ⇒ generic), total matches `participants`, and uniqueness across both lists combined (FR-003, FR-012).
  - Non-group modes keep the existing single-count/single-textarea behavior; group fields are ignored.
- **Rationale**: Mirrors the existing count-then-names pattern so the feature reuses validation habits; the es-CO labels and Material form fields keep brand compliance (003 localization glossary).
- **Alternatives considered**: Keeping one participants field and deriving group counts from the name lists — rejected: names are optional, so counts would be undefined for generic-label events. Prompting group input as a dialog after step 1 — rejected: splits a single configuration concern across two surfaces.

## Unknown 8: How are group tags rendered in schedule and projection?

- **Findings**: Schedule renders participants joined in a `MatTable` cell (desktop) and `MatCard` paragraphs (mobile) (`rotation-schedule.component.ts:66-84`); projection renders each participant as an `<li>` (`rotation-projection.component.ts:85-89`). Brand tokens include Terracotta `#a10229`, Teal `#00696d`, Ocre `#F6C143`.
- **Decision**: Render a small Material chip/badge (`<span class="group-badge">`) next to each name in all three surfaces using the group labels from `group_names`; group 1 uses Terracotta, group 2 uses Teal (brand tokens), text in Montserrat. Badge data comes from `rotation.groupByIndex()` keyed by canonical name. Generic labels get the same badges (FR-009). The pairings card additionally shows the cross-group line in two-group mode.
- **Rationale**: Satisfies FR-013/US3 and the clarification answer; color choice stays inside the constitution's brand palette; chips are lightweight and work on both desktop and mobile layouts.
- **Alternatives considered**: Colored avatar initials — rejected: heavier than needed and risks clashing with the existing name-only UI.

## Unknown 9: What are the test and verification points?

- **Findings**: Frontend tests run under Karma/Jasmine (`ng test`, ChromeHeadless); the only service spec is `rotation.service.spec.ts` (canonical list, rename, validation). The backend has no test framework (no `backend/tests`); verification today is via the quickstart curl/browser scenarios and `start.sh` (PHP built-in server on `:8080`, Angular on `:4200`).
- **Decision**: Extend `rotation.service.spec.ts` with two-group cases (request building, group membership derivation, cross-list duplicate rejection, group-count validation, rename preserving groups). Backend behavior is validated through the quickstart curl scenarios (generate + calculate-rounds with two-group payloads) and browser smoke scenarios. No new test framework is introduced.
- **Rationale**: Matches the project's existing test posture; keeps the feature's verification runnable with `ng test` plus manual API scenarios.
- **Alternatives considered**: Introducing a PHP test framework — rejected: out of scope for this feature and inconsistent with the current repo.

## Consolidated Decisions

1. Third algorithm value `two_group_mix` on the existing two endpoints; one shared JSON contract.
2. Request gains `group1_names`, `group2_names`, optional `group_names`; `participants` = combined count; combined-set uniqueness enforced (FR-012).
3. Response gains `group_membership` (name → 0|1) and `group_names`; schedule shape unchanged; client derives position-aligned `groupByIndex`.
4. Pairings summary gains cross-group fields (total/achieved/coverage + same-group achieved) while keeping the existing three.
5. New self-contained `TwoGroupMixAlgorithm` with group-quota table composition, history-penalty assignment (cross-group weighted), local search, and optional seed.
6. New `calculateOptimalRoundsForGroups` with `+2` buffer and 50 cap; `calculate-rounds` extended with optional `algorithm`/`group1_count`/`group2_count`.
7. Angular `FormState` gains two-group fields; config form shows two counts (step 1) and two name lists + optional group names (step 3) in two-group mode.
8. Group badges (Terracotta/Teal chips) rendered in schedule and projection; cross-group line added to the pairings card.
9. Frontend spec tests extended; backend verified via quickstart curl + browser scenarios.