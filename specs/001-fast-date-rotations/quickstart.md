# Quickstart: Fast Date Rotations

## Prerequisites

- Node.js 20+ and npm
- PHP 8.3+ with SQLite and PDO extensions
- Angular CLI 18+ (`npm install -g @angular/cli`)
- Composer

## Setup

```bash
# Backend (PHP 8.3+ with SQLite and PDO extensions)
cd backend
composer install
php migrations/migrate.php

# Frontend (Node 20+, Angular CLI 18+)
cd ../frontend
npm install
```

## Run the App

```bash
# Backend API (port 8080)
cd backend
php -S localhost:8080 -t public

# Frontend dev server (port 4200, terminal 2)
cd frontend
npm start
```

Open `http://localhost:4200`.

## Validation Scenarios

### Scenario 1: Calculate Optimal Rounds

```bash
curl -X POST http://localhost:8080/api/rotation/calculate-rounds \
  -H 'Content-Type: application/json' \
  -d '{"tables": 8, "seats_per_table": 4, "participants": 32}'
```

**Expected**: Returns `{"rounds": 13}` (formula `ceil((participants - 1) /
(seats_per_table - 1))` + 2 round coverage buffer for the heuristic
scheduler).

### Scenario 2: Generate Rotation Schedule

```bash
curl -X POST http://localhost:8080/api/rotation/generate \
  -H 'Content-Type: application/json' \
  -d '{"tables": 8, "seats_per_table": 4, "participants": 32, "rounds": 13}'
```

**Expected**: Returns schedule with 13 rounds, each containing 8 table
assignments with 4 participants per table. All participants meet every other
participant at least once.

### Scenario 3: Validate Capacity Constraint

```bash
curl -X POST http://localhost:8080/api/rotation/generate \
  -H 'Content-Type: application/json' \
  -d '{"tables": 4, "seats_per_table": 4, "participants": 20, "rounds": 5}'
```

**Expected**: Returns 422 error — participants (20) exceeds capacity (16).

### Scenario 4: Frontend End-to-End

```bash
cd frontend
ng serve
```

Open `http://localhost:4200`:
1. Enter 8 tables, 4 seats, 32 participants
2. Confirm rounds field auto-populates with 13
3. Increase rounds to 8 using the increment control
4. Click generate
5. Verify schedule displays round-by-round table assignments
6. Click "start over" and confirm form resets

## Data Model Reference

See [data-model.md](./data-model.md) for entity definitions and validation rules.

## API Contracts

See [contracts/](./contracts/) for endpoint request/response schemas.

## Constitution Compliance

All validation scenarios above comply with the project constitution (Angular
SPA + PHP API, PDO database layer, Round Robin algorithm).
