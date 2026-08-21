# Data Model: Two-Group Mix Rotation Mode

## Entities

### Participant Group

One of two named categories into which every participant is classified. A
participant belongs to exactly one group via the list they appear in.

| Field | Type | Required | Constraints | Description |
|-------|------|----------|-------------|-------------|
| `index` | int | yes | `0` or `1` | Stable group identifier |
| `name` | string | yes | 1-60 chars after trim | Display label (e.g., "Hombres", "Inversionistas") |
| `participantNames` | string[] | no | empty ⇒ generic labels; combined with the other group's list MUST be unique (case-insensitive, after trim) | Participant names of this group |
| `count` | int | yes | ≥ 1; equals `count(participantNames)` when names provided | Number of participants in the group |

**Validation rules** (applied server-side at generation and client-side at
configuration):
- Each group MUST have at least one participant (FR-003).
- `count(group1) + count(group2)` MUST equal the event's `participants` total.
- When names are provided for a group, the number of names MUST equal that
  group's count (mirrors the existing `namesMatchCount` rule per list).
- A name MAY NOT appear more than once across both group lists combined
  (case-insensitive, after trimming) — FR-012.
- Group name labels are optional; defaults are "Grupo 1" / "Grupo 2" and MUST
  NOT exceed 20 characters.

### Event Configuration

The event parameters. In two-group mode it additionally carries the two groups
and their labels; `participants` equals the combined group count.

| Field | Type | Description |
|-------|------|-------------|
| `tables`, `seatsPerTable`, `rounds` | int | As today |
| `participants` | int | Total = group1.count + group2.count in two-group mode |
| `algorithm` | string | `round_robin` \| `greedy` \| `two_group_mix` |
| `group1`, `group2` | ParticipantGroup | The two groups (two-group mode only) |
| `seed` | int? | Optional reproducibility seed (greedy precedent) |

### Rotation Schedule

Unchanged shape: array of rounds of `{ table, participants: string[] }`.
Group membership is NOT embedded in assignments; it is carried alongside in the
response as a `name → groupIndex` map so every consumer (schedule, projection,
rename) stays on plain name strings.

| Field | Type | Description |
|-------|------|-------------|
| `schedule` | Round[] | As today |
| `group_membership` | map<string, int> | Participant name → group index (`0`\|`1`), two-group mode only |
| `group_names` | string[2] | Display labels for the two groups, two-group mode only |
| `pairings_summary` | PairingsSummary | See below |

### Pairings Summary

| Field | Type | Description |
|-------|------|-------------|
| `total_possible_pairs` | int | N·(N-1)/2 (unchanged) |
| `achieved_unique_pairs` | int | Unchanged |
| `coverage_percent` | float | Unchanged |
| `total_cross_group_pairs` | int | group1.count × group2.count (two-group mode only) |
| `achieved_cross_group_pairs` | int | Unique cross-group pairs achieved (two-group mode only) |
| `cross_group_coverage_percent` | float | achieved / total cross-group pairs (two-group mode only) |
| `achieved_same_group_pairs` | int | Unique same-group pairs achieved (two-group mode only) |

## Identity & Membership Invariant

Names are unique across the combined participant set (validated at generation
and preserved by the rename flow). Because identity is name-based and unique,
group membership is a pure `name → index` function with no ambiguity.

## Group-by-Index Alignment

At generation the Angular `RotationService` derives `groupByIndex: number[]`
(length N) aligned positionally with its canonical `participantList` by looking
each canonical name up in `group_membership`. The rename flow preserves both
arrays by position (rename never reorders participants), so edited names keep
their group (FR-010). Table assignments reference names; badge rendering maps a
name → canonical index → group index.

## State Transitions

```
[Config Form]  — selects two_group_mix → two counts (step 1) + two name lists & optional group names (step 3)
        ↓  generate() validations pass (group counts ≥ 1, total matches, combined names unique)
[Generation]  — backend computes schedule under group quotas
        ↓
[Schedule + Projection (group badges)]  — pairings card shows cross-group line
        ↓  (Editar nombres — rename)
[Relabel]  — names change by position; groupByIndex unchanged; badges follow new names
```

Any validation failure (empty group, total mismatch, duplicate across lists,
capacity) blocks generation with a clear es-CO message and no schedule is
produced (SC-006).

## References

- Cross-group coverage formula and algorithm approach: [research.md](./research.md)
- API request/response contract: [contracts/two-group-mix-api.md](./contracts/two-group-mix-api.md)
- Verification scenarios: [quickstart.md](./quickstart.md)