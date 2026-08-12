# Implementation Plan: Branding and Localization

**Branch**: `003-branding-and-localization` | **Date**: 2026-08-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/003-branding-and-localization/spec.md`

## Summary

Brand the app as **"Ampliando el circulo"** with the organization's circular
logo, and convert every user-facing string from English to Latin American
Spanish (Colombia, es-CO). No i18n framework is introduced: the app is
single-locale, so the work is a direct string replacement guided by the
authoritative glossary in `contracts/localization-contracts.md`. The brand is
displayed on all three organizer-facing screens (main page, schedule view,
projection header). The logo is **always served from its remote URL**
(`https://latrillacultural.com/img/logo-circular.webp`, permanent per the
owner) — no local download; it hides gracefully if the network is unavailable.
Backend PHP error messages are translated too; machine-facing error codes and
all application logic/state are untouched.

## Technical Context

**Language/Version**: TypeScript 5.x (strict, Angular 18+) frontend; PHP 8.3+ backend (message strings only)

**Primary Dependencies**: None added — no new packages, no i18n frameworks

## Implementation Steps

### Phase 1 — Brand shell
1. `frontend/src/index.html`: `lang="en"` → `lang="es-CO"`; title → `Ampliando el circulo`; add remote webp favicon link before the existing ICO favicon.

### Phase 2 — Branding in UI (remote logo URL everywhere)
2. `app.component.ts`: `title = 'Ampliando el circulo'`.
3. `rotation-config-form.component.ts`: h1 "Fast Date Rotations" → "Ampliando el circulo"; add the logo `<img src="https://latrillacultural.com/img/logo-circular.webp" alt="Ampliando el circulo">` to the header with `max-height: 90px` and a graceful-hide rule (hide on error, no broken layout).
4. `rotation-schedule.component.ts`: add a header with the brand name and the same remote logo `<img>`.
5. `rotation-projection.component.ts`: add the logo (same URL + graceful-hide) to `.projection-header`, positioned above/left of the round title, `max-height: 90px`, `object-fit: contain`.

### Phase 3 — Localization (glossary-driven, `contracts/localization-contracts.md`)
6. `rotation-config-form.component.ts` — all strings per glossary.
7. `rotation-schedule.component.ts` — title, pairings summary sentence, "Ronda {n} de {total}", "Mesa {n}", "Proyectar" button.
8. `rotation-projection.component.ts` — timer controls ("Iniciar", "Min"/"Seg", "Extender", "Detener alarma"), "¡TIEMPO AGOTADO!", audio group (style labels, "Probar sonido", "Silenciar / Activar sonido", tooltips), zoom tooltips, navigation tooltips, "Salir de proyección", status error "Ingresa una duración mayor que cero".
9. `api.service.ts` — "Ocurrió un error inesperado".
10. Backend `backend/src` — PHP messages: 'Error de conexión a la base de datos: ', 'Método no permitido', 'Ruta no encontrada'. Codes unchanged.

### Phase 4 — Test & tooling updates (lockstep with Phase 3)
11. `projection.service.spec.ts` — `toContain('positive duration')` → `toContain('duración')`.
12. `/tmp/opencode/smoke.js` — switch all `clickByText` selectors to Spanish labels ("Ajustar rondas"*, "Participantes", "Generar rotación", "Proyectar", "Iniciar", "Extender", "Detener alarma", "Salir de proyección", "Siguiente ronda", "Atrás"); update title assertions; add branding checks (logo visible, `lang="es-CO"`, page title).
13. (If the config-form step labels change — see * note — the smoke selector for "Adjust Rounds" maps to the localized label.)

### Phase 5 — Verification
14. Full unit suite (`ng test`, Karma/ChromeHeadless) — all specs pass.
15. Full smoke run (`/tmp/opencode/run-smoke.sh`) — all Q-checks pass incl. new branding checks.
16. Manual offline check: logo renders with the network panel offline (local asset path).

## Risks

- **English assertions in tests** — mitigated: Phase 4 updates them in lockstep.
- **Remote logo outage at runtime** — mitigated: graceful-hide rule; interface
  remains fully usable without the logo (verified in smoke test with a
  blocked logo URL). The owner confirms the URL is permanent.
- **String drift** — mitigated: glossary is the single source of truth; smoke test Q-checks assert a representative subset (title, "Participantes", "Iniciar", "Detener alarma", "¡TIEMPO AGOTADO!").

## Open Questions

- None blocking. The brand name spelling is authoritative as provided ("Ampliando el circulo").
