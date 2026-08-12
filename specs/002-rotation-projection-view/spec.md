# Feature Specification: Rotation Projection View

**Feature Branch**: `002-rotation-projection-view`

**Created**: 2026-08-11

**Status**: Draft

**Input**: User description: "add a projection view to display each rotation in full screen and add a countdown timer, this timer should be set at the projection start but can be altered during the projection, when time ends it should play a sound alert"

## Clarifications

### Session 2026-08-11

- Q: Once the countdown ends, how should the sound alert behave? → A: Repeat the alert periodically (every ~5 seconds) until the organizer pauses, extends the time, or exits projection mode.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Project a Round in Full Screen with Countdown Timer (Priority: P1)

Once a rotation schedule has been generated, the organizer can launch a
projection mode to display the current round on a full screen — typically a
projector or large display — so participants can see which table to sit at. When
starting the projection, the organizer sets a countdown duration for the round.
The countdown runs continuously and, when it reaches zero, the application plays
a sound alert to signal the round is over.

**Why this priority**: This is the core purpose of the feature — a live,
full-screen display with a timed countdown is what makes the projection usable
during a real event.

**Independent Test**: Can be fully tested by generating a schedule, launching
projection mode, setting a countdown duration, and verifying the round is
displayed full screen with a visible running countdown that triggers a sound
alert when it ends. Delivers the complete projection workflow.

**Acceptance Scenarios**:

1. **Given** a rotation schedule exists, **When** the organizer activates
   projection mode, **Then** the current round's table assignments are displayed
   in full screen.
2. **Given** projection mode is active, **When** the organizer sets a countdown
   duration and starts it, **Then** a countdown timer is displayed and counts
   down continuously in real time.
3. **Given** the countdown is running, **When** it reaches zero, **Then** the
   application plays a sound alert audible to the organizer and participants.
4. **Given** a projection is displayed, **When** the organizer exits projection
   mode, **Then** the application returns to the regular schedule view and the
   countdown stops.

---

### User Story 2 - Navigate Between Rounds During Projection (Priority: P2)

During the live event, the organizer can move forward or backward between rounds
while staying in full screen. Each round shows its own table assignments, and
the countdown restarts with the duration configured at projection start.

**Why this priority**: Round-to-round navigation is essential for a multi-round
event; without it the projection is stuck on a single round.

**Independent Test**: Can be tested by launching projection on a schedule with
multiple rounds and switching between rounds in full screen, verifying the
display updates and the countdown resets per round. Delivers multi-round
projection support.

**Acceptance Scenarios**:

1. **Given** a projection with multiple rounds is active, **When** the organizer
   advances to the next round, **Then** the full-screen display updates to show
   the next round's table assignments.
2. **Given** a projection has been advanced past the first round, **When** the
   organizer returns to a previous round, **Then** the display shows that
   round's table assignments.
3. **Given** the organizer navigates to a new round, **When** the countdown
   starts or restarts, **Then** it uses the duration configured at projection
   start.

---

### User Story 3 - Adjust the Countdown During Projection (Priority: P3)

While the projection is running, the organizer can pause the countdown and
modify the remaining time — adding or removing minutes/seconds — without
leaving full screen. After the timer has ended, the organizer can also extend
time rather than being forced to end the round.

**Why this priority**: Round durations often change on the fly at live events;
this is valuable, but the fixed-timer flow already delivers the core value.

**Independent Test**: Can be tested by starting a projection with a running
countdown, pausing it, altering the remaining time, and resuming — verifying the
timer reflects the change. Delivers flexible timing control.

**Acceptance Scenarios**:

1. **Given** a countdown is running, **When** the organizer pauses it, **Then**
   the countdown stops counting and the remaining time is preserved.
2. **Given** a paused countdown, **When** the organizer adds or removes time,
   **Then** the displayed remaining time updates to the new value.
3. **Given** the timer has reached zero, **When** the organizer extends the
   time, **Then** the sound alert stops and the countdown resumes with the new
   duration.

### Edge Cases

- What happens when the countdown reaches zero on the final round? The sound
  alert still plays; the organizer decides whether to extend time or exit
  projection mode.
- How is the countdown affected if the organizer exits projection mode? The
  timer stops and its state is preserved so it can be resumed if projection is
  relaunched for the same round.
- What happens if the browser blocks the sound alert (e.g., no prior user
  interaction)? The alert must only be triggered from interactions started by
  the user, and a visual cue (e.g., flashing "TIME UP" indicator) must be shown
  as a fallback.
- What happens when the countdown is running and the browser tab loses focus?
  The timer must remain accurate on return — the countdown must be computed from
  elapsed real time, not a frozen counter.
- What happens if the organizer sets an invalid duration (zero or negative)?
  The system must reject it and require a positive duration to start.
- How does the display behave with very large tables or participant names?
  The full-screen layout must remain legible, truncating or scaling gracefully
  when a table has many participants.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a projection mode, launchable from a generated
  rotation schedule, that displays the current round's table assignments in
  full screen.
- **FR-002**: System MUST allow the organizer to set a countdown duration (in
  minutes and seconds) when starting the projection and before starting the
  timer for each round.
- **FR-003**: System MUST display a continuously updating countdown timer while
  projection is active, visible in full screen.
- **FR-004**: System MUST play a sound alert when the countdown reaches zero.
- **FR-005**: System MUST stop the countdown at zero and keep displaying the
  round until the organizer takes an action.
- **FR-006**: System MUST allow the organizer to pause and resume the countdown
  during projection.
- **FR-007**: System MUST allow the organizer to add or remove time from the
  countdown while paused and while running, during projection.
- **FR-008**: System MUST allow the organizer to extend time after the countdown
  has ended, stopping the sound alert and resuming the countdown.
- **FR-009**: System MUST allow the organizer to navigate to the next or
  previous round while in full screen; navigating to a round resets the
  countdown to the configured duration.
- **FR-010**: System MUST allow the organizer to exit projection mode and return
  to the regular schedule view, stopping the countdown.
- **FR-011**: System MUST compute the countdown from real elapsed time so it
  remains accurate even if the display is hidden, the tab loses focus, or the
  device sleeps briefly.
- **FR-012**: System MUST reject durations of zero or negative value with a
  clear message.
- **FR-013**: System MUST provide a visual alert (e.g., a prominent "time's up"
  indicator) in addition to the sound alert when the countdown ends.
- **FR-014**: System MUST repeat the sound alert approximately every 5 seconds
  after the countdown reaches zero, continuing until the organizer pauses,
  extends the time, or exits projection mode.

### Key Entities *(include if feature involves data)*

- **Projection Session**: The active full-screen state of the application,
  holding the currently displayed round and the countdown configuration.
- **Countdown**: The timer state — configured duration, remaining time, running
  or paused status, and whether it has reached zero.
- **Round**: An existing rotation cycle displayed in the projection, with its
  table assignments.
- **Table Assignment**: An existing mapping of participants to a table within a
  round, rendered in the projection.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An organizer can launch projection mode, set a countdown duration,
  and have the round displayed full screen in under 1 minute on their first
  attempt.
- **SC-002**: The countdown reaches zero within 1 second of the configured
  duration elapsing, including when the browser tab was not in focus during part
  of the countdown.
- **SC-003**: The sound alert begins within 1 second of the countdown reaching
  zero.
- **SC-004**: 100% of rounds in a generated schedule can be displayed in
  projection mode and navigated to.
- **SC-005**: Timer adjustments (pause, resume, add/remove time, extend) take
  effect immediately — reflected in the displayed countdown within 1 second.

## Assumptions

- The organizer operates the projection from a device connected to a projector
  or large display in a modern web browser that supports full-screen mode.
- Round durations typically range from a few minutes to about an hour; the
  duration is configured per projection session, not per round.
- The sound alert is a bundled audio asset played by the browser; no external
  streaming or network connection is required to play it.
- The organizer keeps control of the projection (navigating rounds and
  adjusting the timer); participants only view the screen.
- Projection mode is a display feature — it does not modify the generated
  schedule or the event configuration.
- Only one projection session is active at a time; resuming a previous
  projection session is out of scope beyond preserving the timer state for the
  current round when exiting.
