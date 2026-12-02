/** URL del API local de Playwright (solo desarrollo). */
export const AUTOMATION_API_BASE_URL =
  (import.meta.env.VITE_AUTOMATION_API_URL as string | undefined)?.trim() ||
  'http://127.0.0.1:9000/api/tests';

export const AUTOMATION_SOCKET_URL =
  (import.meta.env.VITE_AUTOMATION_SOCKET_URL as string | undefined)?.trim() ||
  'http://127.0.0.1:9000';

const automationToken = (import.meta.env.VITE_AUTOMATION_SERVER_TOKEN as string | undefined)?.trim() ?? '';

export function automationAuthHeaders(extra?: HeadersInit): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (automationToken) {
    headers.Authorization = `Bearer ${automationToken}`;
  }
  return { ...headers, ...(extra as Record<string, string> | undefined) };
}