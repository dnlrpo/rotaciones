# Data Model: Fast Date Rotations

## Entities

### EventConfiguration

Input parameters defining a rotation event.

| Field | Type | Required | Constraints | Description |
|-------|------|----------|-------------|-------------|
| `tables` | int | yes | 1-50 | Number of tables available each round |
| `seats_per_table` | int | yes | 2-20 | Seats at each table |
| `participants` | int | yes | 2-500, ≤ tables × seats_per_table | Total number of participants |
| `rounds` | int | yes | 1-50 | Number of rotation rounds |
| `participant_names` | string[]? | no | length must equal participants | Optional participant names |

**Validation rules**:
- `participants ≤ tables × seats_per_table` → error if violated
- All numeric fields must be positive integers
- If `participant_names` provided, `len(participant_names) == participants`

### Participant

An individual in the rotation.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `id` | int | auto | 0-based index |
| `name` | string | auto | Provided name or generated "Participant N" |

### Round

A single rotation cycle.

| Field | Type | Description |
|-------|------|-------------|
| `round_number` | int | 1-based round index |
| `assignments` | TableAssignment[] | Table assignments for this round |

### TableAssignment

| Field | Type | Description |
|-------|------|-------------|
| `table_number` | int | 1-based table index |
| `participants` | Participant[] | Participants seated at this table (size ≤ seats_per_table) |

### RotationSchedule

The complete output.

| Field | Type | Description |
|-------|------|-------------|
| `rounds` | Round[] | All rounds with assignments |
| `pairings_summary` | PairingsSummary | Coverage statistics |

### PairingsSummary

| Field | Type | Description |
|-------|------|-------------|
| `total_possible_pairs` | int | N × (N-1) / 2 |
| `achieved_unique_pairs` | int | Distinct pairings achieved |
| `coverage_percent` | float | 0.0 - 100.0 |

### ApiError

| Field | Type | Description |
|-------|------|-------------|
| `error` | string | Machine-readable error code |
| `message` | string | Human-readable description |

## State Transitions

```
[Form Empty] → fill fields → [Configuration Ready]
       ↓                              ↓
  (auto-calculate)          (user adjusts rounds)
       ↓                              ↓
[Rounds Populated] ←──────────────────┘
       ↓
  (submit)
       ↓
[Calculating] → error → [Configuration Ready] (with error message)
       ↓
[Schedule Displayed] → start over → [Form Empty]
