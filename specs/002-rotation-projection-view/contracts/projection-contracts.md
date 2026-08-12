# Contracts: Rotation Projection View

**Date**: 2026-08-11 | UI-layer contracts for the projection feature (Angular)

This feature exposes no new HTTP endpoints and no data interchange formats —
the projection is a pure UI layer over the existing schedule payload
(`GenerateRotationResponse`) already produced by `POST /api/rotation/generate`.
Contracts below are the component/service interfaces the implementation must
satisfy. These are documented as *stable behavior contracts*: tests and
`quickstart.md` validation scenarios verify against them.

## Contract 1 — ProjectionService (state ownership)

Adopted by: `frontend/src/app/services/projection.service.ts`
(register: `providedIn: 'root'`, injects `RotationService`).

Public surface (all read via `computed`/`signal` getters):

| Member | Signature / Type | Behavior contract |
|--------|------------------|-------------------|
| `state` | `Signal<ProjectionState>` | Projection session state per `data-model.md` (active flag, round index, timer). |
| `countdown` | `Signal<CountdownView>` | `{ status, label, remainingMs, remainingLabel }` — display-ready values; `remainingLabel` formatted `MM:SS`. |
| `canLaunch` | `Computed<boolean>` | True only when `RotationService.scheduleData()` is non-null. |
| `launch()` | `(duration?: {minutes, seconds}, startAtRound?: number) => Promise<ProjResult>` | Sets duration (rejects `{seconds:0}` per FR-012), captures round index, starts native fullscreen when supported (called from a user gesture — fullscreen + audio unlock happen synchronously here), shows fallback overlay otherwise; leaves timer `idle` awaiting `start()`. |
| `start()` | `() => void` | Commits `endAt = now + durationMs`; status → `running`. |
| `pause()` | `() => void` | Freezes remaining; status → `paused`; stops alert loop if `ended`. |
| `resume()` | `() => void` | Re-anchors `endAt = now + frozenRemaining`; status → `running`. |
| `addTime(seconds)` / `removeTime(seconds)` | `(n: number) => void` | Adjusts duration/remaining while paused or running (FR-007); clamps at 0; runs immediately (SC-005). |
| `extend(seconds)` | `(n: number) => void` | From `ended`: stops alert, re-anchors end time, status → `running` (FR-008). |
| `nextRound()` / `prevRound()` | `() => void` | Moves `roundIndex` within bounds; **timer behavior unchanged while running** (per spec: navigation resets the countdown to the configured duration when started — reset is applied when the round's timer starts from `idle`, i.e., `start()` after navigation resets; an already-running timer keeps counting). |
| `stopRound()` | `() => void` | From any state → timer `idle` for current round (start re-arms with configured duration). |
| `exit()` | `() => void` | Clears active state, stops timers/audio, restores schedule view round index, saves no data. |
| `alertSink` | `Signal<{ playing: boolean, visual: boolean }>` | True when alert loop armed (FR-014); visual indicator mirrors `status === 'ended'`. |

Timer-accuracy contract (FR-011): while `running`, `remainingMs` MUST equal
`endAt − now` recomputed on each tick and on `visibilitychange`; a timer that
expired while hidden MUST transition to `ended` and arm the alert loop on the
next visibility change/bookkeeping tick (SC-002: expiry within 1 s of the
configured duration).

## Contract 2 — AlertSound (audio)

Adopted by: `frontend/src/app/services/alert-sound.service.ts`.

| Member | Contract |
|--------|----------|
| `unlock()` | Must be called synchronously from the gesture handler that calls `launch()`; creates `AudioContext` and `resume()`; tracks `state !== 'suspended'`. |
| `playAlert()` | Synthesized 2-tone chime (Web Audio API oscillators, ~1 s), plays if unlocked; silent no-op otherwise. |
| `startLoop()` | Arms the 5 s repeating alert (FR-014) until `stopLoop()`. |
| `stopLoop()` | Stops repetition (called by pause/extend/exit — FR-008). |
| `isUnlocked` | Signal; `false` ⇒ UI shows muted note and relies on the visual "TIME UP" indicator (FR-013, research #3). |

## Contract 3 — ProjectionViewComponent (UI)

Adopted by: `frontend/src/app/components/rotation-projection/rotation-projection.component.ts`
(standalone Angular Material component, selector `app-rotation-projection`).

| Concern | Contract |
|---------|----------|
| Host element | Fixed `inset: 0` layer at `z-index` ≥ 9999; native fullscreen binds when supported, CSS overlay otherwise (research #1). |
| Header | Round label in Courgette (`Ronda N de M`), countdown `MM:SS` prominently in teal, turning terracotta + flashing "TIME UP" banner when `status === 'ended'`. |
| Display | Desktop: `MatTable` per table (Table #, participants); large type (≥ 2rem content) for distance legibility; participant lists `text-overflow`-clipped with graceful scaling for long names. No mobile-pivot requirement inside projection (projector is desktop), but overlay fallback must fill any viewport. |
| Controls | Persistent control strip (e.g., bottom bar overlay, Montserrat, Material flat buttons + icons): pause/resume, −1 min, −10 s, +10 s, +1 min, extend available when `ended`, next/prev round, exit fullscreen. Controls remain clickable above all content. |
| Params | Reads `ProjectionService` state only; never receives schedule data via `@Input` (single source of truth = `RotationService`). |
| A11y/UX | All controls keyboard-operable (tab order, Enter/Space); `aria-live` on countdown for screen readers; alt text not required on icon-only buttons (tooltips provided). |

## Contract 4 — Integration with existing schedule view

Adopted by: `RotationScheduleComponent` (existing) + `RotationConfigFormComponent`.

- The schedule view gains a "Project / Projectar" button (Material raised, terracotta) rendered next to round navigation, enabled when a schedule exists and disabled while projection is active (single active projection — spec assumption).
- Launching projection initializes `roundIndex` from the schedule view's `currentRoundIndex` so the projected round matches what the organizer was viewing (continuity).
- When projection exits, the schedule view reflects the last projected round index.