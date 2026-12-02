# QA Admin Dashboard

Panel de administración para gestionar pruebas de calidad, planificación de testing, automatización con Playwright y generación inteligente de casos de prueba mediante IA.

---

## Funcionalidades principales

| Módulo | Descripción |
|---|---|
| **Pruebas Manuales** | Gestión jerárquica de casos de prueba (Proyecto → Módulo → Submódulo → Tipo) |
| **QA Test Case Architect Agent** | Agente IA que genera casos de prueba siguiendo la Taxonomía Oficial de QA con RAG (BM25) |
| **Planificación** | Creación y seguimiento de planes de prueba |
| **Automatización** | Gestión y ejecución local de scripts Playwright con logs en vivo |
| **Chat de IA** | Chat conversacional con agente configurable (instrucciones en Firestore), RAG (BM25) e historial en Firestore |
| **Dashboard** | Métricas y estado general del QA |

---

## Automatización con Playwright

El sistema permite integrar y ejecutar pruebas automatizadas de Playwright directamente desde la interfaz.

### Arquitectura de ejecución

1. **Frontend (React-Admin)**: Interfaz para gestionar casos, lanzar ejecuciones y visualizar resultados.
2. **Servidor Local (`automation-server.js`)**: Servidor Express que actúa como puente entre la web y el sistema local.
3. **Socket.io**: Comunicación bidireccional para transmitir logs de ejecución en tiempo real al navegador.
4. **Firebase Firestore**: Almacenamiento persistente de los resultados de cada ejecución (`test_results`) y actualización del estado de salud de cada test (`automation`).

### Configuración de Automatización

1. Copia la plantilla (no se versiona con secretos reales):

```bash
cp .env.automation.example .env.automation
```

2. Completa `.env.automation` (ignorado por Git):

```env
BASE_URL=https://tu-sitio-a-testear.com
USER_EMAIL=...
USER_PASSWORD=...
```

3. En `.env` define el mismo token para el servidor y el frontend:

```env
AUTOMATION_SERVER_TOKEN=un_token_largo_aleatorio
VITE_AUTOMATION_SERVER_TOKEN=el_mismo_valor
```

El servidor escucha en `127.0.0.1:9000` por defecto y exige `Authorization: Bearer <token>` en `/api/tests/*`.

Opcional: `FIREBASE_SERVICE_ACCOUNT_JSON` en `.env` para que el automation-server escriba en Firestore con Admin SDK (recomendado tras desplegar `firestore.rules`).

### Ejecución del Servidor de Automatización

```bash
npm run automation:server
```

### Seguridad de automatización

- **No commitees** `.env.automation`: usa `.env.automation.example`.
- Si las credenciales llegaron al historial de Git, **rótalas** en el entorno apuntado por `BASE_URL` antes de seguir.
- Purga opcional del historial (solo con acuerdo del equipo):

```bash
# Requiere git-filter-repo o BFG instalados; haz backup antes.
git filter-repo --path .env.automation --invert-paths
```

---

## Seguridad y Firestore

### Reglas versionadas

Las reglas viven en `firestore.rules`. Despliega con Firebase CLI:

```bash
firebase deploy --only firestore:rules
```

Cubren aislamiento de `ia_chat_*`, protección de agentes `system` en `ai_agents`, y acceso autenticado a colecciones de QA.

### Rol administrador

Para editar agentes de sistema, asigna el claim `admin: true`. Ver [docs/firebase-admin-claim.md](docs/firebase-admin-claim.md).

### Proxy LLM en producción

En Cloudflare Pages, configura `ALLOWED_ORIGINS` (lista separada por comas) con el dominio oficial de QAScope. Sin ello, orígenes externos no recibirán cabeceras CORS en `/proxy/*`.

### Checklist de verificación manual

Tras desplegar reglas y claims: login → chat → generación IA → ejecución Playwright local → subida de evidencia (si aplica). No deben aparecer `permission-denied` inesperados en flujos habituales.

---

## QA Test Case Architect Agent

El agente de IA está integrado en la sección **Pruebas Manuales** (botón `Agente IA`). Genera casos de prueba a partir de una Historia de Usuario siguiendo la **Taxonomía Oficial de QA** en tres niveles:

### 1. Tipos de Prueba — *What* (qué validar)

| Tipo | Enfoque | Descripción |
|---|---|---|
| **Pre-QA / Quality Gate** | Mixto | Verificación técnica previa: tests unitarios, code review, changelog, sync master, migraciones |
| **Funcionales** | Caja Negra | Validación de reglas de negocio y flujos del sistema |
| **No Funcionales** | Mixto | Performance, Seguridad, Usabilidad, Compatibilidad |
| **Smoke** | Caja Negra | Happy path — flujo principal crítico |
| **Regresión** | Caja Negra + automatización | Verificación de bugs históricos y estabilidad |
| **UAT** | Caja Negra + experiencia | Aceptación, escenarios E2E, validación de negocio |
| **Integración** | Caja Negra / Gris | Interfaces entre módulos, transición de estados |
| **Unitarias** | Caja Blanca | Cobertura de lógica y decisiones de código |
| **Exploratorias** | Basadas en experiencia | Error guessing, checklist, sesiones exploratorias |

### 2. Enfoques de Prueba — *How* (cómo diseñar)

- **Caja Negra** — comportamiento externo, sin conocer implementación interna.
- **Caja Blanca** — estructura interna, cobertura de código.
- **Caja Gris** — combinación de ambos enfoques.
- **Basado en Experiencia** — criterio y conocimiento del tester.

### 3. Técnicas de Diseño — *How Exact* (cómo generar casos)

| Técnica | Enfoque | Tipos de prueba que la usan |
|---|---|---|
| Checklist de calidad técnica | Mixto | Pre-QA / Quality Gate |
| Partición de equivalencia | Caja Negra | Funcionales, Regresión |
| Valores límite | Caja Negra | Funcionales, No Funcionales, Regresión |
| Transición de estados | Caja Negra | Funcionales, Integración |
| Tablas de decisión | Caja Negra | Funcionales, Integración |
| Casos de uso / Escenarios E2E | Caja Negra | UAT, Integración |
| Reglas de negocio | Caja Negra | Funcionales |
| Cobertura de sentencias/decisiones | Caja Blanca | Unitarias |
| Exploratory testing | Experiencia | Exploratorias |
| Error guessing | Experiencia | Exploratorias, Regresión |

### Campos de entrada

| Campo | Requerido | Descripción |
|---|---|---|
| Historia de usuario | Sí | Formato estándar: Como [rol] / Quiero [funcionalidad] / Para [beneficio] |
| Criterios de aceptación | No | Condiciones que debe cumplir la historia |
| Reglas de negocio | No | Restricciones y validaciones del dominio |
| Bugs históricos | No | Bugs conocidos relacionados con la funcionalidad |
| Top K | No (default: 3) | Número de chunks del knowledge base a recuperar (1–20) |

### Salida generada

El agente produce:
- **Condiciones identificadas**: particiones de equivalencia y valores límite por variable
- **Tabla de decisiones**: causas, efectos, alternativas y reglas (cuando aplica al flujo)
- **Casos de prueba**: con ID, tipo, prioridad (P0–P3), técnicas aplicadas, justificación de riesgo, impacto en integración y referencias de regresión

Los casos se guardan en Firebase Firestore con `category` (tipo de prueba), `tags` (técnicas) y `aiArtifacts` (tabla de decisión estructurada).

---

## Knowledge Base (RAG con BM25)

El agente implementa un pipeline **RAG (Retrieval-Augmented Generation)** en el browser.

### Arquitectura del pipeline

```
Query enriquecida (historia + criterios + reglas + bugs)
    → BM25Retriever  (catálogo Firestore + archivos S3)
    → buildSystemPrompt()  ← inyecta chunks relevantes en el system message
    → LLM configurado
    → JSON estructurado con casos de prueba
```

### Implementación BM25

- **Motor**: BM25 (Okapi BM25) en TypeScript (`src/services/bm25.ts` / `knowledgeService.ts`)
- **Parámetros**: `k1=1.5`, `b=0.75`
- **Chunking**: 400 palabras por chunk, 50 de solapamiento
- **Carga**: catálogo remoto (`laila_knowledge_docs` en Firestore); contenido en S3 o `inlineContent`

### Bloques de conocimiento

Administrables en **IA → Base de conocimiento**:
1. **Conocimiento de plataforma** — manuales, FAQs, diccionarios
2. **Historial y reglas** — bugs históricos, features/mejoras, reglas de negocio

### Agregar o actualizar conocimiento

Desde **IA → Base de conocimiento**: subir a S3, ver/editar contenido y activar/desactivar documentos.
Los agentes (nombre, bienvenida, instrucciones, topK) se administran en **IA → Agentes** (Firestore `ai_agents`).

---

## Módulo IA (Chatbot, conocimiento e instrucciones)

El menú **IA** agrupa:
- **Chatbot** (`/ia/chatbot`): vista de chat del agente conversacional configurado (RAG)
- **Base de conocimiento** (`/ia/conocimiento`): catálogo por bloques (plataforma / historial y reglas)
- **Agentes** (`/ia/agentes`): registro de plantillas (chat, arquitecto de casos, personalizados)
- **Integración LLM** (`/ia/integracion-llm`): proveedor, API keys y modelo (`localStorage` → `qaScopeConfig`)

- **Modelo de IA**: `getLLMConfig()` lee la configuración guardada en **IA → Integración LLM**.
- **Historial de chat**: colecciones `ia_chat_conversations` / `ia_chat_messages` (migración automática desde `openlaila_*`).
- **Rol simulado**: reemplaza `{user_rol}` en las instrucciones; `{displayName}` en el mensaje de bienvenida.

---

## Integración LLM

La integración con proveedores se configura en **IA → Integración LLM** (almacenado en `localStorage` bajo `qaScopeConfig`). Soporta múltiples proveedores:

| Proveedor | Modelos disponibles | Notas |
|---|---|---|
| **OpenAI** | `gpt-4o-mini`, `gpt-4o`, `gpt-4-turbo`, `gpt-3.5-turbo` | Requiere API key |
| **DeepSeek** | `deepseek-chat`, `deepseek-reasoner` | Requiere API key |
| **Ollama Cloud** | Modelos locales expuestos vía API | Requiere URL del servidor |

> Si no hay proveedor configurado, el agente opera en **modo simulación** devolviendo casos de prueba básicos generados localmente.

---

## Variables de entorno (Firebase)

Crea un archivo `.env` en la raíz del proyecto:

```env
VITE_FIREBASE_API_KEY=tu_api_key
VITE_FIREBASE_AUTH_DOMAIN=tu_auth_domain
VITE_FIREBASE_PROJECT_ID=tu_project_id
VITE_FIREBASE_STORAGE_BUCKET=tu_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=tu_messaging_sender_id
VITE_FIREBASE_APP_ID=tu_app_id
```

---

## Tecnologías

| Tecnología | Uso |
|---|---|
| React + TypeScript | Framework principal |
| React-Admin | UI administrativa (List, Datagrid, Resources) |
| Material UI (MUI) | Componentes de interfaz |
| Vite | Bundler |
| Firebase (Firestore + Auth) | Base de datos y autenticación |
| OpenAI API | LLM para generación de casos de prueba |
| BM25 (TypeScript) | Retrieval del knowledge base en el browser |
| Playwright | Automatización de pruebas |
| Socket.io | Logs en tiempo real para automatización |
| Express | Servidor de ejecución local |

---

## Instalación

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev

# Iniciar servidor de automatización (necesario para correr tests)
npm run automation:server

# Construir para producción
npm run build
```

---

## Estructura relevante del proyecto

```
src/
├── components/
│   ├── navigation/AppMenu.tsx   ← Menú principal
│   └── TestCases/               ← Componentes de pruebas manuales
├── pages/
│   ├── AutomationRunner/        ← Módulo de Automatización
│   ├── TestResults/             ← Vista de Resultados (Manual/Auto)
│   └── Configuration/           ← Configuración global
├── firebase/
│   ├── dataProvider.ts          ← Adaptador de datos para Firestore
│   └── fixAutomationData.ts     ← Script de sincronización de tests
├── automation-server.js         ← Servidor local de ejecución
├── firestore.rules              ← Reglas de acceso Firestore
├── playwright.config.ts         ← Configuración de Playwright
└── .env.automation.example      ← Plantilla (copiar a .env.automation local)
```
