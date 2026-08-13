# Data Model: Edit Participant Names After Generation

## Entities

### Participant

A person in the rotation. Identity is established by position in the canonical
participant list (derived at generation time from the first round of the
schedule). Only the display name is mutable after generation.

| Field | Type | Required | Constraints | Description |
|-------|------|----------|-------------|-------------|
| `name` | string | yes | 1-60 chars after trim; unique (case-insensitive) within the event | Display name shown in schedule and projection |

**Validation rules** (applied on save in the edit dialog):
- Name MUST be non-empty after trimming.
- Name MUST NOT exceed 60 characters.
- Names MUST be unique within the event (case-insensitive comparison).
- Leading/trailing whitespace is trimmed on save.

### Participant List

The canonical ordered collection of all participants in the event, derived at
generation time by flattening the first round's assignments (tables sorted by
table number, participant arrays concatenated in order). Length equals the
participant count N. This order is the display/identity order shown in the edit
dialog.

### Rotation Schedule

The generated assignment of participants to tables per round. Each table
references participants by name. Renaming a participant updates every reference
across all rounds and tables without disturbing the seating structure.

| Field | Type | Description |
|-------|------|-------------|
| `schedule` | Round[] | All rounds with table assignments |
| `pairings_summary` | PairingsSummary | Coverage statistics (counts only — unchanged by rename) |

## Relabel Invariant

For any round, the assignments collectively contain every participant exactly
once. Flattening a round by (table number, array position) yields exactly N
entries. This invariant (guaranteed by both generation algorithms) is what
allows a canonical list to be derived and names to be relabeled without ids.

## Relabel Rule

On save, a `name → canonicalIndex` dictionary is built from the current
participant list. Each table's participant array is rebuilt by mapping each
name to its canonical index and substituting the new name for that index. Table
numbers, round membership, and per-round presence are preserved by
construction.

## State Transitions

```
[Schedule Displayed]
        ↓  (click "Editar nombres")
[Edit Dialog Open]  →  Cancel → [Schedule Displayed] (unchanged)
        ↓  (Save, valid)
[Relabeling]  →  [Schedule Displayed (new names)]
        ↓  (Save, invalid)
[Edit Dialog Open (errors shown)]  — schedule unchanged
```

After a successful rename, the configuration step's names field is updated to
the new names, so a subsequent regeneration continues to use them (FR-010).