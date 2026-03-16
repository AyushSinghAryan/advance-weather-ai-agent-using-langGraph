const { HumanMessage, AIMessage } = require('@langchain/core/messages');
const { createAgentGraph } = require('./graph');
const { allTools } = require('./tools');
const { extractCity } = require('../services/chat');
const logger = require('../utils/logger');

let agentGraph = null;
const toolMap = new Map(allTools.map((tool) => [tool.name, tool]));

function extractEmail(message) {
    const match = message.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    return match ? match[0] : undefined;
}

function shouldUseForecast(message) {
    return /\b(forecast|5[- ]?day|weekly|next few days|upcoming|this week)\b/i.test(message);
}

function shouldSendEmail(message) {
    return /\b(send|email|mail|share)\b/i.test(message);
}

function isWeatherQuery(message) {
    return /\b(weather|temperature|temp|rain|sun|snow|wind|humid|cloud|storm|forecast)\b/i.test(message);
}

async function executeToolByName(toolName, args) {
    const tool = toolMap.get(toolName);
    if (!tool) return null;

    const rawResult = await tool.invoke(args);
    let parsed = null;

    try {
        parsed = JSON.parse(rawResult);
    } catch {
        parsed = { success: true, message: String(rawResult) };
    }

    return {
        reply: parsed.message || 'Done.',
        type: 'agent_action',
        toolActions: [{ tool: toolName, args }],
        success: parsed.success !== false,
        parsed,
    };
}

async function tryFallbackToolExecution(message) {
    const city = extractCity(message, null);
    const recipientEmail = extractEmail(message);
    const wantsForecast = shouldUseForecast(message);

    if (shouldSendEmail(message) && city) {
        const toolName = wantsForecast ? 'send_forecast_email' : 'send_email';
        const args = recipientEmail ? { city, recipientEmail } : { city };
        return executeToolByName(toolName, args);
    }

    if (isWeatherQuery(message) && city) {
        const toolName = wantsForecast ? 'get_forecast' : 'get_weather';
        return executeToolByName(toolName, { city });
    }

    return null;
}

/**
 * Lazily initialize the agent graph
 */
function getGraph() {
    if (agentGraph === undefined || agentGraph === null) {
        agentGraph = createAgentGraph();
    }
    return agentGraph;
}

/**
 * Extract tool actions performed during the conversation
 */
function extractToolActions(messages) {
    const actions = [];
    for (const msg of messages) {
        if (msg.tool_calls && msg.tool_calls.length > 0) {
            for (const tc of msg.tool_calls) {
                actions.push({
                    tool: tc.name,
                    args: tc.args,
                });
            }
        }
    }
    return actions;
}

/**
 * Process a chat message through the AI agent
 * @param {string} message - The user's message
 * @param {Array} conversationHistory - Optional previous messages for multi-turn
 * @returns {Promise<{reply: string, type: string, toolActions: Array}>}
 */
async function processMessage(message, conversationHistory = []) {
    const graph = getGraph();

    if (!graph) {
        return null; // Signal that AI agent is unavailable
    }

    logger.info(`[Agent] Processing message: "${message}"`);

    try {
        // Build message history
        const messages = [
            ...conversationHistory.map((msg) => {
                if (msg.role === 'user') return new HumanMessage(msg.text);
                if (msg.role === 'bot') return new AIMessage(msg.text);
                return null;
            }).filter(Boolean),
            new HumanMessage(message),
        ];

        // Invoke the graph
        const result = await graph.invoke({ messages });

        // Get the final AI message
        const allMessages = result.messages;
        const lastMessage = allMessages[allMessages.length - 1];
        const reply = lastMessage.content || 'I processed your request but have no additional response.';

        // Extract what tools were used
        const toolActions = extractToolActions(allMessages);

        if (toolActions.length === 0) {
            const fallback = await tryFallbackToolExecution(message);
            if (fallback) {
                logger.info(`[Agent] Fallback tool execution used: ${fallback.toolActions[0].tool}`);
                if (fallback.success === false) {
                    return {
                        reply: `I tried to process that action but hit an error: ${fallback.parsed.error || 'Unknown error'}`,
                        type: 'error',
                        toolActions: fallback.toolActions,
                    };
                }
                return {
                    reply: fallback.reply,
                    type: fallback.type,
                    toolActions: fallback.toolActions,
                };
            }
        }

        logger.info(`[Agent] Response generated. Tools used: ${toolActions.length}`);

        return {
            reply,
            type: toolActions.length > 0 ? 'agent_action' : 'text',
            toolActions,
        };
    } catch (error) {
        logger.error('[Agent] Processing failed', { error: error.message });
        throw error;
    }
}

/**
 * Check if the AI agent is available
 */
function isAgentAvailable() {
    return getGraph() !== null;
}

module.exports = {
    processMessage,
    isAgentAvailable,
    extractToolActions,
};
