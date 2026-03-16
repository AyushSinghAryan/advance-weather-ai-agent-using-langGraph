const cron = require('node-cron');
const { randomUUID } = require('crypto');
const { sendDailyEmail, sendForecastEmailWithSheet } = require('./gmail');
const weatherService = require('./weather');
const { generateDynamicAdvice } = require('./advice');
const { writeForecastToSheet } = require('./sheets');
const logger = require('../utils/logger');

/**
 * In-memory store: Map<id, { id, city, type, time, recipientEmail, cronJob }>
 */
const schedules = new Map();

/**
 * Get the local IANA timezone name (e.g. "Asia/Kolkata")
 * Falls back to 'UTC' if not determinable.
 */
function getLocalTimezone() {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
        return 'UTC';
    }
}

/**
 * Convert HH:MM (24h) to cron expression for a one-shot job today/tomorrow
 * Returns { cronExpression, scheduledAt (ISO) }
 */
function buildCronExpression(time) {
    const [hourStr, minuteStr] = time.split(':');
    const hour = parseInt(hourStr, 10);
    const minute = parseInt(minuteStr, 10);

    if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
        throw new Error(`Invalid time format: "${time}". Expected HH:MM (24h).`);
    }

    const now = new Date();
    const scheduled = new Date();
    scheduled.setHours(hour, minute, 0, 0);

    // If the time has already passed today (more than 1 minute ago), schedule for tomorrow
    // Using a 60-second buffer so a schedule set "just now" still fires today
    if (scheduled.getTime() < now.getTime() - 60000) {
        scheduled.setDate(scheduled.getDate() + 1);
    }

    // cron: "minute hour day month *"
    const day = scheduled.getDate();
    const month = scheduled.getMonth() + 1;
    const cronExpression = `${minute} ${hour} ${day} ${month} *`;

    return { cronExpression, scheduledAt: scheduled.toISOString() };
}

/**
 * Schedule a one-shot weather/forecast email.
 * @param {string} city
 * @param {'weather'|'forecast'} type
 * @param {string} time  "HH:MM" 24h
 * @param {string|undefined} recipientEmail
 * @returns {{ id, city, type, time, scheduledAt, recipientEmail }}
 */
function scheduleEmail(city, type, time, recipientEmail) {
    const { cronExpression, scheduledAt } = buildCronExpression(time);
    const id = randomUUID();

    const timezone = getLocalTimezone();
    logger.info(`[Scheduler] Using timezone: ${timezone} — cron: "${cronExpression}"`);

    const cronJob = cron.schedule(cronExpression, async () => {
        logger.info(`[Scheduler] Firing job ${id} — ${type} email for ${city}`);
        try {
            if (type === 'forecast') {
                const forecastData = await weatherService.getDailyForecast(city);
                let sheetUrl = null;
                try {
                    const sheetResult = await writeForecastToSheet(forecastData);
                    if (sheetResult.written) sheetUrl = sheetResult.sheetUrl;
                } catch (err) {
                    logger.warn('[Scheduler] Sheet write failed', { error: err.message });
                }
                await sendForecastEmailWithSheet(forecastData, sheetUrl, recipientEmail || undefined);
            } else {
                const weather = await weatherService.getCurrentWeather(city);
                const advice = await generateDynamicAdvice(weather);
                await sendDailyEmail(weather, advice, recipientEmail || undefined);
            }
            logger.info(`[Scheduler] Job ${id} completed successfully`);
        } catch (err) {
            logger.error(`[Scheduler] Job ${id} failed`, { error: err.message });
        } finally {
            // Auto-remove after execution (one-shot)
            cancelSchedule(id);
        }
    }, { timezone });

    const entry = { id, city, type, time, scheduledAt, recipientEmail: recipientEmail || null, cronJob };
    schedules.set(id, entry);

    logger.info(`[Scheduler] Scheduled job ${id}: ${type} email for ${city} at ${time} (${scheduledAt})`);

    return { id, city, type, time, scheduledAt, recipientEmail: recipientEmail || null };
}

/**
 * Return all active schedules (without the cronJob object)
 */
function getSchedules() {
    return Array.from(schedules.values()).map(({ cronJob: _cj, ...rest }) => rest);
}

/**
 * Cancel and remove a scheduled job by id.
 * @returns {boolean} true if found and cancelled
 */
function cancelSchedule(id) {
    const entry = schedules.get(id);
    if (!entry) return false;
    try {
        entry.cronJob.stop();
    } catch (_) { }
    schedules.delete(id);
    logger.info(`[Scheduler] Cancelled job ${id}`);
    return true;
}

module.exports = { scheduleEmail, getSchedules, cancelSchedule };
