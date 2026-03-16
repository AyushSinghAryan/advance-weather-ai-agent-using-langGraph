/**
 * Advice Engine
 * Generates human-friendly action advice based on weather conditions.
 *
 * Rules:
 * - Umbrella: rain, drizzle, thunderstorm conditions
 * - Hydration: temp > 30°C or humidity > 70%
 * - Vitamin C: temp < 10°C, or snow/fog conditions
 * - Clothing: temperature-based layering advice
 */
const axios = require('axios');
const config = require('../config');
const logger = require('../utils/logger');

const WEATHER_ICONS = {
    umbrella: '☂️',
    hydration: '💧',
    vitaminC: '🍊',
    cold: '🧥',
    mild: '👕',
    warm: '😎',
    hot: '🥵',
    sunscreen: '🧴',
    wind: '💨',
};

/**
 * Check if weather condition indicates rain
 */
function isRainy(weatherMain) {
    const rainyConditions = ['rain', 'drizzle', 'thunderstorm'];
    return rainyConditions.includes(weatherMain.toLowerCase());
}

/**
 * Check if weather condition indicates cold/immune-risk
 */
function isColdOrHarsh(weatherMain) {
    const harshConditions = ['snow', 'fog', 'mist', 'haze', 'smoke'];
    return harshConditions.includes(weatherMain.toLowerCase());
}

/**
 * Generate all applicable tips for given weather data
 * @param {Object} weather - { temp, humidity, weather: { main, description } }
 * @returns {{ tips: Array<{category, icon, title, message}>, summary: string }}
 */
function generateRuleBasedAdvice(weather) {
    const tips = [];
    const { temp, humidity, weather: condition } = weather;
    const weatherMain = condition?.main || '';

    // ── Umbrella ──
    if (isRainy(weatherMain)) {
        tips.push({
            category: 'umbrella',
            icon: WEATHER_ICONS.umbrella,
            title: 'Carry an Umbrella',
            message: `${weatherMain} is expected. Don't forget your umbrella or rain jacket!`,
        });
    }

    // ── Hydration ──
    if (temp > 30) {
        tips.push({
            category: 'hydration',
            icon: WEATHER_ICONS.hydration,
            title: 'Stay Hydrated',
            message: `It's ${temp}°C — drink plenty of water throughout the day. Aim for at least 2–3 liters.`,
        });
    } else if (humidity > 70 && temp > 20) {
        tips.push({
            category: 'hydration',
            icon: WEATHER_ICONS.hydration,
            title: 'Humidity Alert',
            message: `Humidity is at ${humidity}%. You'll lose more fluids through sweat — keep a water bottle handy.`,
        });
    }

    // ── Vitamin C ──
    if (temp < 10) {
        tips.push({
            category: 'vitaminC',
            icon: WEATHER_ICONS.vitaminC,
            title: 'Boost Your Immunity',
            message: `Cold weather at ${temp}°C can weaken immunity. Load up on vitamin C — citrus fruits, bell peppers, or a supplement.`,
        });
    } else if (isColdOrHarsh(weatherMain)) {
        tips.push({
            category: 'vitaminC',
            icon: WEATHER_ICONS.vitaminC,
            title: 'Protect Your Health',
            message: `${weatherMain} conditions may affect your respiratory health. Consider vitamin C and stay warm.`,
        });
    }

    // ── Clothing ──
    if (temp <= 0) {
        tips.push({
            category: 'clothing',
            icon: WEATHER_ICONS.cold,
            title: 'Bundle Up — Freezing!',
            message: `It's ${temp}°C — wear thermal layers, a heavy coat, gloves, scarf, and a warm hat.`,
        });
    } else if (temp <= 10) {
        tips.push({
            category: 'clothing',
            icon: WEATHER_ICONS.cold,
            title: 'Dress Warmly',
            message: `At ${temp}°C, layer up with a warm jacket, sweater, and closed shoes.`,
        });
    } else if (temp <= 20) {
        tips.push({
            category: 'clothing',
            icon: WEATHER_ICONS.mild,
            title: 'Light Layers',
            message: `A comfortable ${temp}°C — a light jacket or hoodie should be perfect.`,
        });
    } else if (temp <= 30) {
        tips.push({
            category: 'clothing',
            icon: WEATHER_ICONS.warm,
            title: 'Light & Breezy',
            message: `${temp}°C — go for breathable fabrics like cotton or linen. Shorts and a t-shirt work great.`,
        });
    } else {
        tips.push({
            category: 'clothing',
            icon: WEATHER_ICONS.hot,
            title: 'Beat the Heat',
            message: `${temp}°C is scorching! Wear the lightest clothes possible, seek shade, and avoid midday sun.`,
        });
    }

    // ── Sunscreen (bonus) ──
    if (temp > 25 && !isRainy(weatherMain)) {
        tips.push({
            category: 'sunscreen',
            icon: WEATHER_ICONS.sunscreen,
            title: 'Apply Sunscreen',
            message: `UV exposure is likely high at ${temp}°C. Apply SPF 30+ sunscreen before heading out.`,
        });
    }

    // ── Wind advisory ──
    if (weather.wind && weather.wind.speed > 10) {
        tips.push({
            category: 'wind',
            icon: WEATHER_ICONS.wind,
            title: 'Windy Conditions',
            message: `Wind speed is ${weather.wind.speed} m/s. Secure loose items and wear wind-resistant clothing.`,
        });
    }

    // ── Build summary ──
    const summaryParts = tips.map((t) => `${t.icon} ${t.title}`);
    const summary =
        tips.length > 0
            ? `Today's advice: ${summaryParts.join(' • ')}`
            : '✅ Conditions are pleasant — enjoy your day!';

    return { tips, summary };
}

function normalizeAdviceFromLLM(raw, fallback) {
    if (!raw || typeof raw !== 'object') return fallback;

    const summary = typeof raw.summary === 'string' && raw.summary.trim().length > 0
        ? raw.summary.trim().slice(0, 220)
        : fallback.summary;

    const tips = Array.isArray(raw.tips)
        ? raw.tips
            .map((tip) => {
                if (!tip || typeof tip !== 'object') return null;
                const title = typeof tip.title === 'string' ? tip.title.trim().slice(0, 64) : '';
                const message = typeof tip.message === 'string' ? tip.message.trim().slice(0, 220) : '';
                if (!title || !message) return null;

                const rawIcon = typeof tip.icon === 'string' ? tip.icon.trim() : '';
                const normalizedCategory =
                    typeof tip.category === 'string' && tip.category.trim()
                        ? tip.category.trim().slice(0, 24)
                        : 'general';
                return {
                    category: normalizedCategory,
                    icon: normalizeTipIcon(rawIcon, normalizedCategory),
                    title,
                    message,
                };
            })
            .filter(Boolean)
            .slice(0, 6)
        : [];

    if (tips.length === 0) return fallback;

    return { summary, tips };
}

function normalizeTipIcon(icon, category) {
    const categoryIcons = {
        umbrella: '☂️',
        hydration: '💧',
        vitaminC: '🍊',
        clothing: '🧥',
        sunscreen: '🧴',
        wind: '💨',
        general: '✅',
    };

    const fallback = categoryIcons[category] || categoryIcons.general;
    if (!icon) return fallback;

    // If icon text contains only letters (e.g. "sun", "water"), map to sensible emoji.
    if (/^[a-zA-Z\s]+$/.test(icon)) {
        const key = icon.toLowerCase();
        if (key.includes('sun')) return '🧴';
        if (key.includes('water')) return '💧';
        if (key.includes('coat') || key.includes('cloth') || key.includes('jacket')) return '🧥';
        if (key.includes('umbrella') || key.includes('rain')) return '☂️';
        if (key.includes('wind')) return '💨';
        return fallback;
    }

    return icon.slice(0, 8);
}

function extractJsonObject(text) {
    if (!text || typeof text !== 'string') return null;

    const fencedMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fencedMatch ? fencedMatch[1].trim() : text.trim();

    try {
        return JSON.parse(candidate);
    } catch {
        const firstBrace = candidate.indexOf('{');
        const lastBrace = candidate.lastIndexOf('}');
        if (firstBrace >= 0 && lastBrace > firstBrace) {
            try {
                return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
            } catch {
                return null;
            }
        }
        return null;
    }
}

function buildGroqChatCompletionsUrl(apiUrl) {
    const raw = (apiUrl || 'https://api.groq.com/openai/v1').trim().replace(/\/+$/, '');

    if (raw.endsWith('/chat/completions')) return raw;
    if (raw.endsWith('/openai/v1')) return `${raw}/chat/completions`;
    if (raw.endsWith('/openai')) return `${raw}/v1/chat/completions`;
    if (raw.endsWith('/v1')) return `${raw}/chat/completions`;

    return `${raw}/openai/v1/chat/completions`;
}

function getGroqCandidateModels(primaryModel) {
    const candidates = [
        'llama-3.1-8b-instant',
        primaryModel,
        'llama-3.3-70b-versatile',
    ].filter(Boolean);

    return [...new Set(candidates)];
}

async function getGroqAdvice(weather) {
    const groqConfig = config.groq || {};
    if (!groqConfig.apiKey) {
        return null;
    }

    const url = buildGroqChatCompletionsUrl(groqConfig.apiUrl);
    const models = getGroqCandidateModels(groqConfig.model);

    let lastError = null;

    for (const model of models) {
        try {
            const payload = {
                model,
                temperature: 0.4,
                max_tokens: 350,
                messages: [
                    {
                        role: 'system',
                        content:
                            'You are a savage weather advisor with sharp, punchy humor. Output ONLY valid JSON with this exact shape: {"summary": string, "tips": [{"category": string, "icon": string, "title": string, "message": string}]}. Rules: 1) return 3-5 concise practical tips, 2) tone should be bold, sarcastic, and funny (roast-lite), 3) never be hateful, abusive, or offensive, 4) each tip MUST have a real emoji in icon (no words like "sun" or "water"), 5) every tip must still give clear actionable guidance in one short line.',
                    },
                    {
                        role: 'user',
                        content: JSON.stringify({
                            city: weather.city,
                            country: weather.country,
                            tempC: weather.temp,
                            feelsLikeC: weather.feelsLike,
                            humidity: weather.humidity,
                            windSpeedMs: weather.wind?.speed,
                            condition: weather.weather?.main,
                            description: weather.weather?.description,
                        }),
                    },
                ],
            };

            const response = await axios.post(url, payload, {
                headers: {
                    Authorization: `Bearer ${groqConfig.apiKey}`,
                    'Content-Type': 'application/json',
                },
                timeout: groqConfig.timeoutMs || 7000,
            });

            const content = response?.data?.choices?.[0]?.message?.content;
            logger.info('[Advice] Groq advice generated', { model, url });
            return extractJsonObject(content);
        } catch (error) {
            lastError = error;
            const status = error?.response?.status;

            // 404 can happen with unsupported model; retry alternate models.
            if (status === 404) {
                logger.warn('[Advice] Groq model/path returned 404, trying next model if available', {
                    model,
                    url,
                });
                continue;
            }

            throw error;
        }
    }

    if (lastError) {
        throw lastError;
    }

    return null;
}

/**
 * Generate weather advice via Groq and fall back to local rules on failure.
 */
async function generateDynamicAdvice(weather) {
    const fallback = generateRuleBasedAdvice(weather);

    try {
        const llmAdvice = await getGroqAdvice(weather);
        if (!llmAdvice) {
            logger.debug('[Advice] Groq unavailable or empty response, using fallback advice');
            return fallback;
        }

        return normalizeAdviceFromLLM(llmAdvice, fallback);
    } catch (error) {
        logger.warn('[Advice] Groq advice failed, using fallback', {
            error: error.message,
            status: error?.response?.status,
            details: error?.response?.data?.error?.message || error?.response?.data?.message,
        });
        return fallback;
    }
}

// Backward-compatible export used by existing tests and deterministic fallback checks.
function generateAdvice(weather) {
    return generateRuleBasedAdvice(weather);
}

module.exports = {
    generateDynamicAdvice,
    generateRuleBasedAdvice,
    generateAdvice,
    isRainy,
    isColdOrHarsh,
    WEATHER_ICONS,
};
