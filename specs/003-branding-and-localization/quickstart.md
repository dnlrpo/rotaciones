# Quickstart: Branding and Localization

**Date**: 2026-08-11 | End-to-end validation guide. The glossary and branding
rules live in [contracts/localization-contracts.md](contracts/localization-contracts.md).

## Prerequisites

- PHP ≥ 8.3 backend (existing `backend/`) with `composer install` already run.
- Node/npm with Angular 18 frontend (`frontend/`) installed via `npm install`.
- Internet access at runtime for the remote logo
  (`https://latrillacultural.com/img/logo-circular.webp`) — the app is fully
  functional without it (logo hides gracefully).
- Modern desktop browser (Chrome/Edge/Firefox/desktop Safari).

## Setup commands

```bash
# backend (port 8000) and frontend (port 4200) as usual
# no asset download step — the logo is always fetched from the remote URL
```

## Scenario A — Brand identity on the main page

1. Open `http://localhost:4200`.
2. The header shows the brand name **"Ampliando el circulo"** and the circular logo (loaded from the remote URL).
3. The browser tab title is "Ampliando el circulo"; the favicon is the brand logo.
4. `document.documentElement.lang === 'es-CO'`.

## Scenario A2 — Brand identity on the schedule view

1. Generate a schedule.
2. The schedule view header shows the brand name and the circular logo.

## Scenario B — Localization on the config form

1. Walk the form steps: labels read "Participantes", "Mesas", "Rondas",
   "Puestos por mesa", "Total de participantes", "Número de mesas", "Puestos
   en cada mesa", "Nombres (opcional)", "Siguiente: Participantes", "Atrás".
2. Verify "Rondas calculadas: N" after adjusting rounds, "Generando
   programación..." while generating, and "Intentar de nuevo" on reset.

## Scenario C — Schedule + projection in Spanish

1. Generate a schedule: the page shows "Programación de rotaciones",
   "N de M pares únicos logrados (X%)", "Ronda 1 de N", "Mesa 1" and the
   "Proyectar" button.
2. Launch projection: the logo is visible in the projection header.
3. Timer: "Iniciar", "Min"/"Seg". At expiry: "¡TIEMPO AGOTADO!" banner and
   "Extender" / "Detener alarma" buttons (Spanish tooltips throughout).

## Scenario D — Tests

```bash
cd frontend
CHROME_BIN=<chrome-headless-shell path> ./node_modules/.bin/ng test --watch=false --browsers=ChromeHeadlessNoSandbox
# expect: all specs pass
```

Run the end-to-end smoke suite (`/tmp/opencode/run-smoke.sh`): all Q-checks
pass, including the new branding checks (page title, lang="es-CO", logo loaded
on main page and projection, Spanish labels).

## Scenario E — Remote logo outage (graceful degradation)

1. Open DevTools → Network, block the request to
   `latrillacultural.com/img/logo-circular.webp`, reload the app.
2. The logo elements are hidden gracefully; main page, schedule view, and
   projection remain fully usable with no broken layout.
