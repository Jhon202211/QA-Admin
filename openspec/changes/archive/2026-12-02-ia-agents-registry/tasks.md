## 1. Data layer

- [x] 1.1 Firestore `ai_agents` with seed/migration from `laila_agent_config`
- [x] 1.2 Move test-case instructions to DB; JSON contract fixed in code
- [x] 1.3 Rename chat collections to `ia_chat_*` with one-time migration

## 2. Services

- [x] 2.1 Unified knowledge index (single BM25)
- [x] 2.2 Chat + test generation load agents from `aiAgentsService`
- [x] 2.3 Strip LLM fields from Configuración save/state

## 3. UI

- [x] 3.1 Hub IA → Agentes (list + detail)
- [x] 3.2 Routes/menu; redirect legacy `/ia/instrucciones`