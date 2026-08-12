# Tasks: Branding and Localization

**Input**: Design documents from `/specs/003-branding-and-localization/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/localization-contracts.md, checklists/requirements.md (all present)

**Tests**: Test tasks ARE included (TDD-style, spec-first) because the design
artifacts commit to them — contracts/localization-contracts.md ("tests and
quickstart.md validation scenarios verify against them") and quickstart.md
("all existing and new specs pass").

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## US1 — Brand identity ("Ampliando el circulo" + logo)

- [T1] [P] [US1] Reference the remote logo `https://latrillacultural.com/img/logo-circular.webp` in templates (no download — URL is permanent per owner; hide gracefully on load error)
- [T2] [P] [US1] Update `frontend/src/index.html`: `lang="es-CO"`, title "Ampliando el circulo", remote webp favicon link (keep ICO fallback)
- [T3] [US1] Update `frontend/src/app/app.component.ts`: `title = 'Ampliando el circulo'`
- [T4] [US1] Add the logo to `frontend/src/app/components/rotation-config-form/rotation-config-form.component.ts` header (remote URL, max-height 90px, graceful hide on error); change h1 to "Ampliando el circulo"
- [T4b] [US1] Add a branded header (name + remote logo) to `frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts`
- [T5] [US1] Add the logo to `frontend/src/app/components/rotation-projection/rotation-projection.component.ts` header (same URL + graceful-hide rules)

## US2 — es-CO localization

- [T6] [P] [US2] Localize all strings in `frontend/src/app/components/rotation-config-form/rotation-config-form.component.ts` per glossary
- [T7] [P] [US2] Localize all strings in `frontend/src/app/components/rotation-schedule/rotation-schedule.component.ts` per glossary ("Programación de rotaciones", pairings sentence, "Ronda {n} de {total}", "Mesa {n}", "Proyectar")
- [T8] [P] [US2] Localize all strings in `frontend/src/app/components/rotation-projection/rotation-projection.component.ts` per glossary (controls, alerts, tooltips, error message)
- [T9] [P] [US2] Localize `frontend/src/app/services/api.service.ts` generic error message ("Ocurrió un error inesperado")
- [T10] [P] [US2] Localize user-facing messages in `backend/src` (PHP): connection error, 'Método no permitido', 'Ruta no encontrada'; codes unchanged

## US1+US2 — Test & tooling updates (lockstep)

- [T11] [P] [US1+US2] Update `frontend/src/app/services/projection.service.spec.ts` assertions referencing English error text (`toContain('duración')`)
- [T12] [US1+US2] Update `/tmp/opencode/smoke.js` click-by-text selectors to Spanish labels; add branding checks: page title, `lang="es-CO"`, logo `<img>` present and loaded (naturalWidth > 0) on main page and projection, representative Spanish strings (title, "Participantes", "Iniciar", "Detener alarma", "¡TIEMPO AGOTADO!")

## Verification

- [T13] Run the full unit suite (`ng test --watch=false --browsers=ChromeHeadlessNoSandbox` with `CHROME_BIN` set) — all specs pass
- [T14] Run the full smoke suite (`/tmp/opencode/run-smoke.sh`) — all Q-checks pass
- [T15] Offline logo check: reload the app with the network throttled/offline — logo still renders from local asset
