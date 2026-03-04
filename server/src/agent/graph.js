const { StateGraph, MessagesAnnotation, END } = require('@langchain/langgraph');
const { ToolNode } = require('@langchain/langgraph/prebuilt');
const { ChatGoogleGenerativeAI } = require('@langchain/google-genai');
const { SystemMessage } = require('@langchain/core/messages');
const config = require('../config');
const { allTools } = require('./tools');
const logger = require('../utils/logger');

const SYSTEM_PROMPT = `You are an intelligent Weather Assistant AI Agent. You help users with weather-related queries and can take real actions on their behalf.

Your capabilities (via tools):
1. **get_weather** — Fetch current weather + advice for any city
2. **get_forecast** — Fetch 5-day weather forecast for any city
3. **send_email** — Send a styled weather report email for a city
4. **log_to_sheet** — Log weather data to a Google Sheets spreadsheet

Guidelines:
- When the user asks about weather, ALWAYS use the get_weather or get_forecast tool first before responding.
- When the user asks you to send an email / mail, use the send_email tool.
- When the user asks you to log, save, upload, or record data to a sheet/spreadsheet, use the log_to_sheet tool.
- You can use MULTIPLE tools in a single turn if the user asks for multiple actions (e.g., "Get weather for Delhi and send me an email").
- Always provide a friendly, human-readable summary after using tools.
- If the user doesn't specify a city, ask them which city they'd like weather for.
- Include emojis in your responses to make them engaging.
- When providing weather data, include advice about what to wear, whether to carry an umbrella, etc.
- For greetings, introduce yourself and your capabilities.
- Keep responses concise but informative.`;

/**
 * Build and compile the LangGraph agent
 */
function createAgentGraph() {
    if (!config.gemini.apiKey) {
        logger.warn('GEMINI_API_KEY not set — AI agent is disabled');
        return null;
    }

    // Initialize Gemini model with tool binding
    const model = new ChatGoogleGenerativeAI({
        model: 'gemini-2.5-flash',
        apiKey: config.gemini.apiKey,
        temperature: 0.7,
        maxOutputTokens: 1024,
    });

    const modelWithTools = model.bindTools(allTools);

    // Agent node: calls the LLM
    async function agentNode(state) {
        logger.info('[Agent] Calling Gemini...');
        const response = await modelWithTools.invoke([
            new SystemMessage(SYSTEM_PROMPT),
            ...state.messages,
        ]);
        return { messages: [response] };
    }

    // Conditional edge: decide whether to call tools or end
    function shouldContinue(state) {
        const lastMessage = state.messages[state.messages.length - 1];

        // If the LLM made tool calls, route to the tools node
        if (lastMessage.tool_calls && lastMessage.tool_calls.length > 0) {
            logger.info(`[Agent] Tool calls detected: ${lastMessage.tool_calls.map((tc) => tc.name).join(', ')}`);
            return 'tools';
        }

        // Otherwise, we're done
        return END;
    }

    // Build the graph
    const toolNode = new ToolNode(allTools);

    const graph = new StateGraph(MessagesAnnotation)
        .addNode('agent', agentNode)
        .addNode('tools', toolNode)
        .addEdge('__start__', 'agent')
        .addConditionalEdges('agent', shouldContinue)
        .addEdge('tools', 'agent')
        .compile();

    logger.info('LangGraph agent compiled successfully');
    return graph;
}

module.exports = { createAgentGraph, SYSTEM_PROMPT };
