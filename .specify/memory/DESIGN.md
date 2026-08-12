# DESIGN.md — Parche Cultural La Trilla

Official visual design specification and UI token mappings for the dynamic networking rotations web application (Angular v18+ & SPEC-KIT).

## 1. Brand Concept & Visual Tone
The visual identity embodies the essence of an Antioquian "convite"—a warm, cheerful, and community-driven gathering ("Puebliando en la ciudad"). The UI blends modern functional minimalism with tactile, artisanal warmth, moving away from rigid or cold corporate aesthetics.

## 2. Color Palette & Material Design 3 (M3) Token Mapping
Integrated with the *Antioquia Vibrante* color system for Angular Material:

| M3 Token / Role | Hex Code | Brand Color Name | Usage / Application in UI |
| :--- | :--- | :--- | :--- |
| `--mdc-theme-primary` | `#a10229` | Terracotta / Rojo Trilla | Main action buttons, active headers, active `MatStepper` step. |
| `--mdc-theme-secondary` | `#00696d` | Teal / Azul Profundo | Subheadings, card borders, table headers, info icons. |
| `--mdc-theme-tertiary` | `#F6C143` | Mustard / Amarillo Ocre | Calls to Action (CTA), status badges, selection highlights. |
| `--mdc-theme-background` | `#fff8f5` | Warm Surface / Off-white | Main app background (soft, paper-like feel). |
| `--mdc-theme-surface` | `#ffffff` | Pure White | Elevated card surfaces (`MatCard`), modals, and dialogs. |

## 3. Typography & Visual Hierarchy
- **Headlines & Branding (`Courgette`):** Applied to major titles, wizard headers, and hero section banners. Adds a hand-painted, artisanal sign feel. *Rule: Never use in long body paragraphs or all-caps.*
- **Body & Components (`Montserrat`):** Sans-serif applied across `MatTable`, `MatCard`, form fields, buttons, and operational UI labels for optimal legibility.

## 4. Responsive Rules & Component Styling (SPEC-KIT)

### 4.1. Adaptive Pivoting Layout
- **Desktop (≥ 1024px):** Clean `MatTable` displaying matching rotation matrices. Table headers styled with Teal (`#00696d`) background and crisp white text.
- **Mobile (< 1024px):** Dynamic pivot from `MatTable` to a grid of stacked `MatCard` elements featuring soft rounded corners (`border-radius: 1rem`) and warm diffused shadows (`rgba(196, 39, 62, 0.08)`).

### 4.2. Algorithm Execution States
- Use `MatProgressSpinner` tinted in Terracotta (`#a10229`) or Mustard (`#F6C143`) during algorithm calculations (Round Robin or Gale-Shapley).
- Empty state fallbacks utilize themed Teal icons (`bg-teal/10` with `text-teal` icons) for participants without avatars.

## 5. Angular SCSS Theme Integration Snippet
```scss
// src/styles/theme.scss
@use '@angular/material' as mat;

$la-trilla-primary: mat.m2-define-palette((
  50: #fdeae1,
  500: #a10229,
  700: #7e001e,
  contrast: (500: #ffffff)
));

$la-trilla-accent: mat.m2-define-palette((
  500: #F6C143,
  contrast: (500: #1e1b18)
));

$la-trilla-theme: mat.m2-define-light-theme((
  color: (
    primary: $la-trilla-primary,
    accent: $la-trilla-accent,
  )
));

@include mat.all-component-themes($la-trilla-theme);

body {
  background-color: #fff8f5;
  font-family: 'Montserrat', sans-serif;
}
```
