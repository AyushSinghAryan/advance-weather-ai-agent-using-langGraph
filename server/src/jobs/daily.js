const cron = require('node-cron');
const config = require('../config');
const { getCurrentWeather } = require('../services/weather');
const { generateDynamicAdvice } = require('../services/advice');
const { sendDailyEmail } = require('../services/gmail');
const { appendRow } = require('../services/sheets');
const logger = require('../utils/logger');

/**
 * Run the daily weather job:
 * 1. Fetch current weather
 * 2. Generate advice
 * 3. Send email
 * 4. Append to Google Sheet
 */
async function runDailyJob() {
    logger.info('🕐 Running daily weather job...');

    try {
        // 1. Fetch weather
        const weather = await getCurrentWeather();
        logger.info(`Weather fetched: ${weather.temp}°C in ${weather.city}`);

        // 2. Generate advice
        const advice = await generateDynamicAdvice(weather);
        logger.info(`Advice generated: ${advice.tips.length} tips`);

        // 3. Send email (non-blocking failure)
        try {
            const emailResult = await sendDailyEmail(weather, advice);
            logger.info('Email step completed', emailResult);
        } catch (emailError) {
            logger.error('Email sending failed (non-blocking)', { error: emailError.message });
        }

        // 4. Append to sheet (non-blocking failure)
        try {
            const sheetResult = await appendRow(weather, advice);
            logger.info('Sheet step completed', sheetResult);
        } catch (sheetError) {
            logger.error('Sheet append failed (non-blocking)', { error: sheetError.message });
        }

        logger.info('✅ Daily weather job completed');
        return { success: true, weather, advice };
    } catch (error) {
        logger.error('❌ Daily weather job failed', { error: error.message });
        return { success: false, error: error.message };
    }
}

/**
 * Initialize the cron scheduler
 */
function initScheduler() {
    const schedule = config.cron.schedule;

    if (!cron.validate(schedule)) {
        logger.error(`Invalid cron schedule: ${schedule}`);
        return;
    }

    cron.schedule(schedule, runDailyJob, {
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });

    logger.info(`📅 Daily job scheduled: ${schedule}`);
}

module.exports = {
    runDailyJob,
    initScheduler,
};
