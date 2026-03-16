const express = require('express');
const { getCurrentWeather, getTomorrowWeather, getDailyForecast } = require('../services/weather');
const { generateDynamicAdvice } = require('../services/advice');
const logger = require('../utils/logger');

const router = express.Router();

/**
 * GET /api/weather/today?city=London
 * Returns current weather + advice
 */
router.get('/today', async (req, res) => {
    try {
        const { city } = req.query;
        const weather = await getCurrentWeather(city);
        const advice = await generateDynamicAdvice(weather);

        res.json({
            success: true,
            data: { weather, advice },
        });
    } catch (error) {
        logger.error('GET /api/weather/today failed', { error: error.message });
        res.status(error.message.includes('not found') ? 404 : 500).json({
            success: false,
            error: error.message,
        });
    }
});

/**
 * GET /api/weather/tomorrow?city=London
 * Returns tomorrow's forecast + advice
 */
router.get('/tomorrow', async (req, res) => {
    try {
        const { city } = req.query;
        const forecast = await getTomorrowWeather(city);
        const primaryItem = forecast.items[0];
        const advice = await generateDynamicAdvice(primaryItem);

        res.json({
            success: true,
            data: {
                city: forecast.city,
                country: forecast.country,
                weather: primaryItem,
                allItems: forecast.items,
                advice,
            },
        });
    } catch (error) {
        logger.error('GET /api/weather/tomorrow failed', { error: error.message });
        res.status(error.message.includes('not found') ? 404 : 500).json({
            success: false,
            error: error.message,
        });
    }
});

/**
 * GET /api/weather/forecast?city=London
 * Returns 5-day daily forecast + advice per day
 */
router.get('/forecast', async (req, res) => {
    try {
        const { city } = req.query;
        const forecast = await getDailyForecast(city);

        // Attach advice to each day
        const dailyWithAdvice = await Promise.all(
            forecast.daily.map(async (day) => ({
                ...day,
                advice: await generateDynamicAdvice({
                    city: forecast.city,
                    country: forecast.country,
                    temp: day.tempAvg,
                    feelsLike: day.tempAvg,
                    humidity: day.humidity,
                    weather: day.weather,
                    wind: { speed: day.windAvg },
                }),
            }))
        );

        res.json({
            success: true,
            data: {
                city: forecast.city,
                country: forecast.country,
                daily: dailyWithAdvice,
            },
        });
    } catch (error) {
        logger.error('GET /api/weather/forecast failed', { error: error.message });
        res.status(error.message.includes('not found') ? 404 : 500).json({
            success: false,
            error: error.message,
        });
    }
});

module.exports = router;
