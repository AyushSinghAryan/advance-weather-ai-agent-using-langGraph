const weatherService = require('./weather');
const { generateDynamicAdvice } = require('./advice');
const logger = require('../utils/logger');

/**
 * Known city patterns for extraction from user messages
 */
const COMMON_CITIES = [
    'london', 'paris', 'tokyo', 'new york', 'los angeles', 'chicago',
    'sydney', 'melbourne', 'toronto', 'vancouver', 'berlin', 'munich',
    'delhi', 'mumbai', 'bangalore', 'chennai', 'kolkata', 'hyderabad',
    'dubai', 'singapore', 'hong kong', 'beijing', 'shanghai', 'seoul',
    'moscow', 'istanbul', 'cairo', 'lagos', 'nairobi', 'cape town',
    'rio de janeiro', 'sao paulo', 'buenos aires', 'mexico city',
    'bangkok', 'jakarta', 'manila', 'kuala lumpur', 'hanoi',
    'rome', 'madrid', 'barcelona', 'amsterdam', 'lisbon', 'vienna',
    'prague', 'warsaw', 'zurich', 'stockholm', 'oslo', 'helsinki',
    'dublin', 'edinburgh', 'manchester', 'birmingham',
    'san francisco', 'seattle', 'boston', 'miami', 'houston', 'denver',
    'atlanta', 'dallas', 'phoenix', 'las vegas', 'portland',
];

/**
 * Intent patterns
 */
const INTENTS = {
    today: /\b(today|current|now|right now|at the moment|currently)\b/i,
    tomorrow: /\b(tomorrow|next day|the day after)\b/i,
    forecast: /\b(forecast|week|5[- ]day|next few days|upcoming|this week)\b/i,
    advice: /\b(advice|suggest|recommend|should i|what should|tip|wear|bring|carry|umbrella|jacket|sunscreen)\b/i,
    greeting: /\b(hi|hello|hey|howdy|good morning|good afternoon|good evening)\b/i,
    help: /\b(help|what can you|how do you|capabilities|features)\b/i,
};

/**
 * Extract city from user message
 */
function extractCity(message, fallbackCity) {
    const lower = message.toLowerCase();

    // Check "in <city>" pattern
    const inPattern = /\bin\s+([a-zA-Z\s]+?)(?:\s+(?:and|or|then|also|but|please)\s|\?|$|,|\.|!)/i;
    const inMatch = message.match(inPattern);
    if (inMatch) {
        const candidate = inMatch[1].trim();
        if (candidate.length > 1 && candidate.length < 50) {
            return candidate;
        }
    }

    // Check "for <city>" pattern
    const forPattern = /\bfor\s+([a-zA-Z\s]+?)(?:\s+(?:and|or|then|also|but|please)\s|\?|$|,|\.|!)/i;
    const forMatch = message.match(forPattern);
    if (forMatch) {
        const candidate = forMatch[1].trim();
        if (candidate.length > 1 && candidate.length < 50) {
            return candidate;
        }
    }

    // Check known cities
    for (const city of COMMON_CITIES) {
        if (lower.includes(city)) {
            return city.split(' ').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
        }
    }

    return fallbackCity || null;
}

/**
 * Detect user intent
 */
function detectIntent(message) {
    if (INTENTS.help.test(message)) return 'help';
    if (INTENTS.greeting.test(message)) return 'greeting';
    if (INTENTS.forecast.test(message)) return 'forecast';
    if (INTENTS.tomorrow.test(message)) return 'tomorrow';
    if (INTENTS.advice.test(message)) return 'advice';
    if (INTENTS.today.test(message)) return 'today';

    // Default: if any weather-related word exists, treat as "today"
    if (/\b(weather|temperature|temp|rain|sun|snow|wind|humid|hot|cold|warm|cloud|storm)\b/i.test(message)) {
        return 'today';
    }

    return 'unknown';
}

/**
 * Process a chat message and return a response
 */
async function processMessage(message, city) {
    const intent = detectIntent(message);
    const extractedCity = extractCity(message, city);

    logger.info(`Chat intent: ${intent}, city: ${extractedCity}`, { message });

    try {
        switch (intent) {
            case 'greeting':
                return {
                    reply: `Hey there! 👋 I'm your Weather Assistant. Ask me about the weather in any city! For example:\n• "What's the weather in Tokyo?"\n• "Should I carry an umbrella tomorrow?"\n• "Show me the forecast for London"`,
                    type: 'text',
                };

            case 'help':
                return {
                    reply: `I can help you with:\n🌤 **Current weather** — "Weather in Paris"\n📅 **Tomorrow's forecast** — "What's tomorrow like in NYC?"\n📊 **5-day forecast** — "Weekly forecast for Berlin"\n💡 **Advice** — "Should I bring an umbrella?"\n\nJust ask naturally and include a city name!`,
                    type: 'text',
                };

            case 'today':
            case 'advice': {
                if (!extractedCity) {
                    return {
                        reply: 'Which city would you like weather info for? Just say something like "Weather in London" 🌍',
                        type: 'text',
                    };
                }
                const weather = await weatherService.getCurrentWeather(extractedCity);
                const advice = await generateDynamicAdvice(weather);
                return {
                    reply: `**${weather.city}, ${weather.country}** — ${weather.weather.description}\n\n🌡 **${weather.temp}°C** (feels like ${weather.feelsLike}°C)\n💧 Humidity: ${weather.humidity}%\n💨 Wind: ${weather.wind.speed} m/s\n\n${advice.tips.map((t) => `${t.icon} **${t.title}**: ${t.message}`).join('\n')}`,
                    type: 'weather',
                    data: { weather, advice },
                };
            }

            case 'tomorrow': {
                if (!extractedCity) {
                    return {
                        reply: 'Which city do you want tomorrow\'s forecast for? 🌍',
                        type: 'text',
                    };
                }
                const tomorrow = await weatherService.getTomorrowWeather(extractedCity);
                const item = tomorrow.items[0];
                const advice = await generateDynamicAdvice(item);
                return {
                    reply: `**Tomorrow in ${tomorrow.city}, ${tomorrow.country}**\n\n🌡 **${item.temp}°C** (feels like ${item.feelsLike}°C)\n💧 Humidity: ${item.humidity}%\n💨 Wind: ${item.wind.speed} m/s\n☁️ ${item.weather.description}\n\n${advice.tips.map((t) => `${t.icon} **${t.title}**: ${t.message}`).join('\n')}`,
                    type: 'weather',
                    data: { weather: item, advice },
                };
            }

            case 'forecast': {
                if (!extractedCity) {
                    return {
                        reply: 'Which city do you want the forecast for? 🌍',
                        type: 'text',
                    };
                }
                const forecast = await weatherService.getDailyForecast(extractedCity);
                const forecastLines = forecast.daily.map((day) => {
                    return `📅 **${day.date}**: ${day.tempMin}–${day.tempMax}°C, ${day.weather.description}, 💧${day.humidity}%`;
                });
                return {
                    reply: `**5-Day Forecast for ${forecast.city}, ${forecast.country}**\n\n${forecastLines.join('\n')}`,
                    type: 'forecast',
                    data: forecast,
                };
            }

            default:
                return {
                    reply: `I'm not sure what you mean 🤔 Try asking me about weather! For example:\n• "What's the weather in London?"\n• "Should I bring an umbrella tomorrow in Tokyo?"`,
                    type: 'text',
                };
        }
    } catch (error) {
        logger.error('Chat processing error', { error: error.message });
        return {
            reply: `Oops! I had trouble getting that information: ${error.message}. Make sure the city name is correct and try again! 🌍`,
            type: 'error',
        };
    }
}

module.exports = {
    processMessage,
    extractCity,
    detectIntent,
};
