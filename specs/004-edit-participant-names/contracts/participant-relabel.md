# Contract: Participant Relabel

**Feature**: Edit Participant Names After Generation
**Scope**: Client-side (Angular SPA) internal contract. No HTTP endpoints change.

## Purpose

Defines how participant identity is established after generation and how a
rename is applied so the schedule, projection, and configuration step stay
consistent without backend changes.

## Response Invariant (generation output)

- Each round's `assignments` collectively contain every participant **exactly
  once** (no participant is seated more than once per round; empty seats are not
  serialized).
- Flattening a round by (table number ascending, array position ascending)
  yields exactly N entries, where N is the participant count.

## Canonical Participant List

Derived once at generation success by flattening the **first round** of the
schedule per the invariant above. It is the identity/display order for the edit
dialog and the source of the `name → canonicalIndex` mapping.

## Rename Operation

Input: an ordered list of N candidate names (positions align with the canonical
list). Output: a relabeled schedule with identical seating structure.

1. Trim each candidate name.
2. Validate per rules below; on any failure, reject the save and leave the
   schedule unchanged.
3. Build `name → canonicalIndex` from the current canonical list.
4. Rebuild every round: for each table, map each participant name to its
   canonical index, then substitute `newNames[canonicalIndex]`.
5. Replace the schedule (keep `pairings_summary` unchanged), update the
   canonical list to the trimmed names, and write `names.join('\n')` back to the
   configuration step's names field.

## Validation Rules

| Rule | Error |
|------|-------|
| Name empty after trim | Rejected — "El nombre no puede estar vacío" |
| Name longer than 60 characters | Rejected — "El nombre no puede exceder 60 caracteres" |
| Duplicate names (case-insensitive, after trim) | Rejected — message identifies the duplicated name |
| Leading/trailing whitespace | Trimmed on save (never rejected) |

## Consistency Guarantees

- Every occurrence of a renamed participant updates across all rounds and both
  views (schedule + projection) — no mixed old/new names.
- Seating structure (table numbers, round membership) is unchanged by a rename.
- The pairings summary (counts only) is unaffected by a rename.
- Duplicate names introduced at generation time are flagged by the edit
  validation; the organizer must disambiguate before the first save, so an
  ambiguous relabel is never persisted.

## References

- Entities and validation: [../data-model.md](../data-model.md)
- Verification scenarios: [../quickstart.md](../quickstart.md)