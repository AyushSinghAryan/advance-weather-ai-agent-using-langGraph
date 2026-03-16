const { tool } = require('@langchain/core/tools');
const { z } = require('zod');
const weatherService = require('../services/weather');
const { generateDynamicAdvice } = require('../services/advice');
const { sendDailyEmail, sendForecastEmailWithSheet } = require('../services/gmail');
const { appendRow, writeForecastToSheet } = require('../services/sheets');
const logger = require('../utils/logger');

/**
 * Tool: Get current weather for a city
 */
const getWeatherTool = tool(
    async ({ city }) => {
        logger.info(`[Tool] get_weather called for: ${city}`);
        try {
            const weather = await weatherService.getCurrentWeather(city);
            const advice = await generateDynamicAdvice(weather);
            return JSON.stringify({
                success: true,
                city: weather.city,
                country: weather.country,
                temp: weather.temp,
                feelsLike: weather.feelsLike,
                humidity: weather.humidity,
                wind: weather.wind,
                weather: weather.weather,
                advice: advice.summary,
                tips: advice.tips.map((t) => `${t.icon} ${t.title}: ${t.message}`),
            });
        } catch (error) {
            return JSON.stringify({ success: false, error: error.message });
        }
    },
    {
        name: 'get_weather',
        description:
            'Get the current weather and advice for a specific city. Use this when the user asks about current weather, temperature, conditions, or wants advice for today.',
        schema: z.object({
            city: z.string().describe('The city name to get weather for, e.g. "London", "Delhi", "Tokyo"'),
        }),
    }
);

/**
 * Tool: Get 5-day forecast for a city
 */
const getForecastTool = tool(
    async ({ city }) => {
        logger.info(`[Tool] get_forecast called for: ${city}`);
        try {
            const forecast = await weatherService.getDailyForecast(city);
            const daily = forecast.daily.map((day) => ({
                date: day.date,
                tempMin: day.tempMin,
                tempMax: day.tempMax,
                humidity: day.humidity,
                weather: day.weather.description,
                windAvg: day.windAvg,
            }));
            return JSON.stringify({
                success: true,
                city: forecast.city,
                country: forecast.country,
                daily,
            });
        } catch (error) {
            return JSON.stringify({ success: false, error: error.message });
        }
    },
    {
        name: 'get_forecast',
        description:
            'Get the 5-day weather forecast for a specific city. Use this when the user asks about upcoming days, weekly forecast, or future weather.',
        schema: z.object({
            city: z.string().describe('The city name to get forecast for'),
        }),
    }
);

/**
 * Tool: Send weather email
 */
const sendEmailTool = tool(
    async ({ city, recipientEmail }) => {
        logger.info(`[Tool] send_email called for: ${city}`);
        try {
            const weather = await weatherService.getCurrentWeather(city);
            const advice = await generateDynamicAdvice(weather);
            const result = await sendDailyEmail(weather, advice, recipientEmail || undefined);
            return JSON.stringify({
                success: true,
                action: 'email_sent',
                sent: result.sent,
                city: weather.city,
                temp: weather.temp,
                message: result.sent
                    ? `Weather email sent successfully for ${weather.city} (${weather.temp}°C).`
                    : `Email not sent: ${result.reason}`,
            });
        } catch (error) {
            return JSON.stringify({ success: false, error: error.message });
        }
    },
    {
        name: 'send_email',
        description:
            'Send a weather report email for a specific city. Use this when the user asks you to email, send mail, or share weather via email. The email will include current weather data and actionable advice.',
        schema: z.object({
            city: z.string().describe('The city name to include in the weather email'),
            recipientEmail: z
                .string()
                .optional()
                .describe('Optional specific recipient email address. If not provided, uses the default configured recipient.'),
        }),
    }
);

/**
 * Tool: Log weather data to Google Sheet
 */
const logToSheetTool = tool(
    async ({ city }) => {
        logger.info(`[Tool] log_to_sheet called for: ${city}`);
        try {
            const weather = await weatherService.getCurrentWeather(city);
            const advice = await generateDynamicAdvice(weather);
            const result = await appendRow(weather, advice);
            return JSON.stringify({
                success: true,
                action: 'sheet_logged',
                appended: result.appended,
                city: weather.city,
                temp: weather.temp,
                message: result.appended
                    ? `Weather data for ${weather.city} logged to Google Sheet.`
                    : `Sheet not updated: ${result.reason}`,
            });
        } catch (error) {
            return JSON.stringify({ success: false, error: error.message });
        }
    },
    {
        name: 'log_to_sheet',
        description:
            'Log the current weather data and advice to Google Sheets. Use this when the user asks to log, save, record, store, or upload weather data to a spreadsheet or sheet.',
        schema: z.object({
            city: z.string().describe('The city name whose weather data to log to the sheet'),
        }),
    }
);

/**
 * Tool: Send 5-day forecast email with Google Sheet
 */
const sendForecastEmailTool = tool(
    async ({ city, recipientEmail }) => {
        logger.info(`[Tool] send_forecast_email called for: ${city}`);
        try {
            // 1. Fetch the 5-day daily forecast
            const forecastData = await weatherService.getDailyForecast(city);

            // 2. Write forecast data to Google Sheet
            let sheetUrl = null;
            try {
                const sheetResult = await writeForecastToSheet(forecastData);
                if (sheetResult.written) {
                    sheetUrl = sheetResult.sheetUrl;
                } else {
                    logger.warn(`Sheet not written: ${sheetResult.reason}`);
                }
            } catch (sheetError) {
                logger.warn('Google Sheet write failed, sending email without sheet link', { error: sheetError.message });
            }

            // 3. Send forecast email with sheet link
            const emailResult = await sendForecastEmailWithSheet(forecastData, sheetUrl, recipientEmail || undefined);

            return JSON.stringify({
                success: true,
                action: 'forecast_email_sent',
                sent: emailResult.sent,
                sheetAttached: !!sheetUrl,
                city: forecastData.city,
                daysIncluded: forecastData.daily.length,
                message: emailResult.sent
                    ? `5-day forecast email for ${forecastData.city} sent successfully${sheetUrl ? ' with Google Sheet link' : ''}.`
                    : `Email not sent: ${emailResult.reason}`,
            });
        } catch (error) {
            return JSON.stringify({ success: false, error: error.message });
        }
    },
    {
        name: 'send_forecast_email',
        description:
            'Send a 5-day weather forecast email for a city with the forecast data saved to a Google Sheet. The email includes a styled forecast table and a link to the Google Sheet. Use this when the user asks to send forecast to email, email the forecast, share a weather report with a spreadsheet/sheet, or send weather forecast to Gmail.',
        schema: z.object({
            city: z.string().describe('The city name to generate the forecast for'),
            recipientEmail: z
                .string()
                .optional()
                .describe('Optional specific recipient email address. If not provided, uses the default configured recipient.'),
        }),
    }
);

/**
 * Tool: Schedule a weather/forecast email
 */
const { scheduleEmail } = require('../services/scheduler');

const scheduleEmailTool = tool(
    async ({ city, type, time, recipientEmail }) => {
        logger.info(`[Tool] schedule_email called: ${type} for ${city} at ${time}`);
        try {
            const schedule = scheduleEmail(city, type, time, recipientEmail || undefined);
            return JSON.stringify({
                success: true,
                action: 'email_scheduled',
                id: schedule.id,
                city: schedule.city,
                type: schedule.type,
                time: schedule.time,
                scheduledAt: schedule.scheduledAt,
                message: `✅ Scheduled a ${type === 'forecast' ? '5-day forecast' : 'current weather'} email for ${schedule.city} at ${time}. It will be sent at ${new Date(schedule.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
            });
        } catch (error) {
            return JSON.stringify({ success: false, error: error.message });
        }
    },
    {
        name: 'schedule_email',
        description:
            'Schedule a one-shot weather or forecast email to be sent at a specific time today (or tomorrow if the time has already passed). Use this when the user says things like "schedule", "send at", "remind me at", or specifies a time for a weather email.',
        schema: z.object({
            city: z.string().describe('The city name to get weather/forecast for'),
            type: z.enum(['weather', 'forecast']).describe('Type of email: "weather" for current weather, "forecast" for 5-day forecast'),
            time: z.string().describe('Time in HH:MM 24-hour format, e.g. "18:00" for 6 PM'),
            recipientEmail: z
                .string()
                .optional()
                .describe('Optional recipient email address. Defaults to configured recipient if not provided.'),
        }),
    }
);

const allTools = [getWeatherTool, getForecastTool, sendEmailTool, logToSheetTool, sendForecastEmailTool, scheduleEmailTool];

module.exports = {
    getWeatherTool,
    getForecastTool,
    sendEmailTool,
    logToSheetTool,
    sendForecastEmailTool,
    scheduleEmailTool,
    allTools,
};
