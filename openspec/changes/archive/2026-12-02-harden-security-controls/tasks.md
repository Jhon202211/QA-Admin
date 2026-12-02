# Tasks

## 1. Higiene de secretos en el repositorio

- [x] 1.1 Añadir `.env.automation` a `.gitignore` y crear `.env.automation.example` sin secretos; verificar que `git status` no muestra `.env.automation` tras `git rm --cached`.
- [x] 1.2 Actualizar README con pasos de copia local, rotación de credenciales del entorno `BASE_URL` y advertencia sobre historial Git; verificar que un clon nuevo solo ve plantillas.
- [x] 1.3 Documentar en README (sección operativa) el playbook opcional de purga de historial con `git filter-repo`/BFG sin ejecutarlo en CI.

## 2. Servidor de automatización endurecido

- [x] 2.1 Implementar bind `127.0.0.1` por defecto y variable `AUTOMATION_BIND_HOST` opcional; verificar con `ss`/`curl` que puerto 9000 no escucha en `0.0.0.0` sin override.
- [x] 2.2 Middleware de autenticación Bearer con `AUTOMATION_SERVER_TOKEN`; verificar `401` sin token y `200` en `GET /api/tests/files` con token.
- [x] 2.3 Validar `test_file` con regex y `path.resolve` dentro de `automation/tests`; verificar `400` con `../` y `;`.
- [x] 2.4 Reemplazar `exec` por `execFile` sin shell; verificar ejecución exitosa de un spec conocido desde AutomationRunner.
- [x] 2.5 Enviar token desde frontend/socket en dev (`vite` proxy + `AutomationRunnerPage`); verificar flujo completo de ejecución local en UI.
- [x] 2.6 Documentar `AUTOMATION_SERVER_TOKEN` en `.env.example` y README.

## 3. Reglas Firestore versionadas

- [x] 3.1 Crear `firestore.rules` con `isSignedIn`, `isAdmin`, reglas para `ia_chat_*`, `ai_agents`, `test_results`, `automation`, `laila_knowledge_docs`; verificar sintaxis con `firebase deploy --only firestore:rules --dry-run` o emulador.
- [x] 3.2 Añadir `firebase.json` mínimo si falta, apuntando a `firestore.rules`; verificar comando documentado en README.
- [x] 3.3 Probar con usuario estándar: lectura/escritura propia en chat y denegación en conversación ajena (emulador o proyecto de staging).

## 4. Acceso a datos IA en el cliente

- [x] 4.1 Añadir checks de `userId` en `archiveLailaConversation`, `updateLailaConversationTitle`, `deleteLailaConversation`; verificar error controlado al pasar ID ajeno en consola/devtools.
- [x] 4.2 Ajustar `subscribeToLailaMessages` para validar propiedad antes de emitir; verificar que no llegan mensajes de conversación ajena.
- [x] 4.3 En `saveAiAgent`, rechazar edits de agentes `system: true` si no es admin; verificar bloqueo en UI para usuario estándar.
- [x] 4.4 Implementar `getPermissions` leyendo claim `admin`; ocultar o deshabilitar edición de agentes de sistema en `AgentsPage`/`AgentDetailPage` para no admin; verificar con cuenta admin y estándar.

## 5. Proxy LLM y CORS

- [x] 5.1 En `functions/proxy/[[path]].js`, restringir `Access-Control-Allow-Origin` según `ALLOWED_ORIGINS` en producción; verificar preflight desde dominio oficial vs dominio externo.
- [x] 5.2 Mantener comportamiento permisivo en proxy Vite solo para `localhost`; verificar generación de casos en `npm run dev`.
- [x] 5.3 Documentar variables de entorno de despliegue para orígenes permitidos.

## 6. Operaciones y claims admin

- [x] 6.1 Documentar script o procedimiento Admin SDK para asignar `admin: true` a cuentas de configuración; verificar que `getPermissions` devuelve admin en sesión de prueba.
- [x] 6.2 Coordinar rotación de credenciales expuestas en `.env.automation` en el entorno remoto; verificar login de tests Playwright con nuevas credenciales.

## 7. Verificación integrada

- [x] 7.1 Ejecutar checklist manual: login, chat, generación IA, ejecución Playwright local, subida evidencia (si aplica); verificar sin errores `permission-denied` inesperados.
- [x] 7.2 Ejecutar `openspec validate harden-security-controls --strict` y corregir hasta pasar.

## Workflow follow-up

- Archivar el change con `/opsx-archive` tras merge y despliegue de reglas.
- Evaluar fase 2: cuenta de servicio en automation-server y proxy S3 sin claves en `localStorage`.