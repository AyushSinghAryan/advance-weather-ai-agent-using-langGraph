const { tool } = require('@langchain/core/tools');
const { z } = require('zod');
const weatherService = require('../services/weather');
const { generateAdvice } = require('../services/advice');
const { sendDailyEmail } = require('../services/gmail');
const { appendRow } = require('../services/sheets');
const logger = require('../utils/logger');

/**
 * Tool: Get current weather for a city
 */
const getWeatherTool = tool(
    async ({ city }) => {
        logger.info(`[Tool] get_weather called for: ${city}`);
        try {
            const weather = await weatherService.getCurrentWeather(city);
            const advice = generateAdvice(weather);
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
            const advice = generateAdvice(weather);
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
            const advice = generateAdvice(weather);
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

const allTools = [getWeatherTool, getForecastTool, sendEmailTool, logToSheetTool];

module.exports = {
    getWeatherTool,
    getForecastTool,
    sendEmailTool,
    logToSheetTool,
    allTools,
};
