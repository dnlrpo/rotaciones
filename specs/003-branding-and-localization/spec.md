# Feature Specification: Branding and Localization

**Feature Branch**: `003-branding-and-localization`

**Created**: 2026-08-11

**Status**: Draft

**Input**: User description: "branding and localization — do we have multilanguage capabilities? if not let's change all to latinamerican spanish, colombia localization, use this url for the logo: https://latrillacultural.com/img/logo-circular.webp and name will be 'Ampliando el circulo'"

## Clarifications

### Session 2026-08-11

- Q: Do we have multi-language (i18n) capabilities? → A: **No.** Research (`research.md`) confirms: no `@angular/localize`, no ngx-translate, no i18n config in `angular.json`, `lang="en"` in `index.html`, and every user-facing string is hardcoded in English (frontend templates + backend PHP error messages).
- Q: Given that, what do we do? → A: Convert **everything to Latin American Spanish, Colombia (es-CO)** as a single-locale app. No i18n framework is added — the effort is a string-by-string localization plus brand identity. Introducing an i18n framework is explicitly out of scope (no second language is planned).
- Q: Brand name spelling? → A: Use exactly **"Ampliando el circulo"** as provided. (Note: the accent-corrected variant "Ampliando el círculo" was considered; the exact string provided by the owner is authoritative.)
- Q: Which screens display the brand name and logo? → A: **All organizer-facing screens**: main page header, schedule view header, and projection header.
- Q: Logo sourcing — download a local copy or always use the remote URL? → A: **Always use the remote URL** (`https://latrillacultural.com/img/logo-circular.webp`); no local download is needed. The URL is permanent.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Brand the App as "Ampliando el circulo" (Priority: P1)

The event organizer opens the app and sees the brand identity of the cultural
organization that runs the event: the app is called **"Ampliando el circulo"**
and displays the circular organization logo on every screen the organizer sees —
the main page header, the schedule view header, and the projection header. The
browser tab title and favicon match the brand. The identity is consistent in
every screen.

**Why this priority**: This is the visible face of the product — the organizer
and participants must recognize the organization behind the tool from the
moment the page loads.

**Independent Test**: Open the app in a browser; verify the brand name and logo
are visible on the main page, the browser tab shows "Ampliando el circulo", and
the schedule view and projection view also show the logo. Delivers the complete
branding story.

**Acceptance Scenarios**:

1. **Given** the app is loaded in a browser, **When** the main page renders,
   **Then** the header displays the brand name "Ampliando el circulo" and the
   circular logo loaded from `https://latrillacultural.com/img/logo-circular.webp`.
2. **Given** the app is loaded in a browser, **When** the user looks at the
   browser tab, **Then** the page title is "Ampliando el circulo" and the
   favicon shows the brand logo.
3. **Given** a rotation schedule is generated and displayed, **When** the
   schedule view renders, **Then** its header shows the brand name and logo.
4. **Given** a rotation schedule exists and projection mode is launched,
   **When** the projection overlay renders, **Then** the brand logo is visible
   in the projection header.
5. **Given** the event network is unavailable (projector setup, flaky venue
   Wi-Fi), **When** the logo cannot load, **Then** the interface remains fully
   usable and the layout stays intact (the logo is hidden gracefully, never
   breaking the screen).

### User Story 2 - Localize All User-Facing Text to Spanish (es-CO) (Priority: P1)

Every string the user or participants can see — labels, buttons, tooltips,
placeholders, titles, alerts, error messages, and empty states — is written in
Latin American Spanish (Colombia). The document language of the page is
`es-CO`. There is no English left in the interface.

**Why this priority**: The organizers and participants are Colombian; the
interface must be in their language to be usable by non-technical hosts.

**Independent Test**: Walk every screen (config form, schedule, projection) and
verify each visible string against the glossary in
`contracts/localization-contracts.md`. Delivers the complete localization
story.

**Acceptance Scenarios**:

1. **Given** the config form renders, **When** the user reads any label,
   button, or helper text, **Then** every string is Spanish (es-CO) per the
   glossary, including "Participants" → "Participantes", "Tables" → "Mesas",
   "Rounds" → "Rondas", "Generate Rotation" → "Generar rotación".
2. **Given** the schedule renders, **When** the user reads the summary and
   table headers, **Then** the pairings summary, "Round X of Y" → "Ronda X de
   Y", and "Table N" → "Mesa N" are in Spanish.
3. **Given** projection mode is active, **When** the organizer reads the
   controls and alerts, **Then** "TIME'S UP" → "¡TIEMPO AGOTADO!", "Start" →
   "Iniciar", "Extend" → "Extender", "Stop alarm" → "Detener alarma", and the
   audio/zoom tooltips are in Spanish.
4. **Given** a backend error occurs (e.g., invalid route or method), **When**
   the error message surfaces in the UI, **Then** the message is in Spanish
   (machine-facing error *codes* such as `VALIDATION_ERROR` remain unchanged).
5. **Given** the page is inspected, **When** the `<html>` element is read,
   **Then** `lang="es-CO"`.
6. **Given** the localization is complete, **When** a search for the English
   source strings (per the glossary's "from" column) is run, **Then** no
   user-facing occurrence remains.

## Success Criteria *(measurable, technology-agnostic)*

- **SC-001**: The brand name "Ampliando el circulo" and the logo are visible on
  the main page and the schedule view within the first 5 seconds of loading.
- **SC-002**: The projection view displays the brand logo at all times.
- **SC-003**: 100% of the strings in the glossary are localized; zero
  user-facing English strings remain in the interface.
- **SC-004**: The logo loads from its remote URL; when the network is
  unavailable the interface remains fully usable without the logo (no broken
  layout).
- **SC-005**: All existing functionality (schedule generation, projection,
  timer, alerts) still passes its tests after the string changes.

## Non-Goals

- No i18n framework or translation infrastructure is introduced.
- No second language support (the app is single-locale es-CO).
- No changes to the rotation algorithm, API contracts, or data model.
- No change to the projection/timer behavior beyond translated labels.

## Dependencies

- The logo is served at runtime from
  `https://latrillacultural.com/img/logo-circular.webp` (permanent URL, per the
  owner); no local asset is downloaded. Network availability is required for the
  logo to display; the app degrades gracefully without it.
- The organization's brand name is "Ampliando el circulo" (exact spelling
  provided by the owner).

## Assumptions

- The event is held by "Latrilla Cultural"; the logo and name are the
  organization's own property and licensed for use in this app.
- Colombia uses Latin American Spanish ("tú" forms, neutral vocabulary); the
  translations in the glossary use neutral Colombian Spanish.
- Only the web UI and the user-facing backend error messages need
  localization; internal logs and code identifiers stay in English.
- The smoke test and unit specs that assert on English labels will be updated
  to the new Spanish labels as part of this feature.
