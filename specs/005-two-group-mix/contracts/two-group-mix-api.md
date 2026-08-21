# Contract: Two-Group Mix API

**Feature**: Two-Group Mix Rotation Mode
**Scope**: Backend (PHP) ↔ Frontend (Angular) REST contract. Extends the two
existing rotation endpoints; no new routes are added.

## Endpoint 1 — POST /api/rotation/calculate-rounds

### Request

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `tables` | int | yes | 1–50 (unchanged) |
| `seats_per_table` | int | yes | 2–20 (unchanged) |
| `participants` | int | yes | 2–500 (unchanged) |
| `algorithm` | string | no | `round_robin` \| `greedy` \| `two_group_mix` (default `round_robin`) |
| `group1_count` | int | when `algorithm == two_group_mix` | Group 1 size, ≥ 1 |
| `group2_count` | int | when `algorithm == two_group_mix` | Group 2 size, ≥ 1 |

### Response

```json
{ "rounds": 8, "formula": "cross-group coverage (max(ceil(g2/ceil(k/2)), ceil(g1/ceil(k/2)))) + 2 buffer" }
```

- Two-group mode: `rounds` = `max(ceil(g2 / ceil(k/2)), ceil(g1 / ceil(k/2))) + 2`,
  capped at 50 (SC-007). `k = seats_per_table`.
- Non-group modes: unchanged `ceil((participants-1)/(k-1)) + 2`.
- When `algorithm == two_group_mix`, `group1_count + group2_count` MUST equal
  `participants`; otherwise the endpoint returns `422 VALIDATION_ERROR`.

## Endpoint 2 — POST /api/rotation/generate

### Request

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `tables`, `seats_per_table`, `participants`, `rounds` | int | yes | Existing ranges (unchanged) |
| `participant_names` | string[] | when not two_group_mix | Unchanged |
| `algorithm` | string | yes | `round_robin` \| `greedy` \| `two_group_mix` |
| `group1_names` | string[] | when `algorithm == two_group_mix` | Group 1 names; may be `[]` ⇒ generic labels |
| `group2_names` | string[] | when `algorithm == two_group_mix` | Group 2 names; may be `[]` ⇒ generic labels |
| `group_names` | string[2] | no | Optional display labels (≤ 20 chars each); defaults "Grupo 1"/"Grupo 2" |
| `seed` | int | no | Optional; honored by two_group_mix like greedy |

### Response

```json
{
  "schedule": [
    { "round": 1, "assignments": [ { "table": 1, "participants": ["Ana", "Luis"] } ] }
  ],
  "pairings_summary": {
    "total_possible_pairs": 496,
    "achieved_unique_pairs": 300,
    "coverage_percent": 60.5,
    "total_cross_group_pairs": 240,
    "achieved_cross_group_pairs": 200,
    "cross_group_coverage_percent": 83.3,
    "achieved_same_group_pairs": 100
  },
  "group_membership": { "Ana": 0, "Luis": 1 },
  "group_names": ["Hombres", "Mujeres"]
}
```

- `schedule` shape is identical to the existing contract (plain name strings).
- `group_membership` and `group_names` are present ONLY when
  `algorithm == two_group_mix`. The cross-group pairings fields are present ONLY
  in that mode; the three legacy summary fields are always present.
- `group_membership` maps every participant name (provided or generic) to its
  group index `0`|`1`. Names are unique by validation, so the map is total and
  unambiguous.

### Validation (server-side, two-group mode)

| Rule | Error behavior |
|------|----------------|
| `algorithm` not in allowed set | `422 VALIDATION_ERROR` |
| group1_names + group2_names count ≠ participants | `422 VALIDATION_ERROR` |
| any group has 0 names with count 0 (empty group) | `422 VALIDATION_ERROR` — both groups required (FR-003) |
| duplicate name across both lists (case-insensitive, after trim) | `422 VALIDATION_ERROR` — identifies the duplicate (FR-012) |
| participants > tables × seats_per_table | `422 VALIDATION_ERROR` (existing capacity rule) |
| group_names labels > 20 chars | `422 VALIDATION_ERROR` |

## Scheduling Guarantees (two_group_mix)

- **Every table has both groups** whenever each group's size ≥ active table
  count (FR-004 / SC-002) — enforced by group-quota table composition.
- **Uneven groups**: the smaller group is spread one-per-table across as many
  tables as it has members; remaining tables hold only the larger group
  (FR-005). Generation is never blocked for uneven sizes.
- **No drops**: every participant is assigned exactly one table per round
  (FR-006 / SC-004).
- **Repeats minimized**: cross-group pair repeats carry a higher penalty than
  same-group repeats, driving toward full cross-group coverage (FR-007).
- **Rounds target** full cross-group coverage within the mathematical limits of
  the table configuration (FR-011 / SC-007).

## Consistency with Rename

The rename flow is client-side and unchanged. Because identity is name-based and
`groupByIndex` is position-aligned, an edited name keeps its group membership
(FR-010). The pairings summary is not recomputed on rename (seating unchanged),
so cross-group counts stay consistent.

## References

- Entities and validation: [../data-model.md](../data-model.md)
- Algorithm approach and round formula: [../research.md](../research.md)
- Verification scenarios: [../quickstart.md](../quickstart.md)