# Contracts: Localization Glossary (es-CO) and Branding

**Date**: 2026-08-11 | UI-layer contracts for branding + es-CO localization (Angular + PHP backend)

This feature adds no HTTP endpoints and no data interchange formats. The
contracts below are (1) the **authoritative glossary** every user-facing string
must match, and (2) the **branding contract** for name, logo, and document
language. Tests and `quickstart.md` validation scenarios verify against them.

## Contract 1 — Branding

| Item | Value (authoritative) |
|------|----------------------|
| Brand name (user-facing) | **Ampliando el circulo** (exact spelling, per owner) |
| Logo (runtime source) | `https://latrillacultural.com/img/logo-circular.webp` — **always remote** (permanent URL, no local asset; no download) |
| Document language | `<html lang="es-CO">` |
| Page title | `Ampliando el circulo` |
| Favicon | Remote webp logo (`<link rel="icon" type="image/webp" href="https://latrillacultural.com/img/logo-circular.webp">`) + existing `assets/favicon.ico` fallback |
| Logo placement | Main page header (config form) + schedule view header + projection header; max-height ≈ 90px, never distorted (object-fit: contain); hidden gracefully (no broken layout) if the network is unavailable |

## Contract 2 — Glossary (es-CO)

Rules: neutral Colombian Spanish; "tú" forms; no "vosotros"; codes and numeric
formats unchanged; placeholders (`{n}`, `{{ var }}`) keep their interpolation.

### index.html / app shell

| From | To |
|------|-----|
| `lang="en"` | `lang="es-CO"` |
| `<title>Rotaciones - Fast Date Rotation Generator</title>` | `<title>Ampliando el circulo</title>` |
| `title = 'Rotaciones'` (AppComponent) | `title = 'Ampliando el circulo'` |

### Config form (`rotation-config-form`)

| From | To |
|------|-----|
| Fast Date Rotations | Ampliando el circulo |
| Configure your networking rotation event | Configura tu evento de rotaciones |
| Event Setup | Configuración del evento |
| Participants | Participantes |
| Tables | Mesas |
| Rounds | Rondas |
| Seats per Table | Puestos por mesa |
| Total participants | Total de participantes |
| Number of tables | Número de mesas |
| Seats at each table | Puestos en cada mesa |
| Names (Optional) | Nombres (opcional) |
| Participant Names (one per line) | Nombres de participantes (uno por línea) |
| Leave empty to use generic labels | Déjalo vacío para usar etiquetas genéricas |
| Next: Participants | Siguiente: Participantes |
| Back | Atrás |
| Calculated rounds: | Rondas calculadas: |
| Generating schedule... | Generando programación... |
| Try Again | Intentar de nuevo |

### Schedule (`rotation-schedule`)

| From | To |
|------|-----|
| Rotation Schedule | Programación de rotaciones |
| `{X} of {Y} unique pairs achieved ({Z}%)` | `{X} de {Y} pares únicos logrados ({Z}%)` |
| `Round {n} of {total}` | `Ronda {n} de {total}` |
| `Table {n}` | `Mesa {n}` |
| Project (button) | Proyectar |
| Edit names (button) | Editar nombres |

### Edit Participant Names dialog (`participant-names-dialog`)

| From | To |
|------|-----|
| Edit participant names (title) | Editar nombres de participantes |
| Each participant stays at the same tables and rounds; only the displayed name changes | Cada participante permanece en las mismas mesas y rondas; solo cambia el nombre mostrado |
| Cancel | Cancelar |
| Save names | Guardar nombres |
| The name cannot be empty | El nombre no puede estar vacío |
| The name cannot exceed 60 characters | El nombre no puede exceder 60 caracteres |
| The name "{x}" is duplicated | El nombre "{x}" está duplicado |

### Projection (`rotation-projection`)

| From | To |
|------|-----|
| `Round {n} of {total}` | `Ronda {n} de {total}` |
| Min | Min |
| Sec | Seg |
| Start | Iniciar |
| TIME'S UP | ¡TIEMPO AGOTADO! |
| Audio blocked — click to enable sound | Audio bloqueado — haz clic para habilitar el sonido |
| Alert sound style | Estilo de sonido |
| Chime | Campana |
| Klaxon | Bocina |
| Siren | Sirena |
| Test sound | Probar sonido |
| Mute / Unmute | Silenciar / Activar sonido |
| Zoom in | Acercar |
| Zoom out | Alejar |
| Reset zoom | Restablecer zoom |
| Previous round | Ronda anterior |
| Pause / Resume | Pausar / Reanudar |
| -1 min | -1 min |
| +1 min | +1 min |
| -10 sec | -10 seg |
| +10 sec | +10 seg |
| Extend | Extender |
| Stop alarm | Detener alarma |
| Stop the alarm, stay on this round | Detén la alarma, continúa en esta ronda |
| Next round | Siguiente ronda |
| Exit projection | Salir de proyección |
| Extend time | Extender tiempo |
| Please set a positive duration | Ingresa una duración mayor que cero |

### API layer

| From | To |
|------|-----|
| An unexpected error occurred | Ocurrió un error inesperado |

### Backend (PHP user-facing messages)

| From | To |
|------|-----|
| `Database connection failed: ` | `Error de conexión a la base de datos: ` |
| `Method not allowed` | `Método no permitido` |
| `Route not found` | `Ruta no encontrada` |

### Two-group mix mode (feature 005 — `rotation-config-form`, `rotation-schedule`, `rotation-projection`, services, backend validation)

| String | Value (authoritative) |
|--------|----------------------|
| Mode label | `Mezclar dos grupos` |
| Mode hint | `Mezclar dos grupos: mesas con integrantes de ambos grupos (ideal para networking cruzado)` |
| Group 1 count field | `Participantes del grupo 1` |
| Group 2 count field | `Participantes del grupo 2` |
| Derived total | `Total: {n}` |
| Group 1 label field | `Nombre del grupo 1 (opcional)` |
| Group 2 label field | `Nombre del grupo 2 (opcional)` |
| Group 1 names textarea | `Nombres grupo 1 (uno por línea)` |
| Group 2 names textarea | `Nombres grupo 2 (uno por línea)` |
| Cross-group summary line | `{X} de {Y} pares entre grupos logrados ({Z}%)` |
| Empty groups (client) | `Ambos grupos deben tener al menos un participante` |
| Group 1 name-count mismatch | `La cantidad de nombres del grupo 1 ({n}) no coincide con su total ({m})` |
| Group 2 name-count mismatch | `La cantidad de nombres del grupo 2 ({n}) no coincide con su total ({m})` |
| Cross-list duplicate | `El nombre "{x}" está duplicado entre los grupos` |
| Empty group 1 (backend) | `El grupo 1 debe tener al menos un participante` |
| Empty group 2 (backend) | `El grupo 2 debe tener al menos un participante` |
| Group/participants mismatch (backend) | `La cantidad de participantes en los grupos ({a}) no coincide con participants ({b})` |
| Group sum mismatch (backend) | `La suma de los grupos ({a}) no coincide con participants ({b})` |
| group_names arity (backend) | `group_names debe contener exactamente 2 etiquetas` |
| group_names length (backend) | `Las etiquetas de group_names no pueden exceder 20 caracteres` |
| Generic labels | `Participante {n}` (numbered continuously across the combined roster) |

### Explicitly NOT translated

- Machine-facing codes: `VALIDATION_ERROR`, `NOT_FOUND`, `METHOD_NOT_ALLOWED`.
- Internal identifiers, logs, and test descriptions (except where a test
  asserts on a user-facing string — those assertions are updated to the new
  Spanish strings).
