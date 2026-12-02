import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { isCurrentUserAdmin } from '../firebase/permissions';
import { TEST_CASE_AGENT_INSTRUCTIONS_SEED } from '../constants/testCaseAgentPrompt';
import {
  DEFAULT_CHAT_DISPLAY_NAME,
  DEFAULT_CHAT_WELCOME_TEMPLATE,
} from '../utils/qaScopeConfigStorage';

export const AI_AGENTS_COLLECTION = 'ai_agents';

export type AiAgentType = 'conversational' | 'test_case_generator' | 'custom';

export const BUILTIN_CHAT_AGENT_ID = 'chat-default';
export const BUILTIN_TEST_CASE_AGENT_ID = 'test-case-architect';

export interface AiAgentRecord {
  id: string;
  type: AiAgentType;
  displayName: string;
  description: string;
  instructions: string;
  welcomeMessage: string;
  ragTopK: number;
  system: boolean;
  enabled: boolean;
  updatedAt: Date | null;
  source: 'firestore' | 'fallback';
}

export interface SaveAiAgentInput {
  displayName: string;
  description: string;
  instructions: string;
  welcomeMessage: string;
  ragTopK: number;
  enabled: boolean;
}

const CHAT_FALLBACK_INSTRUCTIONS = `Eres el asistente virtual de soporte configurado en QAScope.

Tu objetivo es ayudar a los usuarios respondiendo sus dudas de forma clara, amable y profesional, basándote PRINCIPALMENTE en la base de conocimiento que se te proporciona como contexto.

Reglas:
- Responde siempre en español.
- Si la respuesta está en el contexto proporcionado, básate en él y cita el documento fuente entre corchetes cuando sea relevante.
- Si la pregunta no puede responderse con el contexto disponible, dilo honestamente; no inventes información.
- Sé conciso pero completo.
- Mantén un tono cercano y servicial.`;

const mapAgentDoc = (id: string, data: Record<string, unknown>): AiAgentRecord => ({
  id,
  type: (data.type as AiAgentType) || 'custom',
  displayName: typeof data.displayName === 'string' ? data.displayName : '',
  description: typeof data.description === 'string' ? data.description : '',
  instructions: typeof data.instructions === 'string' ? data.instructions : '',
  welcomeMessage: typeof data.welcomeMessage === 'string' ? data.welcomeMessage : '',
  ragTopK: typeof data.ragTopK === 'number' ? data.ragTopK : 5,
  system: Boolean(data.system),
  enabled: data.enabled !== false,
  updatedAt: (data.updatedAt as { toDate?: () => Date })?.toDate?.() ?? null,
  source: 'firestore',
});

let seedPromise: Promise<void> | null = null;

async function migrateLegacyChatConfig(): Promise<void> {
  const legacySnap = await getDoc(doc(db, 'laila_agent_config', 'instructions'));
  if (!legacySnap.exists()) return;
  const data = legacySnap.data();
  const content = typeof data.content === 'string' ? data.content.trim() : '';
  if (!content) return;

  const chatRef = doc(db, AI_AGENTS_COLLECTION, BUILTIN_CHAT_AGENT_ID);
  const chatSnap = await getDoc(chatRef);
  if (chatSnap.exists() && (chatSnap.data().instructions as string)?.trim()) return;

  await setDoc(
    chatRef,
    {
      type: 'conversational',
      displayName:
        typeof data.displayName === 'string' && data.displayName.trim()
          ? data.displayName.trim()
          : DEFAULT_CHAT_DISPLAY_NAME,
      description: 'Agente conversacional del módulo Chat (RAG sobre la base de conocimiento).',
      instructions: content,
      welcomeMessage:
        typeof data.welcomeMessage === 'string' && data.welcomeMessage.trim()
          ? data.welcomeMessage
          : DEFAULT_CHAT_WELCOME_TEMPLATE,
      ragTopK: 5,
      system: true,
      enabled: true,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

async function seedBuiltinAgents(): Promise<void> {
  const chatRef = doc(db, AI_AGENTS_COLLECTION, BUILTIN_CHAT_AGENT_ID);
  const chatSnap = await getDoc(chatRef);
  if (!chatSnap.exists()) {
    await setDoc(chatRef, {
      type: 'conversational',
      displayName: DEFAULT_CHAT_DISPLAY_NAME,
      description: 'Agente conversacional del módulo Chat (RAG sobre la base de conocimiento).',
      instructions: CHAT_FALLBACK_INSTRUCTIONS,
      welcomeMessage: DEFAULT_CHAT_WELCOME_TEMPLATE,
      ragTopK: 5,
      system: true,
      enabled: true,
      updatedAt: serverTimestamp(),
    });
  }

  const testRef = doc(db, AI_AGENTS_COLLECTION, BUILTIN_TEST_CASE_AGENT_ID);
  const testSnap = await getDoc(testRef);
  if (!testSnap.exists()) {
    await setDoc(testRef, {
      type: 'test_case_generator',
      displayName: 'QA Test Case Architect',
      description: 'Genera casos de prueba estructurados desde historias de usuario (salida JSON).',
      instructions: TEST_CASE_AGENT_INSTRUCTIONS_SEED,
      welcomeMessage: '',
      ragTopK: 6,
      system: true,
      enabled: true,
      updatedAt: serverTimestamp(),
    });
  }

  await migrateLegacyChatConfig();
}

export async function ensureAiAgentsSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = seedBuiltinAgents().catch((e) => {
      seedPromise = null;
      throw e;
    });
  }
  return seedPromise;
}

export async function listAiAgents(): Promise<AiAgentRecord[]> {
  await ensureAiAgentsSeeded();
  const snap = await getDocs(collection(db, AI_AGENTS_COLLECTION));
  return snap.docs
    .map((d) => mapAgentDoc(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'es'));
}

export async function getAiAgent(agentId: string): Promise<AiAgentRecord> {
  await ensureAiAgentsSeeded();
  const snap = await getDoc(doc(db, AI_AGENTS_COLLECTION, agentId));
  if (snap.exists()) {
    const record = mapAgentDoc(snap.id, snap.data() as Record<string, unknown>);
    if (record.instructions.trim()) return record;
  }

  if (agentId === BUILTIN_CHAT_AGENT_ID) {
    return {
      id: agentId,
      type: 'conversational',
      displayName: DEFAULT_CHAT_DISPLAY_NAME,
      description: '',
      instructions: CHAT_FALLBACK_INSTRUCTIONS,
      welcomeMessage: DEFAULT_CHAT_WELCOME_TEMPLATE,
      ragTopK: 5,
      system: true,
      enabled: true,
      updatedAt: null,
      source: 'fallback',
    };
  }

  if (agentId === BUILTIN_TEST_CASE_AGENT_ID) {
    return {
      id: agentId,
      type: 'test_case_generator',
      displayName: 'QA Test Case Architect',
      description: '',
      instructions: TEST_CASE_AGENT_INSTRUCTIONS_SEED,
      welcomeMessage: '',
      ragTopK: 6,
      system: true,
      enabled: true,
      updatedAt: null,
      source: 'fallback',
    };
  }

  throw new Error(`Agente no encontrado: ${agentId}`);
}

export async function saveAiAgent(agentId: string, payload: SaveAiAgentInput): Promise<void> {
  const existing = await getDoc(doc(db, AI_AGENTS_COLLECTION, agentId));
  const isSystem = existing.exists() && Boolean(existing.data()?.system);
  if (isSystem && !(await isCurrentUserAdmin())) {
    throw new Error('Solo un administrador puede modificar agentes de sistema');
  }

  await setDoc(
    doc(db, AI_AGENTS_COLLECTION, agentId),
    {
      displayName: payload.displayName.trim(),
      description: payload.description.trim(),
      instructions: payload.instructions,
      welcomeMessage: payload.welcomeMessage,
      ragTopK: payload.ragTopK,
      enabled: payload.enabled,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function createCustomAiAgent(input: {
  id: string;
  displayName: string;
  description: string;
  type: AiAgentType;
}): Promise<void> {
  const ref = doc(db, AI_AGENTS_COLLECTION, input.id);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    throw new Error('Ya existe un agente con ese identificador');
  }
  await setDoc(ref, {
    type: input.type,
    displayName: input.displayName.trim(),
    description: input.description.trim(),
    instructions: '',
    welcomeMessage: '',
    ragTopK: 5,
    system: false,
    enabled: true,
    updatedAt: serverTimestamp(),
  });
}

const instructionsCache = new Map<string, Promise<string>>();

export async function loadAgentInstructions(agentId: string): Promise<string> {
  if (!instructionsCache.has(agentId)) {
    instructionsCache.set(
      agentId,
      getAiAgent(agentId).then((a) => {
        const text = a.instructions.trim();
        if (text) return text;
        if (agentId === BUILTIN_CHAT_AGENT_ID) return CHAT_FALLBACK_INSTRUCTIONS;
        if (agentId === BUILTIN_TEST_CASE_AGENT_ID) return TEST_CASE_AGENT_INSTRUCTIONS_SEED;
        return '';
      })
    );
  }
  return instructionsCache.get(agentId)!;
}

export function invalidateAgentCache(agentId?: string): void {
  if (agentId) {
    instructionsCache.delete(agentId);
    return;
  }
  instructionsCache.clear();
}