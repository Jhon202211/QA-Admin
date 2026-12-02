# Spec Delta

## Purpose

Define qué secretos y archivos sensibles no deben versionarse y cómo el equipo configura credenciales de automatización y entorno sin filtrarlas en el repositorio.

## ADDED Requirements

### Requirement: Archivos de credenciales excluidos del repositorio
El proyecto SHALL mantener en `.gitignore` los archivos que contienen secretos de entorno (`.env`, variantes locales y `.env.automation`) y SHALL NOT commitear contraseñas, API keys ni claves AWS en el historial de Git.

#### Scenario: Plantilla sin secretos
- **WHEN** un desarrollador clona el repositorio
- **THEN** encuentra `.env.example` y `.env.automation.example` con placeholders, sin valores reales de contraseña

#### Scenario: Automatización local
- **WHEN** un desarrollador configura Playwright contra un entorno remoto
- **THEN** copia `.env.automation.example` a `.env.automation` local ignorado por Git y no sube ese archivo al remoto

### Requirement: Documentación de rotación tras exposición
El proyecto SHALL documentar en README los pasos para rotar credenciales de prueba del entorno apuntado por `BASE_URL` cuando un archivo de automatización pudo haberse versionado o filtrado.

#### Scenario: Credencial expuesta en Git
- **WHEN** se detecta que credenciales de automatización estuvieron en el historial de Git
- **THEN** la documentación indica rotar usuarios/contraseñas en el entorno de pruebas y revocar accesos afectados

### Requirement: Sin secretos en artefactos de build del cliente
El build de producción del frontend SHALL NOT embeder `.env` con secretos de servidor ni claves AWS en el bundle servido al navegador; solo variables `VITE_*` públicas de Firebase según modelo de Firebase client SDK.

#### Scenario: Build de producción
- **WHEN** se ejecuta `npm run build`
- **THEN** el artefacto resultante no contiene el contenido de `.env.automation` ni secretos AWS de configuración de usuario