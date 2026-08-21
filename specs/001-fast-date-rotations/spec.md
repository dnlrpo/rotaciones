# Feature Specification: Fast Date Rotations

**Feature Branch**: `001-fast-date-rotations`

**Created**: 2026-07-24

**Status**: Draft

**Input**: User description: "single web application to generate networking rotations 'Fast Date' type"

## Clarifications

### Session 2026-07-24

- Q: When participants exceed seats x tables, how should the system determine who sits out? → A: Do not allow — raise a validation error.
- Q: What specific goal should the auto-calculation target when computing the optimal number of rounds? → A: Full coverage — the minimum rounds needed for every participant to meet every other participant at least once.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Configure Event and Generate Rotation Schedule (Priority: P1)

An event organizer opens the application and fills out a form to set up a
networking rotation. They enter the number of tables, seats per table, and the
number of participants. The system calculates the optimal number of rounds and
displays it in the rounds field. The organizer may increase or decrease the
calculated round count. Upon confirmation, the system generates a complete
rotation schedule showing which participants sit at which table during each
round.

**Why this priority**: This is the core functionality of the application —
without it, no rotation can be generated and the product delivers no value.

**Independent Test**: Can be fully tested by entering valid event parameters,
confirming the rounds field is auto-populated, adjusting the round count, and
receiving a generated schedule. Delivers the complete primary workflow.

**Acceptance Scenarios**:

1. **Given** the form is loaded with empty fields, **When** the user enters
   valid values for tables, seats per table, and participants, **Then** the
   rounds field is auto-populated with the calculated optimal number.
2. **Given** the rounds field is auto-populated, **When** the user clicks the
   increment button, **Then** the round count increases by one.
3. **Given** the rounds field is auto-populated, **When** the user clicks the
   decrement button above the minimum viable rounds, **Then** the round count
   decreases by one.
4. **Given** the user has confirmed the event parameters, **When** they submit
   the form, **Then** a complete rotation schedule is displayed showing table
   assignments per round.
5. **Given** a rotation schedule has been generated, **When** the user views any
   round in the schedule, **Then** every participant is assigned to exactly one
   table.

---

### User Story 2 - View and Understand the Rotation Schedule (Priority: P2)

After generating the schedule, the organizer can view the complete rotation
across all rounds. The schedule clearly shows which participants interact in
each round and the total set of unique pairings achieved across the event.

**Why this priority**: The organizer needs confidence that the schedule
maximizes interaction before distributing it to participants.

**Independent Test**: Can be tested by generating a schedule and verifying the
display contains round-by-round table assignments. Delivers schedule visibility.

**Acceptance Scenarios**:

1. **Given** a schedule has been generated, **When** the organizer selects a
   round number, **Then** all tables and their assigned participants for that
   round are displayed.
2. **Given** a completed schedule, **When** the organizer inspects the pairings
   summary, **Then** the system shows how many unique pairs were achieved versus
   total possible pairs.

---

### User Story 3 - Optional Named Participants (Priority: P3)

The organizer can optionally provide participant names via a text field (one
name per line or comma-separated). When names are provided, the generated
schedule displays participant names instead of generic identifiers (e.g.,
"Participant 1"). When names are not provided, the system uses generic labels.

**Why this priority**: Named schedules are more useful for real events, but the
core rotation algorithm works without names.

**Independent Test**: Can be tested by providing names, generating a schedule,
and verifying the output uses the given names. Delivers personalized schedules.

**Acceptance Scenarios**:

1. **Given** the organizer has entered participant names in the optional text
   field, **When** the schedule is generated, **Then** each participant is
   identified by their provided name throughout the schedule.
2. **Given** the names field is left empty, **When** the schedule is generated,
   **Then** participants are labeled with sequential identifiers (e.g.,
   "Participant 1", "Participant 2").
3. **Given** the names field contains fewer entries than the participant count,
   **When** the schedule is generated, **Then** the system fills the remaining
   slots with sequential generic identifiers (e.g. `Participante N`) and produces
   a complete schedule.
4. **Given** the names field contains more entries than the participant count,
   **When** the form is submitted, **Then** the system displays a validation
   error and rejects the input.

### Edge Cases

- What happens when the number of participants exceeds seats x tables? The
  system MUST reject the input with a validation error — no participant may be
  excluded from any round.
- What happens when fewer participants than available seats? Some seats remain
  empty each round; the schedule should not assign empty seats.
- What happens with only 1 table or 1 seat per table? Pairings may be very
  limited; the system should still generate a valid schedule and clearly show
  the limitation.
- How does the system handle invalid inputs (negative numbers, zero, non-numeric
  characters)? Form validation must reject these with clear error messages.
- What happens if the user reduces rounds below the minimum needed for every
  participant to meet at least one other person? The system should allow it but
  warn the user that not all participants may interact.
- What happens if the user enters an extremely large number of participants
  (e.g., 1000+)? The system should provide feedback about processing time or
  set a reasonable upper bound.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a form with input fields for: number of
  tables, seats per table, number of participants, number of rounds, and an
  optional participant names text area.
- **FR-002**: System MUST auto-calculate and populate the rounds field with the
  minimum number of rounds required for every participant to meet every other
  participant at least once, given the table and seating constraints.
- **FR-003**: Users MUST be able to increase or decrease the calculated round
  count before generating the schedule.
- **FR-004**: System MUST validate that all numeric inputs are positive integers
  within a reasonable range.
- **FR-005**: System MUST generate a complete rotation schedule when the user
  confirms the event parameters, assigning participants to tables for each
  round.
- **FR-006**: System MUST assign every participant to exactly one table per
  round without duplication.
- **FR-007**: System MUST display the rotation schedule in a clear,
  round-by-round format showing table assignments.
- **FR-008**: When participant names are provided, the system MUST use those
  names in the schedule output; when names are absent, the system MUST use
  generic sequential identifiers.
- **FR-009**: System MUST allow the number of provided participant names to be
  fewer than the declared participant count, filling the rest with sequential
  generic identifiers; it MUST reject the input when the number of provided names
  exceeds the participant count.
- **FR-010**: System MUST allow the user to start over with a new configuration
  without refreshing the page.
- **FR-011**: System MUST validate that participants does not exceed tables ×
  seats per table and MUST reject the configuration with a clear error message
  if this constraint is violated.

### Key Entities *(include if feature involves data)*

- **Event Configuration**: The set of parameters defining a rotation event
  (tables, seats per table, participant count, rounds, optional participant
  names).
- **Participant**: An individual taking part in the event, identified either by
  a user-provided name or a system-assigned generic label.
- **Round**: A single rotation cycle in which participants are distributed
  across tables.
- **Table Assignment**: The mapping of a specific set of participants to a
  specific table during a specific round.
- **Rotation Schedule**: The complete collection of all round assignments for
  the event.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user with typical event parameters (e.g., 8 tables, 4 seats,
  32 participants) can complete the form and generate a schedule in under
  2 minutes on their first attempt.
- **SC-002**: The auto-calculated round count produces a schedule where 100% of
  possible unique participant pairs are achieved across all rounds (within the
  mathematical limits of the table and seating configuration).
- **SC-003**: The schedule is generated and displayed within 5 seconds of
  submission for events with up to 500 participants.

## Assumptions

- Users access the application via a modern web browser with JavaScript enabled.
- The event organizer is a single user — no multi-user or collaborative editing
  is required.
- Generated schedules are for reference/printing purposes only; no PDF export or
  email distribution is in scope for this feature.
- Participant names are optional and used only for display; no authentication,
  accounts, or persistent user profiles are required.
- The maximum number of participants is assumed to be 500; extremely large
  events are out of scope.
- The application is used for a single event at a time — no event history or
  saved configurations are needed.
