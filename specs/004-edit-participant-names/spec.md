# Feature Specification: Edit Participant Names After Generation

**Feature Branch**: `004-edit-participant-names`

**Created**: 2026-08-13

**Status**: Draft

**Input**: User description: "i want to add the option to change the participants names after rotations were generated"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Edit Participant Names in the Generated Schedule (Priority: P1)

The organizer has generated a rotation schedule and notices a name is
misspelled, or wants to switch a participant to their preferred name (e.g., a
nickname). From the generated schedule they open an "Edit names" option, adjust
one or more names, and save. The schedule instantly shows the updated names.
Each participant remains at the same tables in the same rounds — only their
displayed name changes.

**Why this priority**: This is the core of the request — without it, the
organizer must start over and regenerate, losing the exact schedule they wanted.

**Independent Test**: Generate a schedule, open "Edit names", change a name,
save, and verify the new name appears everywhere the participant is listed
while their table/round assignments are unchanged. Delivers the complete
rename flow.

**Acceptance Scenarios**:

1. **Given** a rotation schedule has been generated and is displayed, **When**
   the organizer opens the "Edit names" option, **Then** a list of every
   participant in the event is shown, each with an editable name field.
2. **Given** the participant list is displayed, **When** the organizer changes a
   participant's name and saves, **Then** every occurrence of that participant
   across all rounds and tables shows the new name.
3. **Given** the organizer edits one or more names, **When** the changes are
   saved, **Then** no participant changes which table they sit at or which round
   they appear in — only displayed names change.
4. **Given** the organizer opened "Edit names" but decides not to save, **When**
   they cancel, **Then** the schedule is left exactly as it was.

---

### User Story 2 - Name Participants Who Currently Have Generic Labels (Priority: P2)

The organizer generated a schedule without providing names, so participants
appear as generic labels (e.g., "Participante 1", "Participante 2"). Using the
same edit flow, they can give real names to some or all participants after
generation.

**Why this priority**: Valuable and common, but the schedule is still usable
without it.

**Independent Test**: Generate a schedule with no names, open "Edit names",
enter real names, save, and verify the schedule now shows them. Delivers the
rename flow applied to generic labels.

**Acceptance Scenarios**:

1. **Given** a schedule generated with generic participant labels, **When** the
   organizer opens "Edit names", **Then** each generic label appears as an
   editable field prefilled with its label.
2. **Given** the organizer enters real names for generic participants and
   saves, **When** the schedule is viewed, **Then** the provided names replace
   the generic labels in every round and table.
3. **Given** the organizer leaves some fields as their original generic labels,
   **When** they save, **Then** those participants continue to display their
   generic labels.

---

### User Story 3 - Reject Invalid Name Changes (Priority: P3)

The organizer attempts to save names that would break the schedule's legibility
— an empty name, or two participants sharing the same name. The system rejects
the change with a clear message and the schedule is not modified.

**Why this priority**: Guardrail functionality — the core rename works without
it, but validation protects the schedule from errors that confuse organizers
and participants.

**Independent Test**: Attempt to save an empty name and duplicate names, and
verify each is rejected with a clear message while the schedule remains
unchanged. Delivers edit safety.

**Acceptance Scenarios**:

1. **Given** the organizer clears a participant's name and tries to save,
   **When** the change is submitted, **Then** a clear error is shown and the
   schedule is not modified.
2. **Given** the organizer assigns the same name to two different participants
   and tries to save, **When** the change is submitted, **Then** a clear error
   identifies the duplicate and the schedule is not modified.
3. **Given** a name longer than 60 characters is entered, **When** the change is
   submitted, **Then** the name is rejected with a clear error and the schedule
   is not modified.

### Edge Cases

- What happens when the organizer edits names but stays on the edit view for a
  long time before saving? Changes are only applied on save; unsaved changes are
  discarded if they leave the edit view.
- What happens when an edited participant appears in many rounds? All
  occurrences update together — there is never a mix of old and new names for
  the same participant.
- What happens if the organizer edits names and then starts the projection? The
  projection shows the edited names, consistent with the schedule.
- What happens if the organizer edits names, then decides to generate a new
  schedule? The configuration step reflects the edited names, so a regeneration
  continues to use them.
- What happens if the organizer reopens "Edit names" after saving? The fields
  show the currently saved names, ready for further edits.
- What happens with names that contain leading or trailing spaces? They are
  trimmed so the displayed name has no stray whitespace.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The organizer MUST be able to open a participant name editing view
  from the generated schedule.
- **FR-002**: The editing view MUST list every participant in the schedule, in a
  stable order matching the schedule, each with an editable name field.
- **FR-003**: The organizer MUST be able to change one or more names and save
  them together.
- **FR-004**: Saving a name change MUST update every occurrence of that
  participant across all rounds and tables, in both the schedule and projection
  views, without changing any table or round assignment.
- **FR-005**: Participants who use generic labels MUST be editable through the
  same flow, replacing the label when a name is provided.
- **FR-006**: The system MUST reject a save that contains an empty participant
  name, showing a clear error and leaving the schedule unchanged.
- **FR-007**: The system MUST reject a save where two participants share the
  same name, showing a clear error that identifies the duplicate and leaving the
  schedule unchanged.
- **FR-008**: The system MUST reject a name longer than 60 characters, showing a
  clear error and leaving the schedule unchanged.
- **FR-009**: The organizer MUST be able to cancel the editing view without any
  changes being applied.
- **FR-010**: Edited names MUST be carried forward if the organizer returns to
  the configuration step and generates a new schedule.
- **FR-011**: Participant names MUST be trimmed of leading and trailing
  whitespace when saved.

### Key Entities *(include if feature involves data)*

- **Participant**: A person in the rotation, identified by a stable position in
  the event's participant list. Holds a display name (possibly a generic label)
  that can be edited after generation.
- **Participant List**: The ordered collection of all participants in an event,
  shared by the configuration step and the generated schedule.
- **Rotation Schedule**: The generated assignment of participants to tables per
  round. Each participant is referenced by their stable identity, so renaming a
  participant updates every reference without disturbing assignments.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An organizer can change a participant's name and see it applied to
  the schedule and projection within 5 seconds of saving.
- **SC-002**: 100% of references to an edited participant show the new name —
  no occurrence of the old name remains in any round or table.
- **SC-003**: Editing names never alters seating — a participant's table
  assignments before and after a rename are identical across all rounds.
- **SC-004**: 100% of invalid edits (empty names, duplicate names, names over 60
  characters) are rejected with a clear message and leave the schedule
  unchanged.
- **SC-005**: An organizer can complete an edit-and-save cycle for a single name
  in under 1 minute.

## Assumptions

- Editing is a **label change only**: it renames a participant without changing
  where or when they sit. Recomputing or reshuffling the schedule is out of
  scope for this feature.
- The application continues to be session-based: edits apply to the current
  schedule and are lost on page refresh. Persisting schedules or names is
  explicitly out of scope for this feature.
- A participant is identified by their position in the event's participant
  list, established when the schedule is generated.
- Duplicate participant names are not permitted after editing, to keep the
  schedule and pairings legible.
- Names are limited to 60 characters.
- The edit option is available from the schedule view; changes apply
  immediately to both the schedule and projection views.