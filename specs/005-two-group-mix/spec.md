# Feature Specification: Two-Group Mix Rotation Mode

**Feature Branch**: `005-two-group-mix`

**Created**: 2026-08-20

**Status**: Draft

**Input**: User description: "add a new rotation mode to mix 2 groups, like men with women or investors with entrepenours, etc"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Configure an Event with Two Participant Groups (Priority: P1)

An event organizer wants a networking rotation where people from two distinct
groups interact — for example men with women, or investors with entrepreneurs.
They choose the new "mix two groups" rotation mode and provide the participants
of each group (e.g., the men's names and the women's names). The system accepts
the configuration, checks both groups are valid, and is ready to generate.

**Why this priority**: This is the entry point of the feature — without group
setup, no two-group schedule can be produced.

**Independent Test**: Can be fully tested by selecting the mix-two-groups mode,
entering two groups of participants, and confirming the system accepts the
configuration and proceeds to generation. Delivers the complete setup flow.

**Acceptance Scenarios**:

1. **Given** the event configuration form, **When** the organizer selects the
   "mix two groups" rotation mode, **Then** the form presents two group inputs
   (one for each group).
2. **Given** both group inputs contain at least one participant, **When** the
   organizer proceeds, **Then** the configuration is accepted and the event is
   ready to generate.
3. **Given** one of the two groups is empty, **When** the organizer tries to
   proceed, **Then** a clear validation error is shown and generation is blocked.

---

### User Story 2 - Generate a Schedule That Mixes Both Groups (Priority: P1)

After configuring both groups, the organizer generates the rotation. The
resulting schedule places members of both groups together at each table
whenever the group sizes allow — so investors sit with entrepreneurs and men
sit with women. Across rounds, participants rotate as usual so they meet a
variety of people from the other group while repeats are minimized.

**Why this priority**: This is the core value of the feature — a schedule that
produces the intended cross-group mixing.

**Independent Test**: Can be fully tested by entering two balanced groups,
generating the schedule, and verifying every table in every round contains
members of both groups and that no participant sits at more than one table per
round. Delivers the complete mixing schedule.

**Acceptance Scenarios**:

1. **Given** two groups whose sizes can cover every table, **When** the
   schedule is generated, **Then** every table in every round contains at least
   one member of each group.
2. **Given** any valid configuration, **When** the schedule is generated,
   **Then** each participant is assigned to exactly one table per round and no
   participant is left out.
3. **Given** the schedule spans multiple rounds, **When** any participant is
   examined across rounds, **Then** they sit with different people from the
   other group rather than the same people each round, to the extent the
   configuration allows.

---

### User Story 3 - Understand Cross-Group Results (Priority: P2)

After generation, the organizer wants to confirm the mixing worked. The pairings
summary shows how the interaction was distributed: how many pairings happened
between the two groups (the intended outcome) versus within the same group.

**Why this priority**: Gives the organizer confidence that the event achieved
its goal and helps them judge the schedule before distributing it.

**Independent Test**: Can be tested by generating a two-group schedule and
verifying the summary reports cross-group pairings separately from same-group
pairings. Delivers result visibility.

**Acceptance Scenarios**:

1. **Given** a two-group schedule has been generated, **When** the organizer
   views the pairings summary, **Then** the number of cross-group pairings is
   reported separately from same-group pairings.
2. **Given** a balanced two-group configuration, **When** the organizer inspects
   the summary, **Then** the cross-group pairings make up the clear majority of
   all pairings.
3. **Given** a two-group schedule is displayed, **When** the organizer views the
   schedule or projection, **Then** each participant shows a group tag/badge
   indicating which of the two groups they belong to.

---

### User Story 4 - Use Generic Participants in Both Groups (Priority: P3)

The organizer does not provide names, only the participant counts for each
group. The system still generates a mixed schedule using generic labels that
make each participant's group clear.

**Why this priority**: Preserves the existing "names optional" behavior, but
grouped schedules are less critical than named ones.

**Independent Test**: Can be tested by entering only group counts with no names,
generating a schedule, and verifying generic labels indicate each participant's
group. Delivers the grouped generic flow.

**Acceptance Scenarios**:

1. **Given** the organizer provides only counts for the two groups, **When** the
   schedule is generated, **Then** participants are labeled generically and each
   label indicates its group.
2. **Given** named participants in both groups, **When** a name is later edited
   through the existing rename flow, **Then** the participant keeps their group
   membership and every renamed occurrence updates as today.

### Edge Cases

- What happens when one group is smaller than the number of tables? The smaller
  group cannot reach every table; those tables hold only members of the larger
  group, and this is allowed rather than blocking generation.
- What happens when group sizes are uneven (e.g., 12 men and 8 women)? Tables
  are balanced as evenly as the counts allow — the smaller group is spread
  across tables rather than concentrated on a few.
- What happens when one group is empty? The configuration is rejected with a
  clear error; an event needs both groups to mix.
- What happens when the same name is entered in both groups? The configuration
  is rejected with a clear error identifying the duplicate; a participant's
  name must be unique across both lists combined.
- What happens if only one table or very few seats are configured? The system
  still generates a valid schedule; mixing is limited by the table structure and
  the schedule simply reflects that.
- What happens when participants exceed table capacity? The existing capacity
  validation rejects the configuration, unchanged by this mode.
- What happens when a participant's name is edited after generation? Their group
  membership is preserved and the new name appears everywhere as today.
- What happens when the organizer switches modes after filling group data? The
  form behaves as today per mode; switching back preserves the entered group
  data where sensible.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST offer a new rotation mode, "mix two groups,"
  selectable alongside the existing rotation algorithms.
- **FR-002**: In the mix-two-groups mode, the organizer MUST be able to specify
  the participants of each of the two groups using two separate name lists (one
  per group), with every participant belonging to exactly one group.
- **FR-003**: The system MUST require at least one participant in each group and
  MUST reject the configuration with a clear error when either group is empty.
- **FR-004**: The system MUST generate a schedule in which every table contains
  members of both groups whenever the group sizes allow every table to be
  covered by both groups.
- **FR-005**: When group sizes do not allow every table to host both groups, the
  system MUST balance tables as evenly as the counts permit, spreading the
  smaller group across tables instead of concentrating it.
- **FR-006**: The schedule MUST assign every participant to exactly one table
  per round, with no participant left out, consistent with the existing
  capacity rules.
- **FR-007**: Across rounds, the system MUST vary each participant's table mates
  from the other group, minimizing repeats to the extent the configuration
  allows.
- **FR-008**: The pairings summary MUST report cross-group pairings separately
  from same-group pairings.
- **FR-009**: The system MUST support generic participants (no names provided) in
  this mode, labeling participants so their group is identifiable.
- **FR-010**: The existing rename flow MUST preserve a participant's group
  membership when names are edited after generation.
- **FR-011**: The existing rounds auto-calculation MUST continue to work for
  configurations created in this mode, targeting full cross-group coverage —
  the minimum rounds needed for every participant to meet every participant in
  the other group at least once (within the limits of the table configuration).
- **FR-012**: The system MUST reject a configuration where the same participant
  name appears more than once across both group lists combined, showing a clear
  error that identifies the duplicate and blocking generation.
- **FR-013**: The schedule and projection views MUST show a small group tag or
  badge next to each participant indicating their group.

### Key Entities *(include if feature involves data)*

- **Participant Group**: One of two named categories into which every
  participant is classified (e.g., "Hombres"/"Mujeres" or "Inversionistas"/
  "Emprendedores"). A participant belongs to exactly one group.
- **Event Configuration**: The event parameters, extended in this mode to
  include the mix-two-groups selection and the two group lists.
- **Rotation Schedule**: The round-by-round table assignments, produced under
  the constraint that tables are composed of both groups whenever possible.
- **Pairings Summary**: The interaction report, extended to distinguish
  cross-group pairings from same-group pairings.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An organizer can configure two groups and generate a mixed
  schedule in under 2 minutes on their first attempt.
- **SC-002**: In configurations where both groups can cover every table, 100% of
  tables in 100% of rounds contain at least one member of each group.
- **SC-003**: In balanced configurations, cross-group pairings account for the
  majority of all pairings produced.
- **SC-004**: 100% of participants are assigned to exactly one table per round
  in every generated two-group schedule.
- **SC-005**: A schedule for events up to 500 participants is generated within 5
  seconds of submission.
- **SC-006**: 100% of invalid configurations (an empty group, or participants
  exceeding capacity) are rejected with a clear message and no schedule is
  produced.
- **SC-007**: The auto-calculated round count for two-group configurations
  produces a schedule in which 100% of possible cross-group pairs are achieved
  across all rounds (within the mathematical limits of the table and seating
  configuration).

## Assumptions

- The mix-two-groups mode is an **additional** rotation mode offered alongside
  the existing round-robin and greedy options; it does not replace them.
- "Mixing" means composing each table with members of both groups whenever the
  group sizes allow, so that the intended cross-group interaction (e.g., men
  with women, investors with entrepreneurs) happens at the tables. Best effort
  applies when sizes are uneven; generation is never blocked for uneven sizes.
- The application continues to be session-based: generated schedules are not
  persisted and existing behaviors (capacity validation, rounds auto-calculation,
  rename after generation, generic labels, projection view) remain unchanged.
- The two groups are provided as two separate name lists (one per group); an
  optional field names each group (e.g., "Hombres"/"Mujeres").
- Names remain optional in this mode; when omitted, generic labels are used and
  indicate the participant's group.
- Editing names after generation keeps each participant's group membership
  intact — renaming is a label-only change as in the existing rename feature.

## Clarifications

### Session 2026-08-20

- Q: How should organizers provide the two groups? → A: Two separate name lists
  (one per group), with an optional field to name each group. Participants
  belong to exactly one group via which list they appear in.
- Q: What if the same participant name appears in both group lists? → A: Reject
  as a duplicate — a name may appear only once across both group lists combined,
  consistent with the existing rename validation.
- Q: Should the schedule and projection visually distinguish the two groups? → A:
  Yes — each participant shows a small group tag/badge in both the schedule and
  the projection view, so group membership is visible at a glance.
- Q: What should the auto-calculated round count optimize for in this mode? → A:
  Full cross-group coverage — every participant meets every participant in the
  other group at least once.