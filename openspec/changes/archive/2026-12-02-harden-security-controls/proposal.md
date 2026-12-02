# Proposal

## Why

Un análisis de seguridad del repositorio QAScope detectó brechas concretas: credenciales de automatización versionadas en Git, servidor local de Playwright sin autenticación y con riesgo de inyección de comandos, secretos (AWS y API keys de LLM) en `localStorage`, reglas de Firestore ausentes en el repo, y controles de acceso insuficientes en agentes IA y conversaciones (IDOR). No hay indicios de código malicioso, pero el endurecimiento es necesario antes de exponer la app más allá del entorno interno de QA.

## What Changes

- **Higiene de secretos**: sacar `.env.automation` del control de versiones, ampliar `.gitignore`, documentar rotación de credenciales de prueba y variables obligatorias por entorno.
- **Servidor de automatización**: escuchar solo en localhost (salvo configuración explícita), exigir token de autenticación en API, validar `test_file` con lista blanca y ejecutar Playwright sin shell interpretable (**BREAKING** para clientes que llamaban al puerto 9000 sin token).
- **Firestore**: añadir `firestore.rules` versionadas con aislamiento por dueño en `ia_chat_*`, restricción de escritura en `ai_agents` (solo admin o agentes no-sistema), y reglas base para colecciones críticas (`test_results`, `laila_knowledge_docs`, etc.).
- **Acceso a datos IA**: verificar propiedad de conversación en lectura/escritura/borrado; impedir que usuarios no admin modifiquen agentes marcados como sistema.
- **Credenciales en cliente**: documentar riesgo de `localStorage`; restringir uso de claves AWS a flujos mínimos; plan de fase 2 para proxy/backend de subida S3 (tareas iniciales: no exponer secretos en logs, ofuscar UI).
- **Proxy LLM**: acotar CORS del proxy a orígenes conocidos de la app en producción (no `*` abierto).

## Capabilities

### New Capabilities

- `secrets-hygiene`: política de qué archivos y secretos no deben versionarse y cómo se configuran credenciales de automatización localmente.
- `automation-runner-security`: comportamiento seguro del servidor local que ejecuta Playwright.
- `firestore-access-control`: reglas y expectativas de acceso a datos en Firestore por rol y dueño.
- `ia-data-access`: acceso a conversaciones de chat y configuración de agentes IA sin IDOR ni escalación por usuario estándar.

### Modified Capabilities

- `llm-provider-config`: enrutamiento del proxy LLM con CORS restringido a orígenes de despliegue de QAScope.

## Impact

- **Código**: `automation-server.js`, `vite.config.ts`, `functions/proxy/[[path]].js`, `src/services/lailaConversationService.ts`, `src/services/aiAgentsService.ts`, `src/firebase/auth.ts` (permisos/admin), páginas de `AutomationRunner`, `ConfigurationPage`, documentación `README.md`.
- **Repositorio**: nuevo `firestore.rules`, `.gitignore`, `.env.automation.example`; eliminar credenciales del historial de Git (proceso manual con el equipo).
- **Operaciones**: desplegar reglas en Firebase Console; rotar usuarios/contraseñas del entorno de pruebas (`BASE_URL`); generar y distribuir `AUTOMATION_SERVER_TOKEN` a desarrolladores.
- **Fuera de alcance inicial**: migración completa de AWS S3 y LLM a backend dedicado, 2FA, WAF, auditoría SOC2, escaneo continuo de dependencias en CI (se pueden añadir tareas follow-up).