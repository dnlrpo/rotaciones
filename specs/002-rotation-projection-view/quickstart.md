# Quickstart: Rotation Projection View

**Date**: 2026-08-11 | End-to-end validation guide. Contracts and state details
live in [contracts/projection-contracts.md](contracts/projection-contracts.md)
and [data-model.md](data-model.md).

## Prerequisites

- PHP ≥ 8.3 backend (existing `backend/`) with `composer install` already run.
- Node/npm with Angular 18 frontend (`frontend/`) dependencies installed via `npm install`.
- Modern desktop browser (Chrome/Edge/Firefox/desktop Safari). Projection on a
  laptop driving a projector/second monitor.

## Setup commands

```bash
# 1. Backend API (terminal A)
cd backend
php -S localhost:8080 -t public

# 2. Frontend dev server (terminal B)
cd frontend
npm start        # ng serve → http://localhost:4200
```

## Validation scenarios

### Scenario A — Launch projection in full screen with countdown

1. Open `http://localhost:4200`. In the stepper: Tables `8`, Seats per table
   `4`, Participants `32` → Next (rounds auto-populate) → Next → **Generate Rotation**.
2. On the schedule, click the **Project** button (enabled next to round navigation).
   Grant fullscreen when prompted.
3. Set duration e.g. `1:00` and click **Start**.
4. **Expected**: view fills the screen, shows "Ronda 1 de N", table assignments
   with participant names, and a `MM:SS` countdown counting down in real time;
   every keyboard/click action (next round, pause) remains responsive.
5. When the countdown reaches `0:00`: a two-tone chime plays and a flashing
   "TIME UP" banner appears; the chime repeats every ~5 s until you Pause,
   Extend, or Exit.

### Scenario B — Adjust the timer mid-projection

1. With the timer running, click **Pause** → countdown freezes; note remaining
   time.
2. Click **+1 min** then **Resume** → timer counts down from the new value
   (change reflected within 1 s).
3. Let it hit zero; click **+10 s** → chime stops, timer runs again from `0:10`.
4. Try **Start** with `0:00` (or negative) on a fresh round → rejected with a
   "positive duration required" message; timer does not start.

### Scenario C — Round navigation and exit

1. While projecting, click **Next** a few times → display updates to each
   round's table assignments; you can return with **Prev**.
2. Click **Exit** → browser leaves fullscreen, the countdown stops, and the
   regular schedule view is restored showing the round you last projected.
3. Re-launch projection → previous round is preserved; starting the timer again
   uses the originally configured duration.

### Scenario D — Accuracy while the tab is backgrounded

1. Start the timer with `1:00`. Switch to another browser tab (projection tab
   hidden), wait ~10 s, switch back.
2. **Expected**: remaining time reflects the true elapsed time (no drift), i.e.,
   ≈ `0:50`. If the timer expired while hidden, the "TIME UP" state and chime
   loop appear immediately on return.

### Scenario E — No-schedule and no-audio guards

1. With no schedule generated (fresh session), no **Project** button is
   available.
2. Block audio in the browser (or a browser where unlock failed): the muted
   indicator appears and the visual "TIME UP" banner still shows at expiry.

## Automated verification

```bash
cd frontend && npm run lint   # ng lint — strict Angular/TS checks
cd frontend && npm test       # ng test (Karma/Jasmine) — service & component specs
cd backend && composer test   # phpunit (unchanged — no backend changes)
```

Expected: all existing and new projection specs pass (timer state machine,
accuracy contract, alert loop, validation, component rendering), linter clean,
backend suite green.

## Mapping to success criteria

| Criterion | Verified by |
|-----------|-------------|
| SC-001 launch full screen + set timer < 1 min | Scenario A (steps 1–3) |
| SC-002 expiry within 1 s incl. hidden tab | Scenario D |
| SC-003 chime within 1 s of zero | Scenario A step 5 |
| SC-004 all rounds reachable | Scenario C |
| SC-005 adjustments effective within 1 s | Scenario B |