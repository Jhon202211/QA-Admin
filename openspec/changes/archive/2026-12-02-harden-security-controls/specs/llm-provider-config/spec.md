# Spec Delta

## MODIFIED Requirements

### Requirement: Enrutamiento de Groq por proxy
El sistema SHALL enrutar las peticiones a Groq a través del proxy de la aplicación (`/proxy/groq`) cuando la URL base configurada es la URL por defecto de Groq, tanto en desarrollo (Vite) como en producción (Cloudflare Pages Functions). En producción, el proxy SHALL NOT responder con `Access-Control-Allow-Origin: *` para orígenes arbitrarios; solo SHALL permitir los orígenes de despliegue configurados de QAScope (variable de entorno o lista documentada).

#### Scenario: Petición desde el navegador en desarrollo
- **WHEN** el usuario genera casos con Groq en el servidor de desarrollo
- **THEN** la petición sale hacia `/proxy/groq` y el proxy la reenvía a `https://api.groq.com`, sin error de CORS para el origen localhost de Vite

#### Scenario: Petición desde producción
- **WHEN** el usuario genera casos con Groq en la versión desplegada
- **THEN** la función de proxy reenvía la petición a `https://api.groq.com` y devuelve la respuesta al navegador

#### Scenario: Origen no autorizado en producción
- **WHEN** un sitio web externo intenta llamar al proxy LLM desplegado con credenciales de otro usuario
- **THEN** el proxy responde sin cabeceras CORS que habiliten la lectura de la respuesta desde ese origen

## ADDED Requirements

### Requirement: Proxy LLM con CORS restringido en producción
Para cada servicio proxy (`openai`, `ollama`, `deepseek`, `groq`), el proxy en producción SHALL reflejar `Access-Control-Allow-Origin` solo para orígenes en una lista de permitidos derivada de configuración de despliegue.

#### Scenario: Origen de producción permitido
- **WHEN** el frontend desplegado en el dominio oficial solicita `/proxy/openai/v1/chat/completions`
- **THEN** la respuesta incluye CORS válido para ese dominio

#### Scenario: Origen localhost en desarrollo
- **WHEN** Vite sirve la app en `http://localhost:3000`
- **THEN** el proxy de desarrollo sigue permitiendo ese origen para no romper el flujo local