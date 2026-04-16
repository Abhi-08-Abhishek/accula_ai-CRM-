// src/services/whatsapp/VoiceToTextService.js
import { BaseAIService } from "../ai/BaseAIService.js";
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('voice-to-text-service');

/**
 * VoiceToTextService - Transcribes WhatsApp voice notes using Gemini 2.0 Flash.
 * Extends BaseAIService for unified API handling and audit logging.
 */
export class VoiceToTextService extends BaseAIService {
    constructor() {
        super("VoiceToTextService");
    }

    /**
     * Transcribe WhatsApp Audio message buffer
     * @param {Buffer} audioBuffer - Raw audio data
     * @param {string} mimeType - e.g. 'audio/ogg; codecs=opus'
     * @param {string} companyId - Multi-tenancy context
     * @returns {Promise<string>} Transcribed text
     */
    async transcribeAudio(audioBuffer, mimeType = 'audio/ogg', companyId) {
        if (!companyId) {
            logger.warn("⚠️ Transcription called without companyId. Auditing will be limited.");
        }

        try {
            logger.info(`🎙️ [${companyId || 'UNKNOWN'}] Transcribing audio buffer (${audioBuffer.length} bytes)`);

            const base64Audio = audioBuffer.toString('base64');
            const prompt = "Transcribe the following audio message precisely. Only return the transcription content, no preamble.";

            const result = await this.executeQuery(prompt, {
                companyId: companyId || "SYSTEM_VOICE",
                intent: "voice_transcription",
                imageData: base64Audio, // Gemini treats audio as multimodal input via the same channel
                useFastModel: true      // Gemini 2.0 Flash is fast and cheap
            });

            return result.text?.trim() || "Transcription failed.";
        } catch (error) {
            logger.error(`[WhatsApp-Voice] ❌ Transcription failed: ${error.message}`);
            throw error;
        }
    }
}

export const voiceToTextService = new VoiceToTextService();
export default voiceToTextService;
