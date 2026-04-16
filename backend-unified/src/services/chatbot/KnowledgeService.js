// src/services/chatbot/KnowledgeService.js
import prisma from '../../utils/prisma.js';
import { getVectorService } from './VectorService.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('KnowledgeService');

export class KnowledgeService {
    constructor() {
        this.vectorService = getVectorService();
    }

    /**
     * Add a document to the Knowledge Base
     */
    async addDocument(companyId, title, content, tags = [], entityInfo = {}) {
        const { vendorId, customerId } = entityInfo;
        try {
            // 1. Create KnowledgeBase record
            const kb = await prisma.knowledgeBase.create({
                data: {
                    companyId,
                    vendorId: vendorId || null,
                    customerId: customerId || null,
                    title,
                    content,
                    tags
                }
            });

            // 2. Chunk the content (simple character based chunking for now)
            const chunks = this._chunkText(content, 1000, 200);

            // 3. Generate embeddings and save chunks
            for (const chunkText of chunks) {
                const embedding = await this.vectorService.generateEmbedding(chunkText);
                await prisma.knowledgeChunk.create({
                    data: {
                        knowledgeBaseId: kb.id,
                        content: chunkText,
                        embedding: embedding // Storing as Json
                    }
                });
            }

            logger.info(`✅ Indexed document: ${title} (${chunks.length} chunks)`);
            return kb;
        } catch (error) {
            logger.error(`Failed to add document: ${error.message}`);
            throw error;
        }
    }

    /**
     * Retrieve relevant knowledge for a query
     */
    async retrieveRelevantKnowledge(companyId, query, entityInfo = {}) {
        const { vendorId, customerId, isAdmin = false } = entityInfo;
        try {
            // 1. Build strict role-based filter
            const kbFilter = { companyId };

            if (!isAdmin) {
                if (vendorId) {
                    kbFilter.OR = [
                        { vendorId: null, customerId: null }, // Global
                        { vendorId } // Vendor-specific
                    ];
                } else if (customerId) {
                    kbFilter.OR = [
                        { vendorId: null, customerId: null }, // Global
                        { customerId } // Customer-specific
                    ];
                } else {
                    // Default to only global if no role provided
                    kbFilter.vendorId = null;
                    kbFilter.customerId = null;
                }
            }
            // If isAdmin, we stay with just { companyId } to see everything

            // 1.5. Extract keywords from query for pre-filtering
            const keywords = this._extractTopics(query);

            let allChunks = await prisma.knowledgeChunk.findMany({
                where: {
                    knowledgeBase: kbFilter,
                    OR: keywords.length > 0 ? [
                        { content: { contains: query.split(' ')[0], mode: 'insensitive' } },
                        ...keywords.map(k => ({ content: { contains: k, mode: 'insensitive' } }))
                    ] : undefined
                },
                include: { knowledgeBase: true },
                take: 50 // Limit the pool for in-memory vector search
            });

            // RELAXATION: If no keywords match, fallback to the 30 most recent context-relative chunks
            if (allChunks.length < 5) {
                logger.info(`🔍 Keyword search for "${query}" yield only ${allChunks.length} results. Fetching recent context for fallback.`);
                const recentChunks = await prisma.knowledgeChunk.findMany({
                    where: { knowledgeBase: kbFilter },
                    include: { knowledgeBase: true },
                    orderBy: { createdAt: 'desc' },
                    take: 30
                });

                // Combine and de-duplicate by ID
                const chunkIds = new Set(allChunks.map(c => c.id));
                recentChunks.forEach(rc => {
                    if (!chunkIds.has(rc.id)) {
                        allChunks.push(rc);
                        chunkIds.add(rc.id);
                    }
                });
            }

            if (allChunks.length === 0) return [];

            // 2. Embed the query
            const queryEmbedding = await this.vectorService.generateEmbedding(query);
            if (!queryEmbedding) return [];

            // 3. Find top K matches
            const relevantChunks = await this.vectorService.findRelevantChunks(queryEmbedding, allChunks, 3);

            return relevantChunks.map(c => ({
                text: c.content,
                source: c.knowledgeBase.title,
                score: c.score
            }));
        } catch (error) {
            logger.error(`Knowledge retrieval failed: ${error.message}`);
            return [];
        }
    }

    /**
     * Semantic text chunker - respects paragraph and sentence boundaries
     * @param {string} text - The text to chunk
     * @param {number} targetSize - Target chunk size in characters (default 1000)
     * @param {number} overlapSentences - Number of sentences to overlap (default 1)
     * @returns {string[]} Array of semantically coherent chunks
     */
    _chunkText(text, targetSize = 1000, overlapSentences = 1) {
        if (!text || text.trim().length === 0) return [];

        // Step 1: Split into paragraphs (preserve semantic blocks)
        const paragraphs = text.split(/\n\n+/).filter(p => p.trim().length > 0);

        // Step 2: Further split long paragraphs into sentences
        const sentenceRegex = /(?<=[.!?])\s+(?=[A-Z])/g;
        const allSentences = [];

        for (const para of paragraphs) {
            const sentences = para.split(sentenceRegex).filter(s => s.trim().length > 0);
            // Tag first sentence of each paragraph to preserve structure
            sentences.forEach((s, i) => {
                allSentences.push({
                    text: s.trim(),
                    isParaStart: i === 0
                });
            });
        }

        if (allSentences.length === 0) return [text.trim()];

        // Step 3: Build chunks by combining sentences up to target size
        const chunks = [];
        let currentChunk = [];
        let currentLength = 0;

        for (let i = 0; i < allSentences.length; i++) {
            const sentence = allSentences[i];
            const sentenceLength = sentence.text.length;

            // Start a new chunk if:
            // - Adding this sentence would exceed target AND we have content
            // - Or we're at a paragraph boundary with decent content
            const wouldExceed = currentLength + sentenceLength > targetSize && currentChunk.length > 0;
            const atParaBoundary = sentence.isParaStart && currentLength > targetSize * 0.5;

            if (wouldExceed || atParaBoundary) {
                // Save current chunk
                chunks.push(currentChunk.map(s => s.text).join(' '));

                // Start new chunk with overlap (last N sentences from previous)
                const overlapStart = Math.max(0, currentChunk.length - overlapSentences);
                currentChunk = currentChunk.slice(overlapStart);
                currentLength = currentChunk.reduce((sum, s) => sum + s.text.length, 0);
            }

            currentChunk.push(sentence);
            currentLength += sentenceLength;
        }

        // Don't forget the last chunk
        if (currentChunk.length > 0) {
            chunks.push(currentChunk.map(s => s.text).join(' '));
        }

        // Step 4: Merge any tiny chunks with neighbors
        const mergedChunks = [];
        for (let i = 0; i < chunks.length; i++) {
            if (chunks[i].length < targetSize * 0.3 && mergedChunks.length > 0) {
                // Merge with previous chunk
                mergedChunks[mergedChunks.length - 1] += ' ' + chunks[i];
            } else {
                mergedChunks.push(chunks[i]);
            }
        }

        logger.debug(`📄 Semantic chunking: ${text.length} chars → ${mergedChunks.length} chunks`);
        return mergedChunks;
    }

    /**
     * Extract key topics/entities from text for better retrieval
     * Used to enrich chunk metadata
     */
    _extractTopics(text) {
        // Simple keyword extraction (TF-IDF would be better with a library)
        const stopWords = new Set(['the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'shall', 'can', 'of', 'to', 'in', 'for', 'on', 'with', 'at', 'by', 'from', 'as', 'into', 'through', 'during', 'before', 'after', 'above', 'below', 'between', 'under', 'again', 'further', 'then', 'once', 'here', 'there', 'when', 'where', 'why', 'how', 'all', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just', 'also', 'now', 'and', 'but', 'or', 'if', 'because', 'until', 'while', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'what', 'which', 'who', 'whom']);

        const words = text.toLowerCase()
            .replace(/[^\w\s]/g, '')
            .split(/\s+/)
            .filter(w => w.length > 3 && !stopWords.has(w));

        // Count frequency
        const freq = {};
        words.forEach(w => { freq[w] = (freq[w] || 0) + 1; });

        // Return top 5 keywords by frequency
        return Object.entries(freq)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([word]) => word);
    }
}

let instance = null;
export const getKnowledgeService = () => {
    if (!instance) instance = new KnowledgeService();
    return instance;
};
