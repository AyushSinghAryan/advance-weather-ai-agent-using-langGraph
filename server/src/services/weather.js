const axios = require('axios');
const config = require('../config');
const logger = require('../utils/logger');

const api = axios.create({
    baseURL: config.openWeather.baseUrl,
    timeout: 10000,
    params: {
        appid: config.openWeather.apiKey,
        units: config.openWeather.units,
    },
});

/**
 * Normalize raw OpenWeather current-weather response
 */
function normalizeCurrentWeather(data) {
    return {
        city: data.name,
        country: data.sys?.country,
        temp: Math.round(data.main.temp),
        feelsLike: Math.round(data.main.feels_like),
        tempMin: Math.round(data.main.temp_min),
        tempMax: Math.round(data.main.temp_max),
        humidity: data.main.humidity,
        pressure: data.main.pressure,
        wind: {
            speed: data.wind.speed,
            deg: data.wind.deg,
        },
        weather: {
            main: data.weather[0].main,
            description: data.weather[0].description,
            icon: data.weather[0].icon,
        },
        visibility: data.visibility,
        clouds: data.clouds?.all,
        sunrise: data.sys?.sunrise,
        sunset: data.sys?.sunset,
        dt: data.dt,
        timezone: data.timezone,
    };
}

/**
 * Normalize a single forecast item
 */
function normalizeForecastItem(item) {
    return {
        dt: item.dt,
        dtText: item.dt_txt,
        temp: Math.round(item.main.temp),
        feelsLike: Math.round(item.main.feels_like),
        tempMin: Math.round(item.main.temp_min),
        tempMax: Math.round(item.main.temp_max),
        humidity: item.main.humidity,
        pressure: item.main.pressure,
        wind: {
            speed: item.wind.speed,
            deg: item.wind.deg,
        },
        weather: {
            main: item.weather[0].main,
            description: item.weather[0].description,
            icon: item.weather[0].icon,
        },
        clouds: item.clouds?.all,
        pop: item.pop,
    };
}

/**
 * Get current weather for a city
 */
async function getCurrentWeather(city) {
    const targetCity = city || config.openWeather.defaultCity;
    logger.info(`Fetching current weather for: ${targetCity}`);

    try {
        const { data } = await api.get('/weather', { params: { q: targetCity } });
        return normalizeCurrentWeather(data);
    } catch (error) {
        logger.error(`Failed to fetch current weather for ${targetCity}`, {
            status: error.response?.status,
            message: error.response?.data?.message || error.message,
        });
        throw new Error(
            error.response?.data?.message || `Failed to fetch weather for "${targetCity}"`
        );
    }
}

/**
 * Get 5-day / 3-hour forecast for a city
 */
async function getForecast(city) {
    const targetCity = city || config.openWeather.defaultCity;
    logger.info(`Fetching forecast for: ${targetCity}`);

    try {
        const { data } = await api.get('/forecast', { params: { q: targetCity } });
        const items = data.list.map(normalizeForecastItem);

        return {
            city: data.city.name,
            country: data.city.country,
            items,
        };
    } catch (error) {
        logger.error(`Failed to fetch forecast for ${targetCity}`, {
            status: error.response?.status,
            message: error.response?.data?.message || error.message,
        });
        throw new Error(
            error.response?.data?.message || `Failed to fetch forecast for "${targetCity}"`
        );
    }
}

/**
 * Get tomorrow's weather (first entry for tomorrow's date)
 */
async function getTomorrowWeather(city) {
    const forecast = await getForecast(city);
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    const tomorrowItems = forecast.items.filter((item) =>
        item.dtText.startsWith(tomorrowStr)
    );

    if (tomorrowItems.length === 0) {
        // Fallback: return the first forecast item that's > 24h away
        const cutoff = Math.floor(Date.now() / 1000) + 86400;
        const fallback = forecast.items.find((item) => item.dt >= cutoff);
        return {
            city: forecast.city,
            country: forecast.country,
            items: fallback ? [fallback] : [forecast.items[forecast.items.length - 1]],
        };
    }

    return {
        city: forecast.city,
        country: forecast.country,
        items: tomorrowItems,
    };
}

/**
 * Get daily aggregated forecast (one entry per day)
 */
async function getDailyForecast(city) {
    const forecast = await getForecast(city);
    const dailyMap = new Map();

    for (const item of forecast.items) {
        const dateKey = item.dtText.split(' ')[0];
        if (!dailyMap.has(dateKey)) {
            dailyMap.set(dateKey, {
                date: dateKey,
                temps: [],
                humidities: [],
                weatherEntries: [],
                winds: [],
                pops: [],
            });
        }
        const day = dailyMap.get(dateKey);
        day.temps.push(item.temp);
        day.humidities.push(item.humidity);
        day.weatherEntries.push(item.weather);
        day.winds.push(item.wind.speed);
        day.pops.push(item.pop || 0);
    }

    const daily = Array.from(dailyMap.values()).map((day) => {
        // Find the most common weather condition
        const weatherCounts = {};
        for (const w of day.weatherEntries) {
            weatherCounts[w.main] = (weatherCounts[w.main] || 0) + 1;
        }
        const dominantWeather = Object.entries(weatherCounts).sort((a, b) => b[1] - a[1])[0];
        const matchingEntry = day.weatherEntries.find((w) => w.main === dominantWeather[0]);

        return {
            date: day.date,
            tempMin: Math.min(...day.temps),
            tempMax: Math.max(...day.temps),
            tempAvg: Math.round(day.temps.reduce((a, b) => a + b, 0) / day.temps.length),
            humidity: Math.round(day.humidities.reduce((a, b) => a + b, 0) / day.humidities.length),
            windAvg: +(day.winds.reduce((a, b) => a + b, 0) / day.winds.length).toFixed(1),
            pop: Math.max(...day.pops),
            weather: matchingEntry,
        };
    });

    return {
        city: forecast.city,
        country: forecast.country,
        daily,
    };
}

module.exports = {
    getCurrentWeather,
    getForecast,
    getTomorrowWeather,
    getDailyForecast,
    // Exported for testing
    normalizeCurrentWeather,
    normalizeForecastItem,
};
