// src/services/chatbot/VectorService.js
import { BaseAIService } from "../ai/BaseAIService.js";
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('VectorService');

/**
 * VectorService - Handles text embeddings and semantic search.
 * Extends BaseAIService for unified audit logging.
 */
export class VectorService extends BaseAIService {
    constructor() {
        super("VectorService");
    }

    /**
     * Generate embedding for a given text
     * @param {string} text - Text to embed
     * @param {string} companyId - Context for multi-tenancy
     */
    async generateEmbedding(text, companyId) {
        try {
            return await super.generateEmbedding(text, companyId);
        } catch (error) {
            logger.error(`Embedding failed: ${error.message}`);
            return null;
        }
    }

    /**
     * Calculate cosine similarity between two vectors
     */
    cosineSimilarity(vecA, vecB) {
        if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
        let dotProduct = 0, normA = 0, normB = 0;
        for (let i = 0; i < vecA.length; i++) {
            dotProduct += vecA[i] * vecB[i];
            normA += vecA[i] * vecA[i];
            normB += vecB[i] * vecB[i];
        }
        return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
    }

    /**
     * Search for most relevant chunks
     */
    async findRelevantChunks(queryEmbedding, chunks, topK = 3) {
        if (!queryEmbedding || !chunks || chunks.length === 0) return [];

        const scoredChunks = chunks.map(chunk => {
            if (!chunk.embedding) return { ...chunk, score: 0 };

            // Handle JSON/Array parsing
            const chunkVector = Array.isArray(chunk.embedding)
                ? chunk.embedding
                : (typeof chunk.embedding === 'string' ? JSON.parse(chunk.embedding) : []);

            return {
                ...chunk,
                score: this.cosineSimilarity(queryEmbedding, chunkVector)
            };
        });

        return scoredChunks
            .filter(c => c.score > 0.3)
            .sort((a, b) => b.score - a.score)
            .slice(0, topK);
    }
}

let instance = null;
export const getVectorService = () => {
    if (!instance) instance = new VectorService();
    return instance;
};

export default getVectorService;
