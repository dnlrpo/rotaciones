# Phase 0 Research: Rotation Projection View

**Date**: 2026-08-11 | **Source**: Web research (MDN, Can I Use, WebKit bugs, Chrome autoplay docs) + codebase review

## Unknown 1: Full-screen projection display

- **Decision**: Use the browser Fullscreen API (`Element.requestFullscreen`, `document.fullscreenchange`) with a CSS-based fallback overlay when fullscreen is unavailable or rejected. Feature-detect (`typeof el.requestFullscreen === 'function'`) before calling, since TypeScript's lib.dom types it as always present but it is `undefined` at runtime on iOS Safari/iPhone.
- **Rationale**: Fullscreen is the native, best-supported mechanism on desktop/laptop browsers driving projectors (Chrome/Edge/Firefox/desktop Safari — ~96.5% global support, unprefixed). The projection is operated from a laptop in practice, so the CSS overlay is a safety net, not the main path.
- **Alternatives considered**:
  - CSS `position: fixed; inset: 0` overlay only — works everywhere but lacks native fullscreen semantics (no F11-equivalent clamping, keyboard focus issues).
  - `webkitRequestFullscreen` prefixes — unnecessary on modern browsers (Safari ≥ 16.4 is unprefixed).
- **Key constraints**: The request must happen inside a user-gesture handler (transient activation), or the promise rejects. On rejection/absence, apply the fallback overlay. Listen for `fullscreenerror`/`fullscreenchange` and re-apply the fallback if the browser force-exits fullscreen.

## Unknown 2: Countdown timer accuracy across tab backgrounding

- **Decision**: Timestamp-based countdown. Store the target end time once (`endAt = Date.now() + durationMs`); compute remaining from the clock on every tick and on `visibilitychange` → `visible`. Never decrement a counter.
- **Rationale**: Browsers throttle timers in hidden tabs (Chrome: 1×/s, intensive 1×/min after 5 min hidden + silent; Firefox: 1 s desktop / 15 min mobile; Safari: budget-based). Removing 1000 ms per tick accumulates drift and is catastrophically wrong after throttling; recomputing `endAt − now` is self-correcting, including across OS suspend. Additionally, the repeating 5 s alert keeps the tab "noisy" (sound within last 30 s), which exempts it from Chrome's intensive throttling — but the implementation must not rely on that alone.
- **Alternatives considered**: `setInterval` decrement (rejected: drift), Web Worker clock (`performance.now()` in a worker) — rejected: added complexity, unnecessary because the timestamp approach preserves accuracy even when timers are paused.
- **Key constraints**: Use `performance.now()` (monotonic) rather than wall-clock for pause/resume correctness; on becoming visible, force an immediate re-render so an expired timer starts its alert loop retroactively. UI tick for display can use a coarse interval (250 ms–1 s) plus `requestAnimationFrame` updates while visible (never decrement there either).

## Unknown 3: Sound alert without an audio asset

- **Decision**: Synthesize the alert with the Web Audio API (`OscillatorNode` + `GainNode` with short exponential fade, ~2 beeps per alert cycle), repeated every 5 s after expiry until the organizer pauses, extends, or exits. Create/resume the `AudioContext` synchronously inside the "start projection" click handler.
- **Rationale**: No audio asset to bundle or license; deterministic, short, pleasant two-tone chime fits the brand's warm tone. Autoplay policy: an `AudioContext` created outside a gesture starts `suspended` and `resume()` must be called synchronously in the gesture handler (sticky activation then unlocks the context permanently — later timer-driven `osc.start()` calls play normally). Chrome/Firefox/Safari all follow this model.
- **Alternatives considered**: Bundled MP3/WAV asset (rejected: asset management, licensing/attribution, and no behavior advantage); `HTMLAudioElement.play()` (works after activation but requires an asset).
- **Key constraints**: Check `ctx.state === 'suspended'` and gate on a successful `resume()`; if audio is blocked (failure/denial), show the visual "TIME UP" indicator as the fallback per spec FR-013. First expiry callback after a long-hidden silent tab may be delayed by the throttle quantum; the recompute-on-visible + immediate beep covers this.

## Dependency / integration knowledge (codebase review)

- Schedule data lives client-side: `RotationService.scheduleData()` (`GenerateRotationResponse { schedule: RoundSchedule[]; pairings_summary }` from `frontend/src/app/services/api.service.ts`). Projection needs **no backend changes** and **no new endpoints** — it consumes the already-generated schedule.
- Existing `RotationScheduleComponent` already holds `currentRoundIndex` (signal) and round navigation; the projection view should initialize its round from the same index for continuity.
- Frontend is Angular 18 standalone components + `signal()` state; Material modules imported per-component; no router in use (`AppComponent` renders the config form directly) — projection must be rendered as a conditional overlay/top-level component, not a routed page.
- Brand/UX tokens from `.specify/memory/DESIGN.md`: Terracotta `#a10229`, Teal `#00696d`, Mustard `#F6C143`, warm background `#fff8f5`, Courgette for titles, Montserrat for body/UI.

## Issues tracked for planning

- `fullscreenchange` listener should live on `document` (also handled for older WebKit elements is unnecessary for 2026 targets).
- A dedicated `ProjectionService` owns projection state (active flag, round index, countdown status, remaining time) so timer state survives exiting and relaunching projection (spec assumption: state preserved for current round when exiting) — implemented with signals, no persistence layer.