export type LlmProvider = 'openai' | 'ollama_cloud' | 'deepseek' | 'groq';

export interface QaScopeLlmConfig {
  llmEnabled: boolean;
  llmProvider: LlmProvider;
  openaiEnabled: boolean;
  openaiApiKey: string;
  openaiModel: string;
  ollamaApiKey: string;
  ollamaModel: string;
  ollamaBaseUrl: string;
  deepseekApiKey: string;
  deepseekModel: string;
  deepseekBaseUrl: string;
  groqApiKey: string;
  groqModel: string;
}

export const DEFAULT_LLM_CONFIG: QaScopeLlmConfig = {
  llmEnabled: false,
  llmProvider: 'openai',
  openaiEnabled: false,
  openaiApiKey: '',
  openaiModel: 'gpt-4o-mini',
  ollamaApiKey: '',
  ollamaModel: 'llama3.2',
  ollamaBaseUrl: 'https://ollama.com/v1',
  deepseekApiKey: '',
  deepseekModel: 'deepseek-chat',
  deepseekBaseUrl: 'https://api.deepseek.com/v1',
  groqApiKey: '',
  groqModel: 'llama-3.3-70b-versatile',
};

const STORAGE_KEY = 'qaScopeConfig';

export const loadQaScopeConfigRaw = (): Record<string, unknown> => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
};

export const loadLlmConfigFromStorage = (): QaScopeLlmConfig => {
  const saved = loadQaScopeConfigRaw();
  return {
    ...DEFAULT_LLM_CONFIG,
    llmEnabled: Boolean(saved.llmEnabled ?? saved.openaiEnabled ?? false),
    llmProvider: (saved.llmProvider as LlmProvider) ?? DEFAULT_LLM_CONFIG.llmProvider,
    openaiEnabled: Boolean(saved.llmEnabled ?? saved.openaiEnabled ?? false),
    openaiApiKey: String(saved.openaiApiKey ?? ''),
    openaiModel: String(saved.openaiModel ?? DEFAULT_LLM_CONFIG.openaiModel),
    ollamaApiKey: String(saved.ollamaApiKey ?? ''),
    ollamaModel: String(saved.ollamaModel ?? DEFAULT_LLM_CONFIG.ollamaModel),
    ollamaBaseUrl: String(saved.ollamaBaseUrl ?? DEFAULT_LLM_CONFIG.ollamaBaseUrl),
    deepseekApiKey: String(saved.deepseekApiKey ?? ''),
    deepseekModel: String(saved.deepseekModel ?? DEFAULT_LLM_CONFIG.deepseekModel),
    deepseekBaseUrl: String(saved.deepseekBaseUrl ?? DEFAULT_LLM_CONFIG.deepseekBaseUrl),
    groqApiKey: String(saved.groqApiKey ?? ''),
    groqModel: String(saved.groqModel ?? DEFAULT_LLM_CONFIG.groqModel),
  };
};

export const saveLlmConfigToStorage = (llm: QaScopeLlmConfig): void => {
  const merged = {
    ...loadQaScopeConfigRaw(),
    ...llm,
    openaiEnabled: llm.llmEnabled,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
};

export const DEFAULT_CHAT_WELCOME_TEMPLATE =
  '¡Hola! Soy **{displayName}**. Puedo responder preguntas basándome en la base de conocimiento de la aplicación bajo prueba. ¿En qué puedo ayudarte hoy?';

export const DEFAULT_CHAT_DISPLAY_NAME = 'Asistente';

export function applyDisplayNameTemplate(template: string, displayName: string): string {
  return template.replace(/\{displayName\}/g, displayName);
}