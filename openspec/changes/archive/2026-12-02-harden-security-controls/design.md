# Design

## Context

See proposal.md — Why. Hoy: `automation-server.js` usa `exec` con interpolación, CORS `*` y puerto 9000 sin auth; `.env.automation` está en Git; credenciales AWS/LLM en `localStorage`; `getPermissions` vacío; servicios de chat/agents sin check de dueño; proxy Cloudflare con CORS `*`; sin `firestore.rules` en repo.

## Goals / Non-Goals

**Goals:**

- Reducir superficie de ataque local y remota sin romper el flujo diario de QA en localhost.
- Hacer cumplibles las reglas de acceso en Firebase con reglas versionadas + defensa en profundidad en cliente.
- Eliminar secretos del repositorio y documentar rotación.

**Non-Goals:**

- Backend propio para S3/LLM (fase 2).
- CI con Snyk/Dependabot obligatorio en este change.
- Purga completa del historial Git con `git filter-repo` (documentar playbook; ejecución coordinada con el equipo).

## Decisions

### 1. Token estático para automation-server (fase 1)

**Decisión:** `AUTOMATION_SERVER_TOKEN` en `.env` del dev; el frontend en dev lo envía en `Authorization`.

**Alternativas:** Firebase ID token en cada request (más seguro, más fricción); mTLS (excesivo para localhost).

**Rationale:** El servidor solo corre en máquina del tester; token compartido es suficiente frente a abuso en LAN.

### 2. `execFile('npx', ['playwright', 'test', ...])` sin shell

**Decisión:** Reemplazar `exec(command)` por `execFile` con ruta absoluta al test validada con `path.resolve` + prefijo `automation/tests`.

**Alternativa:** `spawn` con `shell: false`.

### 3. Rol admin vía custom claims Firebase

**Decisión:** Usar `admin: true` en custom claims; `getPermissions` retorna `{ role: 'admin' }` | `{ role: 'user' }`.

**Alternativa:** Colección `users/{uid}/roles` (requiere más lecturas; útil si no hay acceso a Admin SDK).

**Rationale:** Las reglas Firestore pueden usar `request.auth.token.admin == true` sin lectura extra.

### 4. `firestore.rules` con helpers por colección

**Decisión:** Archivo en repo con funciones `isSignedIn()`, `isAdmin()`, `isOwner(userId)`, match por colección.

**Despliegue:** `firebase deploy --only firestore:rules` documentado en README.

### 5. CORS del proxy LLM

**Decisión:** Variable `ALLOWED_ORIGINS` (comma-separated) en Cloudflare Pages; en dev Vite mantiene proxy permisivo para localhost.

**Alternativa:** Same-origin only (rompe preview en dominios temporales).

### 6. Secretos de automatización

**Decisión:** `git rm --cached .env.automation`, añadir a `.gitignore`, crear `.env.automation.example`, README con rotación.

**Historial:** Documentar `git filter-repo` o BFG como tarea operativa opcional, no automatizada en código.

### 7. Defensa en profundidad en cliente IA

**Decisión:** Antes de `deleteDoc`/`updateDoc` en conversaciones, `getDoc` y comparar `userId`. En `saveAiAgent`, short-circuit si `system && !admin`.

Las reglas Firestore son la barrera principal; el cliente evita UI engañosa y errores silenciosos.

## Risks / Trade-offs

| Riesgo | Mitigación |
|--------|------------|
| Reglas Firestore demasiado estrictas rompen automatización-server escribiendo sin auth admin | Hacer que el servidor use credenciales de servicio (fase 2) o restricción temporal documentada |
| **BREAKING**: dev sin token no ejecuta tests | Documentar `AUTOMATION_SERVER_TOKEN` en `.env.example` |
| Claims admin no asignados a nadie | Script/documentación para asignar claim vía Admin SDK |
| AWS aún en localStorage | Documentar riesgo XSS; tarea follow-up proxy S3 |
| LLM keys en localStorage | Sin cambio funcional; no empeorar |

## Migration Plan

1. Rotar credenciales de `.env.automation` en el entorno remoto **antes** de publicar el change.
2. Quitar `.env.automation` del índice Git y distribuir plantilla al equipo.
3. Desplegar `firestore.rules` en ventana acotada; validar con usuario estándar y admin.
4. Asignar claim `admin` a cuentas de configuración.
5. Publicar frontend + proxy CORS con `ALLOWED_ORIGINS` de producción.
6. Equipo actualiza `AUTOMATION_SERVER_TOKEN` local y reinicia automation-server.

**Rollback:** Revertir reglas Firestore desde consola (backup previo); revertir deploy de functions; reglas anteriores laxas (consciente del riesgo).

## Open Questions

- ¿El automation-server debe escribir en Firestore con cuenta de servicio en lugar del SDK web? (Recomendado fase 2.)
- ¿Dominios exactos de producción para `ALLOWED_ORIGINS` (solo un dominio o también previews)?
- ¿Quién en el equipo tiene acceso Admin SDK para claims y rotación masiva?