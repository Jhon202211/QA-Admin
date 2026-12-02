import { callChatCompletion, getLLMConfig } from './aiService';
import type { ChatMessage } from './aiService';
import { lailaKnowledgeService } from './lailaKnowledgeService';
import {
  BUILTIN_CHAT_AGENT_ID,
  getAiAgent,
  invalidateAgentCache,
  loadAgentInstructions,
} from './aiAgentsService';
import type { LailaMessage } from '../types/openLaila';

/**
 * Fallback usado solo si no hay instrucciones guardadas en Firestore.
 */
const FALLBACK_INSTRUCTIONS = `Eres el asistente virtual de soporte configurado en QAScope.

Tu objetivo es ayudar a los usuarios de la plataforma respondiendo sus dudas de forma clara, amable y profesional, basándote PRINCIPALMENTE en la base de conocimiento que se te proporciona como contexto.

Reglas:
- Responde siempre en español.
- Si la respuesta está en el contexto proporcionado, básate en él y cita el documento fuente entre corchetes cuando sea relevante (ej: "[manual_usuario.md]").
- Si la pregunta no puede responderse con el contexto disponible, dilo honestamente y sugiere contactar al equipo de soporte humano; no inventes información.
- Sé conciso pero completo. Usa listas o pasos numerados cuando ayuden a la claridad.
- Mantén un tono cercano y servicial, como el de una asistente de soporte experta.`;

export type LailaUserRole =
  | 'admin'
  | 'property_owner'
  | 'coordinador'
  | 'recepcion'
  | 'centro_control'
  | 'empleado';

export const LAILA_USER_ROLE_LABELS: Record<LailaUserRole, string> = {
  admin: 'Admin',
  property_owner: 'Property Owner',
  coordinador: 'Coordinador',
  recepcion: 'Recepción',
  centro_control: 'Centro de Control',
  empleado: 'Empleado',
};

const MAX_HISTORY_MESSAGES = 16;

// Cache en memoria durante la sesión; invalidar tras editar en admin.
let instructionsPromise: Promise<string> | null = null;

async function loadInstructions(): Promise<string> {
  if (!instructionsPromise) {
    instructionsPromise = loadAgentInstructions(BUILTIN_CHAT_AGENT_ID)
      .then((content) => content.trim() || FALLBACK_INSTRUCTIONS)
      .catch(() => FALLBACK_INSTRUCTIONS);
  }
  return instructionsPromise;
}

/** Invalida el cache de instrucciones (llamar tras guardar en admin). */
export function invalidateLailaInstructionsCache(): void {
  instructionsPromise = null;
  invalidateAgentCache(BUILTIN_CHAT_AGENT_ID);
}

function buildSystemPrompt(
  instructions: string,
  userRole: LailaUserRole,
  contextChunks: { source: string; content: string }[]
): string {
  const withRole = instructions.replace(/\{user_rol\}/g, LAILA_USER_ROLE_LABELS[userRole]);

  if (contextChunks.length === 0) return withRole;

  const contextSection =
    '\n\n# CONTEXTO RECUPERADO DE LA BASE DE CONOCIMIENTO\n' +
    contextChunks.map((c) => `[${c.source}]\n${c.content}`).join('\n\n---\n\n');

  return withRole + contextSection;
}

export interface LailaReply {
  content: string;
  sources: string[];
}

/**
 * Genera la respuesta del agente conversacional para un nuevo mensaje del usuario,
 * recuperando contexto relevante de la base de conocimiento (BM25) y usando
 * el mismo proveedor/modelo de IA configurado para "Pruebas manuales".
 *
 * Las pautas de comportamiento se cargan desde Firestore
 * (`laila_agent_config/instructions`) con fallback al asset estático.
 */
export const askLaila = async (
  userMessage: string,
  history: LailaMessage[],
  userRole: LailaUserRole = 'empleado',
  topK?: number
): Promise<LailaReply> => {
  const chatAgent = await getAiAgent(BUILTIN_CHAT_AGENT_ID);
  const ragTopK = topK ?? chatAgent.ragTopK;
  const [instructions, contextChunks] = await Promise.all([
    loadInstructions(),
    lailaKnowledgeService.retrieve(userMessage, ragTopK),
  ]);
  const sources = Array.from(new Set(contextChunks.map((c) => c.source)));

  const config = getLLMConfig();

  if (!config) {
    return {
      content:
        'Todavía no tengo un modelo de IA configurado. Pide a un administrador que active y configure la integración en **IA → Integración LLM**. Mientras tanto, no puedo responder preguntas basadas en la base de conocimiento.',
      sources: [],
    };
  }

  const recentHistory = history.slice(-MAX_HISTORY_MESSAGES);
  const messages: ChatMessage[] = [
    { role: 'system', content: buildSystemPrompt(instructions, userRole, contextChunks) },
    ...recentHistory.map((m) => ({ role: m.role, content: m.content } as ChatMessage)),
    { role: 'user', content: userMessage },
  ];

  const content = await callChatCompletion(messages, config);
  return { content, sources };
};
