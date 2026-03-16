const TelegramBot = require('node-telegram-bot-api');
const config = require('../config');
const agentService = require('../agent');
const logger = require('../utils/logger');

let bot = null;

/**
 * Initialize the Telegram Bot
 */
function initTelegramBot() {
    const token = config.telegram?.botToken;

    if (!token || token === 'your_telegram_bot_token_here') {
        logger.warn('TELEGRAM_BOT_TOKEN is not set or invalid. Telegram bot will not start.');
        return;
    }

    try {
        // Create a bot that uses 'polling' to fetch new updates
        bot = new TelegramBot(token, { polling: true });

        logger.info('🤖 Telegram bot initialized successfully.');

        // Listen for any kind of message
        bot.on('message', async (msg) => {
            const chatId = msg.chat.id;
            const text = msg.text;

            // Only process text messages
            if (!text) return;

            logger.info(`[Telegram] Received message from ${msg.chat.username || msg.chat.first_name || chatId}: ${text}`);

            try {
                // Determine if we should use the AI agent
                if (agentService.isAgentAvailable()) {
                    // Start typing indicator
                    bot.sendChatAction(chatId, 'typing');

                    // Process message through LangGraph agent
                    const result = await agentService.processMessage(text.trim());

                    if (result && result.reply) {
                        // Send the reply back to Telegram
                        // We use parse_mode 'Markdown' because our LangGraph agent outputs Markdown
                        await bot.sendMessage(chatId, result.reply, { parse_mode: 'Markdown' });
                    } else {
                        await bot.sendMessage(chatId, 'I processed your message but have no reply.');
                    }
                } else {
                    await bot.sendMessage(chatId, 'My AI brain is currently offline. Please check the server logs.');
                }
            } catch (error) {
                logger.error('[Telegram] Error processing message', { error: error.message });
                await bot.sendMessage(chatId, 'Oops! Something went wrong while processing your request. Please try again later.');
            }
        });

        // Handle polling errors
        bot.on('polling_error', (error) => {
            logger.error(`[Telegram] Polling error: ${error.code} - ${error.message}`);
        });

    } catch (error) {
        logger.error(`[Telegram] Failed to initialize bot: ${error.message}`);
    }
}

/**
 * Get the bot instance
 */
function getTelegramBot() {
    return bot;
}

module.exports = {
    initTelegramBot,
    getTelegramBot,
};
