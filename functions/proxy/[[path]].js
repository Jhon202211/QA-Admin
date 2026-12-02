/**
 * Cloudflare Pages Function — Proxy LLM
 *
 * Intercepta /proxy/{service}/{...resto} y reenvía la petición al
 * endpoint real del proveedor LLM correspondiente.
 */

const SERVICE_URLS = {
  openai: 'https://api.openai.com',
  ollama: 'https://ollama.com',
  deepseek: 'https://api.deepseek.com',
  groq: 'https://api.groq.com',
};

const CORS_METHODS = 'GET, POST, PUT, DELETE, OPTIONS';
const CORS_HEADERS = 'Content-Type, Authorization';

function parseAllowedOrigins(env) {
  const raw = env?.ALLOWED_ORIGINS?.trim() ?? '';
  if (!raw) return [];
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
}

function resolveAllowedOrigin(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return null;

  const allowed = parseAllowedOrigins(env);
  if (allowed.length > 0) {
    return allowed.includes(origin) ? origin : null;
  }

  // Sin lista configurada: permitir localhost para desarrollo/preview
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return origin;
  }

  return null;
}

function buildCorsHeaders(allowedOrigin) {
  const headers = {
    'Access-Control-Allow-Methods': CORS_METHODS,
    'Access-Control-Allow-Headers': CORS_HEADERS,
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
    headers.Vary = 'Origin';
  }
  return headers;
}

export async function onRequest(context) {
  const { request, params, env } = context;
  const allowedOrigin = resolveAllowedOrigin(request, env);
  const corsHeaders = buildCorsHeaders(allowedOrigin);

  if (request.method === 'OPTIONS') {
    if (!allowedOrigin) {
      return new Response(null, { status: 403 });
    }
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const pathParts = params.path ?? [];
  const [service, ...rest] = pathParts;

  const baseUrl = SERVICE_URLS[service];
  if (!baseUrl) {
    return new Response(
      JSON.stringify({ error: `Servicio desconocido: ${service}` }),
      {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      },
    );
  }

  const targetUrl = `${baseUrl}/${rest.join('/')}`;

  const forwardHeaders = new Headers();
  const auth = request.headers.get('Authorization');
  const contentType = request.headers.get('Content-Type');
  if (auth) forwardHeaders.set('Authorization', auth);
  if (contentType) forwardHeaders.set('Content-Type', contentType);

  let upstream;
  try {
    upstream = await fetch(targetUrl, {
      method: request.method,
      headers: forwardHeaders,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: `Error al contactar ${service}: ${err.message}` }),
      { status: 502, headers: { 'Content-Type': 'application/json', ...corsHeaders } },
    );
  }

  const responseHeaders = new Headers(upstream.headers);
  Object.entries(corsHeaders).forEach(([k, v]) => responseHeaders.set(k, v));

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}