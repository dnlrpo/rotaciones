# POST /api/rotation/generate

Generates the full rotation schedule using the Round Robin algorithm (Principle
IV). Accepts either `participant_names` (custom labels) or generates generic
identifiers.

## Request

```json
{
  "tables": 8,
  "seats_per_table": 4,
  "participants": 32,
  "rounds": 7,
  "participant_names": ["Alice", "Bob", "Charlie", "Diana", "Eve", "Frank", "Grace", "Henry", "Ivy", "Jack", "Kate", "Leo", "Mia", "Noah", "Olivia", "Paul", "Quinn", "Rose", "Sam", "Tina", "Uma", "Vince", "Wendy", "Xander", "Yara", "Zack", "Amy", "Ben", "Cara", "Dave", "Elsa", "Finn"]
}
```

## Response (200)

```json
{
  "schedule": [
    {
      "round": 1,
      "assignments": [
        { "table": 1, "participants": ["Alice", "Bob", "Charlie", "Diana"] },
        { "table": 2, "participants": ["Eve", "Frank", "Grace", "Henry"] }
      ]
    }
  ],
  "pairings_summary": {
    "total_possible_pairs": 496,
    "achieved_unique_pairs": 496,
    "coverage_percent": 100.0
  }
}
```

## Behavior

- `participant_names` is optional. When omitted or empty, all participants are
  labeled with sequential generic identifiers (`Participante 1`, `Participante 2`, …).
- **Fewer** names than `participants` is allowed: the server fills the remaining
  slots with sequential generic identifiers, skipping any that collide with a
  provided name (e.g. `["Ana","Luis"]` for `participants: 4` yields
  `["Ana","Luis","Participante 1","Participante 2"]`).
- **More** names than `participants` is rejected with a `VALIDATION_ERROR` (422).

## Error Response (422)

```json
{
  "error": "VALIDATION_ERROR",
  "message": "participant_names count (33) exceeds participants (32)."
}
```

```json
{
  "error": "VALIDATION_ERROR",
  "message": "Participants (50) exceeds total capacity (32 = 8 tables × 4 seats)."
}
```
