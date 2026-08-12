# Data Model: Rotation Projection View

**Date**: 2026-08-11 | **Domain**: Client-side projection session state (Angular signals)

## Overview

The projection feature is **stateless server-side**: it consumes the already-generated
rotation schedule held in `RotationService` (`GenerateRotationResponse`) and stores
projection/timer state only in client memory. No database tables, no new API
endpoints, no persistence. All entities below are frontend state models.

## Entities

### ProjectionState (owned by `ProjectionService`)

Projection session singleton state.

| Field | Type | Range / Source | Notes |
|-------|------|----------------|-------|
| `isActive` | boolean | | Whether the projection view is displayed |
| `roundIndex` | number | `0..totalRounds-1` | Initialized from `RotationScheduleComponent.currentRoundIndex` when projection launches |
| `countdown` | CountdownTimer | | Nested timer state (below) |
| `useNativeFullscreen` | boolean | | Whether the browser fullscreen API is active vs CSS-overlay fallback |
| `lastDurationSec` | number | `1..86400` | Duration used at projection start; reapplied when navigating rounds (FR-009) |

### CountdownTimer

| Field | Type | Range | Notes |
|-------|------|-------|-------|
| `status` | CountdownStatus | `'idle' \| 'running' \| 'paused' \| 'ended'` | FR-005/FR-006/FR-008 states |
| `durationMs` | number | `1_000..86_400_000` | Configurable duration (minutes:seconds, FR-002/FR-012) |
| `endAt` | number | | **Target epoch (ms, `performance.now()`-based)**; remaining = `endAt − now`, never decrement (research #2) |
| `remainingBeforePauseMs` | number | | Frozen remaining time when paused |
| `remainingMs` | computed | `0..durationMs` | Display value: `endAt − now` while running, frozen value while paused/ended |
| `alertPlaying` | boolean | | True while in `ended` state and the repeating alert loop is armed (FR-014, stops on pause/extend/exit) |

**State transitions** (validated in tests):

```
idle ──start()──▶ running ──pause()──▶ paused ──resume()──▶ running
 running/ ──expiry──▶ ended ──extend(ms)──▶ running
 paused ──addTime(-)──▶ paused/remaining adjusted (FR-007)
 any ◀──exit()── idle (state reset, duration remembered)
```

**Validation rules** (from spec FR-012): start/extend require `durationMs > 0`;
input parsed as M:SS with seconds `0..59`; negative/zero rejected with message.

### ProjectionRound (derived, not stored)

Read-only projection of a single `RoundSchedule` for display:

- `roundNumber` (1-based label "Ronda N" / "Round N")
- `assignments`: existing `TableAssignment[] { table, participants[] }`
- Render size = largest participant-name list per table; layout scales/clips
  gracefully (spec edge case: long names, many seats).

## Relationships

- `ProjectionState 1──1 CountdownTimer` (composition; timer state is meaningless outside a session)
- `ProjectionState 1──0..N ProjectionRound` derived on demand from `RotationService.scheduleData()`
- `RotationService.scheduleData()` remains the single source of truth; projection never mutates the schedule (spec assumption).

## Lifecycle & cleanup

- Projection launch: read `scheduleData()` (must be `complete` state; otherwise the launch button is disabled), capture `currentRoundIndex`, reset timer to `idle` with remembered duration.
- Exit projection: clear `isActive`, stop timer, restore `RotationScheduleComponent` index to last displayed round; state for the current round's timer is preserved only for immediate re-launch (spec assumption).
- Guards: `visibilitychange` → recompute `remainingMs` from the clock and re-render; if expired while hidden, enter `ended` + start alert loop (research #2, FR-011).
- Destruction: cancel display interval + `requestAnimationFrame` loop + stop oscillator; no data to wipe (nothing persisted).