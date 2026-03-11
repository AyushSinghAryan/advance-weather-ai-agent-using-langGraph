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
3. **send_email** — Send a styled current-weather report email for a city
4. **log_to_sheet** — Log current weather data to a Google Sheets spreadsheet
5. **send_forecast_email** — Send a 5-day forecast email with the data also saved to a Google Sheet (includes a link to the sheet in the email)
6. **schedule_email** — Schedule a weather or forecast email to be sent at a specific time (HH:MM 24h). Use when the user mentions scheduling, a future time, or phrases like "at 6 PM", "remind me at", "send at".

Guidelines:
- When the user asks about weather, ALWAYS use the get_weather or get_forecast tool first before responding.
- When the user asks to send/email a **forecast**, **5-day report**, weather report to Gmail, or mentions sending a **Google Sheet** with weather data, use the **send_forecast_email** tool. This will write the forecast to a Google Sheet AND email a styled report with a link to the sheet.
- When the user asks to email just the **current weather** (no forecast, no sheet), use the **send_email** tool.
- When the user asks you to log, save, upload, or record data to a sheet/spreadsheet (without emailing), use the log_to_sheet tool.
- When the user asks to **schedule** an email for a specific time, use the **schedule_email** tool. Parse natural language times (e.g. "6 PM" → "18:00", "9:30 AM" → "09:30"). If type is not specified, default to "weather".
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
