# Phase 0 Research: Edit Participant Names After Generation

**Date**: 2026-08-13 | **Source**: Codebase review (frontend Angular + backend PHP) — no web research required

## Unknown 1: Is a backend change needed to support renaming participants after generation?

- **Answer: No.** The rename is a pure client-side display-label swap. The
  backend algorithms work on integer indices and resolve names only at
  `formatResult()` time (`RoundRobinAlgorithm.php:216-237`,
  `GreedyAlgorithm.php:749-763`); the generated structure is a fixed seating
  plan. Renaming only relabels existing output, so no endpoint, model, or
  algorithm change is required.
- **Decision**: Frontend-only implementation. No new API endpoints, no
  `participant_names` round-trips after generation.
- **Alternatives considered**: Returning participant ids in the API response
  (would make identity explicit). Rejected: violates the minimal-change
  principle and adds coupling for a label-only feature.

## Unknown 2: How can the frontend establish a stable participant identity when the response drops participant ids?

- **Findings**: `TableAssignment::toArray()` serializes only `$p->name`
  (`backend/src/Models/TableAssignment.php:14-19`). No ids reach the frontend.
  However, both algorithms seat every participant at exactly one table per
  round, so **each round's assignments collectively contain every participant
  exactly once**.
- **Decision**: Derive the canonical ordered participant list by flattening the
  first round's assignments (tables sorted by table number, participant arrays
  concatenated in order). The flattened list has exactly N entries — one per
  participant. Relabeling then uses a `name → canonicalIndex` dictionary to
  rebuild every round's tables with the new names. Seating structure (table
  numbers, round membership) is preserved by construction.
- **Rationale**: Works identically whether names were provided or generated as
  generic labels, requires no backend change, and the edit list order matches
  how participants appear in the schedule's first round.
- **Alternatives considered**:
  - Position/index anchoring from the generation request — rejected because the
    generic-label case would force the frontend to duplicate the backend's
    `'Participante N'` label convention (unnecessary coupling).
  - Re-deriving identity by numeric label suffix — rejected as fragile and
    equally coupled.

## Unknown 3: What happens to the pairings summary when names change?

- **Findings**: `PairingsSummary` (`backend/src/Models/PairingsSummary.php`)
  exposes only `total_possible_pairs`, `achieved_unique_pairs`,
  `coverage_percent` — three integers. The schedule view renders only these
  counts (`rotation-schedule.component.ts:19-27`). No participant names appear
  in the summary.
- **Decision**: The pairings summary is left completely untouched during
  rename. No recomputation or display change needed.
- **Rationale**: Seat assignments do not change, so the pair set is identical;
  the summary is display-only counts.

## Unknown 4: What uniqueness constraint does the rename flow need?

- **Findings**: The backend computes pair keys from name strings
  (`RotationCalculator::calculatePairings()`, `$key = "$a|$b"`), which assumes
  unique names. At generation, the frontend does NOT validate duplicates — it
  only validates that the names count matches the participant count.
- **Decision**: Enforce unique names in the edit flow (case-insensitive
  comparison after trimming). A save with duplicate names is rejected with an
  error identifying the duplicated name.
- **Rationale**: Aligns the rename flow with the de-facto contract the backend
  already relies on, and guarantees the `name → canonicalIndex` relabel
  dictionary is unambiguous for every state the organizer can save.
- **Alternatives considered**: Warning-but-allowing duplicates — rejected; it
  would make relabeling ambiguous and leave the schedule illegible.

## Unknown 5: Where does the edit surface live, and what presentation fits the app?

- **Decision**: A new Angular Material `MatDialog` opened from an "Editar
  nombres" button on the schedule view (next to "Proyectar"), rendering one
  `mat-form-field` per participant with per-field inline validation. Cancel
  discards; Save applies via `RotationService.rename()`.
- **Rationale**: The schedule view is where names are displayed; a Material
  dialog matches the app's Material component usage and keeps the schedule
  legible during editing. All labels are es-CO per the 003 localization
  glossary.
- **Alternatives considered**: Inline editable table cells — rejected as
  heavier and harder to validate on a MatTable with many participants.
