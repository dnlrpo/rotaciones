# Phase 0 Research: Branding and Localization

**Date**: 2026-08-11 | **Source**: Codebase review (frontend Angular + backend PHP) + web research on es-CO conventions

## Unknown 1: Does the app have multi-language (i18n) capabilities?

- **Answer: No.** Findings:
  - `frontend/package.json`: no `@angular/localize`, no `ngx-translate`, no i18n-related packages.
  - `frontend/angular.json`: no `i18n` section (no locales, no `localize` option).
  - `frontend/src/index.html`: `<html lang="en">`, title "Rotaciones - Fast Date Rotation Generator".
  - Every user-facing string is hardcoded in the components' templates and services (see Unknown 3 for the full catalog).
  - Backend (`backend/src`, PHP) user-facing messages are English: 'Database connection failed: ', 'Method not allowed', 'Route not found'.
- **Decision**: Add NO i18n infrastructure. Single-locale **es-CO** conversion (per the owner's instruction). Rationale: no second language is planned; a framework would add build complexity for zero current benefit. This matches the requirement "change all to latinamerican spanish".
- **Alternatives considered**: `@angular/localize` (official i18n) and `ngx-translate` — both rejected as out of scope for a single-language app.

## Unknown 2: What does "Colombia localization" imply concretely for this app?

- **Decision**: 
  - `lang="es-CO"` on `<html>`.
  - Vocabulary: neutral Colombian Spanish ("tú" not "vosotros"; "usted" avoided in favor of neutral forms; e.g., "Inicia" / "Generar").
  - Numeric formatting: the app currently shows only integers and percentages (e.g., coverage %, round counts, counts of pairs) with no decimal separators, dates, or currency — **no `Intl` formatting changes required**.
  - Machine-facing error codes (`VALIDATION_ERROR`, `NOT_FOUND`, `METHOD_NOT_ALLOWED`) stay as-is; only their human messages are translated.
- **Alternatives considered**: es-419 (generic Latin America) — rejected in favor of es-CO per the owner's explicit request; the two are lexically identical for every string in this app.

## Unknown 3: Complete catalog of user-facing strings (the localization surface)

**Frontend — `frontend/src/index.html`**: `lang="en"`, `<title>Rotaciones - Fast Date Rotation Generator</title>`.

**Frontend — `app.component.ts`**: `title = 'Rotaciones'`.

**Frontend — `rotation-config-form.component.ts`**: "Fast Date Rotations" (h1), "Configure your networking rotation event", "Event Setup", "Participants", "Tables", "Rounds", "Seats per Table", "Total participants", "Number of tables", "Seats at each table", "Names (Optional)", "Participant Names (one per line)", "Leave empty to use generic labels", "Next: Participants", "Back", "Calculated rounds: ", "Generating schedule...", "Try Again".

**Frontend — `rotation-schedule.component.ts`**: "Rotation Schedule", "{X} of {Y} unique pairs achieved (Z%)", "Round {n} of {total}", "Table {n}", "Project" (button).

**Frontend — `rotation-projection.component.ts`**: "Round {n} of {total}", "Min", "Sec", "Start", "TIME'S UP", "Audio blocked — click to enable sound", "Alert sound style", "Chime"/"Klaxon"/"Siren", "Test sound", "Mute / Unmute", "Zoom in"/"Zoom out"/"Reset zoom", "Previous round", "Pause / Resume", "-1 min"/"+1 min"/"-10 sec"/"+10 sec", "Extend", "Stop alarm", "Next round", "Exit projection", "Extend time", "Stop the alarm, stay on this round", "Please set a positive duration".

**Frontend — `api.service.ts`**: "An unexpected error occurred".

**Backend — `backend/src` (PHP)**: 'Database connection failed: ', 'Method not allowed', 'Route not found'.

**Tests/specs that assert on English strings** (must be updated in lockstep):
- `frontend/src/app/services/projection.service.spec.ts:84,87` — `toContain('positive duration')`.

**E2E smoke test** (external, `/tmp/opencode/smoke.js`) clicks buttons by English text ("Adjust Rounds", "Participants", "Generate Rotation", "Project", "Start", "Extend", "Stop alarm", "Exit", "Next", "Back") — must switch to the Spanish labels.

## Unknown 4: Logo sourcing — hotlink vs. vendored asset?

- **Decision**: **Always hotlink** `https://latrillacultural.com/img/logo-circular.webp`. The owner stated the URL is permanent ("it will always be that path"), so no local copy is downloaded and no download task exists. Logo `<img>` tags use the remote URL directly; if it fails to load, the element hides gracefully (the surrounding layout must not break).
- **Rationale (reversed from initial recommendation)**: The original recommendation favored vendoring for offline venues, but the owner's authoritative statement removes the availability concern and simplifies the build (no asset download step, no version skew between asset and remote). A graceful-hide rule keeps the projection and pages intact when the network is down.
- **Key constraints**: The URL must remain stable per the owner's commitment. The favicon also points at the remote webp URL (Chromium/Firefox support webp favicons), keeping the ICO file as a local fallback for legacy clients.

## Unknown 5: Favicon strategy with a .webp logo

- **Decision**: Point the favicon at the **remote webp URL** (`<link rel="icon" type="image/webp" href="https://latrillacultural.com/img/logo-circular.webp">`) and keep the existing `assets/favicon.ico` link after it as a fallback for legacy clients.
- **Rationale**: WebP favicons are supported in Chromium and Firefox; the ICO covers Safari/older clients. This keeps a single source of truth for the logo (the remote URL).
