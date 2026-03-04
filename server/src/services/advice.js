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
function generateAdvice(weather) {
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

module.exports = {
    generateAdvice,
    isRainy,
    isColdOrHarsh,
    WEATHER_ICONS,
};
