const { HumanMessage, AIMessage } = require('@langchain/core/messages');
const { createAgentGraph } = require('./graph');
const logger = require('../utils/logger');

let agentGraph = null;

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
