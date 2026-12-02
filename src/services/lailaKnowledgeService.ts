/**
 * Índice RAG unificado: mismo catálogo y BM25 que `knowledgeService`.
 * @deprecated Importa `knowledgeService` en código nuevo.
 */
export { knowledgeService, knowledgeService as lailaKnowledgeService } from './knowledgeService';
export type { KnowledgeChunk } from './knowledgeService';