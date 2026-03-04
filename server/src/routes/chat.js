const express = require('express');
const agentService = require('../agent');
const legacyChat = require('../services/chat');
const logger = require('../utils/logger');

const router = express.Router();

/**
 * POST /api/chat
 * Body: { message: string, city?: string, history?: Array<{role, text}> }
 * Returns: { reply: string, type: string, toolActions?: Array }
 *
 * Uses AI agent (Gemini + LangGraph) if available,
 * falls back to legacy rule-based chat otherwise.
 */
router.post('/', async (req, res) => {
    try {
        const { message, city, history } = req.body;

        if (!message || typeof message !== 'string' || message.trim().length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Message is required and must be a non-empty string',
            });
        }

        if (message.length > 500) {
            return res.status(400).json({
                success: false,
                error: 'Message must be 500 characters or fewer',
            });
        }

        let result;

        // Try AI agent first
        if (agentService.isAgentAvailable()) {
            logger.info('Using AI agent for chat');
            try {
                result = await agentService.processMessage(message.trim(), history || []);
            } catch (agentError) {
                logger.error('AI agent failed, falling back to legacy chat', {
                    error: agentError.message,
                });
                // Fall back to legacy on agent error
                result = null;
            }
        }

        // Fallback to legacy rule-based chat
        if (!result) {
            logger.info('Using legacy rule-based chat');
            result = await legacyChat.processMessage(message.trim(), city);
        }

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        logger.error('POST /api/chat failed', { error: error.message });
        res.status(500).json({
            success: false,
            error: 'Failed to process chat message',
        });
    }
});

module.exports = router;
