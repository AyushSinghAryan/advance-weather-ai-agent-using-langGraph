const API_BASE = '/api';

/**
 * Fetch helper with error handling
 */
async function fetchJSON(url) {
    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.error || `Request failed with status ${response.status}`);
    }

    return data.data;
}

/**
 * POST helper with error handling
 */
async function postJSON(url, body) {
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.error || `Request failed with status ${response.status}`);
    }

    return data.data;
}

export const api = {
    /**
     * Get current weather + advice
     */
    getToday(city) {
        const params = city ? `?city=${encodeURIComponent(city)}` : '';
        return fetchJSON(`${API_BASE}/weather/today${params}`);
    },

    /**
     * Get tomorrow weather + advice
     */
    getTomorrow(city) {
        const params = city ? `?city=${encodeURIComponent(city)}` : '';
        return fetchJSON(`${API_BASE}/weather/tomorrow${params}`);
    },

    /**
     * Get 5-day forecast + advice
     */
    getForecast(city) {
        const params = city ? `?city=${encodeURIComponent(city)}` : '';
        return fetchJSON(`${API_BASE}/weather/forecast${params}`);
    },

    /**
     * Send a chat message to the AI agent
     * @param {string} message - User's message
     * @param {string} city - Optional fallback city
     * @param {Array} history - Optional conversation history for multi-turn
     */
    sendMessage(message, city, history = []) {
        return postJSON(`${API_BASE}/chat`, { message, city, history });
    },

    /**
     * Health check
     */
    getHealth() {
        return fetchJSON(`${API_BASE}/health`);
    },
};
