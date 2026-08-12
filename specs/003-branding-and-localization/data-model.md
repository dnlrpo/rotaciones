# Data Model: Branding and Localization

**Date**: 2026-08-11 | **Domain**: No application state changes

## Overview

This feature introduces **no changes** to the application data model. There are
no new entities, no new API fields, no persistence. The only additions are
static assets (brand logo) and static string values.

## Changes to existing entities

None.

## Static artifacts introduced

| Artifact | Location | Purpose |
|----------|----------|---------|
| Brand logo | `frontend/src/assets/logo.webp` (vendored from the remote URL) | Displayed in main page header and projection header; favicon |
| Favicon | `frontend/src/index.html` (link rel=icon) | Browser tab branding |
| Brand name | Static string in templates + `index.html` title | "Ampliando el circulo" |

## Persistence

None. Style/volume localStorage keys (`rotaciones.alertStyle`,
`rotaciones.alertVolume`) are unaffected.
