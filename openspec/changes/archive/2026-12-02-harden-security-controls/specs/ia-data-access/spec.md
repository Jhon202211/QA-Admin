# Spec Delta

## Purpose

Alinea el cliente con el modelo de permisos de Firestore para conversaciones y agentes IA, evitando IDOR aunque la UI solo muestre IDs propios.

## ADDED Requirements

### Requirement: Verificación de propiedad antes de mutar conversaciones
Las funciones del cliente que archivan, renombran o eliminan conversaciones SHALL comprobar que el documento de conversación pertenece al `uid` autenticado antes de invocar Firestore.

#### Scenario: Borrado con ID ajeno
- **WHEN** el código recibe un `conversationId` que no pertenece al usuario actual
- **THEN** la operación falla con error claro y no elimina datos ajenos

### Requirement: Suscripción a mensajes acotada al dueño
Las consultas en tiempo real de mensajes SHALL filtrar por `conversationId` y SHALL verificar que la conversación asociada pertenece al usuario autenticado antes de emitir eventos al UI.

#### Scenario: Suscripción legítima
- **WHEN** el usuario abre una conversación propia
- **THEN** recibe actualizaciones de mensajes de esa conversación

#### Scenario: Conversación inexistente o ajena
- **WHEN** el usuario intenta suscribirse a un `conversationId` que no es suyo
- **THEN** el cliente no muestra mensajes y reporta error de acceso

### Requirement: Escritura en agentes de sistema restringida en cliente
`saveAiAgent` SHALL rechazar actualizaciones sobre agentes marcados `system: true` si el usuario no tiene permisos de administrador según `authProvider.getPermissions` o claims de Firebase.

#### Scenario: Tester modifica chat-default
- **WHEN** un usuario sin permiso admin invoca guardado sobre el agente `chat-default`
- **THEN** el cliente rechaza la operación sin llamar a Firestore

### Requirement: Permisos de administrador derivados de identidad
El sistema SHALL resolver el rol `admin` desde custom claims de Firebase (`admin: true`) o documento de perfil autorizado, y SHALL propagarlo a `getPermissions` para que la UI oculte edición de agentes de sistema a no administradores.

#### Scenario: Usuario admin
- **WHEN** un usuario con claim `admin` inicia sesión
- **THEN** puede editar agentes de sistema y la configuración global de agentes

#### Scenario: Usuario estándar
- **WHEN** un usuario sin claim admin inicia sesión
- **THEN** puede usar chat y generación de casos pero no guardar agentes de sistema