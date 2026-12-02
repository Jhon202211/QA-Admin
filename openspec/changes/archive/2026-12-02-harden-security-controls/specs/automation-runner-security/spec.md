# Spec Delta

## Purpose

Garantiza que el servidor local que ejecuta Playwright no pueda ser abusado desde la red para ejecutar comandos arbitrarios ni lanzar tests no permitidos.

## ADDED Requirements

### Requirement: Servidor acotado a localhost por defecto
El servidor de automatización SHALL escuchar en `127.0.0.1` por defecto. Un bind a todas las interfaces SHALL requerir variable de entorno explícita y advertencia en logs al arrancar.

#### Scenario: Arranque por defecto
- **WHEN** el desarrollador ejecuta `npm run automation:server` sin variables de bind
- **THEN** el servidor solo acepta conexiones desde la máquina local

### Requirement: Autenticación en endpoints de ejecución
Los endpoints que listan o ejecutan tests SHALL exigir un token compartido vía cabecera `Authorization: Bearer <token>` o equivalente configurado en variable de entorno del servidor y en el frontend en tiempo de desarrollo.

#### Scenario: Petición sin token
- **WHEN** un cliente HTTP llama a `POST /tests/execute` sin token válido
- **THEN** el servidor responde 401 y no inicia Playwright

#### Scenario: Petición con token válido
- **WHEN** el frontend de QAScope envía el token configurado en su entorno de desarrollo
- **THEN** el servidor acepta la ejecución si el resto de validaciones pasa

### Requirement: Validación estricta del archivo de test
El parámetro `test_file` SHALL coincidir con el patrón `^[a-zA-Z0-9._-]+\.spec\.ts$` y SHALL resolverse únicamente dentro del directorio `automation/tests` sin salir por path traversal.

#### Scenario: Nombre con caracteres de shell
- **WHEN** el cuerpo incluye `test_file` con `;`, espacios, rutas `../` u otros caracteres no permitidos
- **THEN** el servidor responde 400 y no invoca el intérprete de comandos

#### Scenario: Archivo permitido
- **WHEN** el cuerpo incluye `test_file` igual a `login.spec.ts` y el archivo existe en `automation/tests`
- **THEN** el servidor inicia la ejecución de Playwright para ese archivo

### Requirement: Ejecución sin shell interpretable
El servidor SHALL invocar Playwright mediante `execFile` o equivalente con argumentos en array, sin concatenar `test_file` en una cadena ejecutada por shell.

#### Scenario: Mitigación de inyección
- **WHEN** se procesa una solicitud de ejecución válida
- **THEN** el proceso hijo se crea sin pasar por `/bin/sh -c` con entrada libre del usuario