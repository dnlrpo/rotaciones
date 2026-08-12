# POST /api/rotation/calculate-rounds

Calculates the optimal number of rounds required for every participant to meet
every other participant at least once.

## Request

```json
{
  "tables": 8,
  "seats_per_table": 4,
  "participants": 32
}
```

## Response (200)

```json
{
  "rounds": 7,
  "formula": "ceil((participants - 1) / (seats_per_table - 1))"
}
```

## Error Response (422)

```json
{
  "error": "VALIDATION_ERROR",
  "message": "Participants (40) exceeds total capacity (32 = 8 tables × 4 seats)."
}
```
