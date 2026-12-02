# Spec Delta

## Purpose

Establece reglas versionadas de Firestore y el comportamiento esperado cuando el cliente intenta leer o escribir datos fuera de su permiso.

## ADDED Requirements

### Requirement: Reglas versionadas en el repositorio
El proyecto SHALL incluir `firestore.rules` en el repositorio como fuente de verdad y SHALL documentar el comando o proceso para desplegarlas a Firebase.

#### Scenario: Revisión de cambios de acceso
- **WHEN** un desarrollador abre un pull request que toca datos sensibles
- **THEN** puede revisar diffs de `firestore.rules` junto al código del cliente

### Requirement: Conversaciones de chat aisladas por dueño
Las colecciones `ia_chat_conversations` e `ia_chat_messages` SHALL permitir lectura y escritura solo si `request.auth.uid` coincide con el `userId` del documento o subdocumento de conversación.

#### Scenario: Lectura de conversación ajena
- **WHEN** un usuario autenticado intenta leer mensajes de una conversación cuyo `userId` no es el suyo
- **THEN** Firestore deniega la operación

#### Scenario: Escritura en conversación propia
- **WHEN** un usuario autenticado escribe en su propia conversación
- **THEN** Firestore permite la operación

### Requirement: Agentes IA protegidos contra escritura estándar
Los documentos en `ai_agents` con campo `system: true` SHALL ser modificables solo por usuarios con claim o campo de rol `admin`. Los usuarios estándar SHALL poder leer agentes habilitados necesarios para el chat y la generación de casos.

#### Scenario: Usuario estándar edita agente de sistema
- **WHEN** un usuario sin rol admin intenta actualizar `chat-default`
- **THEN** Firestore deniega la escritura

#### Scenario: Admin actualiza instrucciones
- **WHEN** un usuario con rol admin actualiza un agente de sistema
- **THEN** Firestore permite la escritura

### Requirement: Colecciones operativas con autenticación mínima
Las colecciones usadas por automatización y QA (`test_results`, `automation`, `laila_knowledge_docs`, y el resto del data provider) SHALL requerir `request.auth != null` para lectura y escritura, salvo documentación explícita de excepciones públicas (ninguna por defecto).

#### Scenario: Acceso anónimo a test_results
- **WHEN** un cliente sin autenticación intenta `add` en `test_results`
- **THEN** Firestore deniega la operación