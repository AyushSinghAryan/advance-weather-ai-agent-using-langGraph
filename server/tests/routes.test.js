const request = require('supertest');

// Mock the weather service
jest.mock('../src/services/weather', () => ({
    getCurrentWeather: jest.fn(),
    getTomorrowWeather: jest.fn(),
    getDailyForecast: jest.fn(),
    getForecast: jest.fn(),
}));

// Mock the AI agent module (disable it so legacy chat is tested)
jest.mock('../src/agent', () => ({
    processMessage: jest.fn(),
    isAgentAvailable: jest.fn().mockReturnValue(false),
    extractToolActions: jest.fn(),
}));

// Mock config to avoid dotenv issues in tests
jest.mock('../src/config', () => ({
    port: 3001,
    nodeEnv: 'test',
    openWeather: { apiKey: 'test-key', baseUrl: 'https://api.openweathermap.org/data/2.5', defaultCity: 'London', units: 'metric' },
    gmail: {},
    googleSheets: {},
    gemini: { apiKey: '' },
    cron: { schedule: '0 7 * * *' },
}));

const app = require('../src/index');
const weatherService = require('../src/services/weather');

const mockWeatherData = {
    city: 'London',
    country: 'GB',
    temp: 15,
    feelsLike: 12,
    tempMin: 12,
    tempMax: 18,
    humidity: 65,
    pressure: 1013,
    wind: { speed: 5, deg: 220 },
    weather: { main: 'Clouds', description: 'overcast clouds', icon: '04d' },
    visibility: 10000,
    clouds: 85,
    dt: 1700020000,
    timezone: 0,
};

const mockTomorrowData = {
    city: 'London',
    country: 'GB',
    items: [
        {
            dt: 1700106000,
            dtText: '2024-01-16 12:00:00',
            temp: 10,
            feelsLike: 7,
            tempMin: 8,
            tempMax: 12,
            humidity: 75,
            pressure: 1010,
            wind: { speed: 6, deg: 300 },
            weather: { main: 'Rain', description: 'light rain', icon: '10d' },
            clouds: 90,
            pop: 0.7,
        },
    ],
};

const mockDailyForecast = {
    city: 'London',
    country: 'GB',
    daily: [
        {
            date: '2024-01-15',
            tempMin: 8,
            tempMax: 15,
            tempAvg: 12,
            humidity: 70,
            windAvg: 5,
            pop: 0.3,
            weather: { main: 'Clouds', description: 'overcast', icon: '04d' },
        },
        {
            date: '2024-01-16',
            tempMin: 5,
            tempMax: 10,
            tempAvg: 7,
            humidity: 80,
            windAvg: 8,
            pop: 0.8,
            weather: { main: 'Rain', description: 'light rain', icon: '10d' },
        },
    ],
};

describe('API Routes', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('GET /api/health', () => {
        test('returns ok status', async () => {
            const res = await request(app).get('/api/health');
            expect(res.status).toBe(200);
            expect(res.body.status).toBe('ok');
            expect(res.body.version).toBe('1.0.0');
        });
    });

    describe('GET /api/weather/today', () => {
        test('returns current weather with advice', async () => {
            weatherService.getCurrentWeather.mockResolvedValue(mockWeatherData);

            const res = await request(app).get('/api/weather/today?city=London');
            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.weather.city).toBe('London');
            expect(res.body.data.weather.temp).toBe(15);
            expect(res.body.data.advice).toBeDefined();
            expect(res.body.data.advice.tips).toBeInstanceOf(Array);
        });

        test('returns 500 on service error', async () => {
            weatherService.getCurrentWeather.mockRejectedValue(new Error('API error'));

            const res = await request(app).get('/api/weather/today?city=InvalidCity');
            expect(res.status).toBe(500);
            expect(res.body.success).toBe(false);
        });
    });

    describe('GET /api/weather/tomorrow', () => {
        test('returns tomorrow forecast with advice', async () => {
            weatherService.getTomorrowWeather.mockResolvedValue(mockTomorrowData);

            const res = await request(app).get('/api/weather/tomorrow?city=London');
            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.city).toBe('London');
            expect(res.body.data.weather.temp).toBe(10);
            expect(res.body.data.advice).toBeDefined();
        });
    });

    describe('GET /api/weather/forecast', () => {
        test('returns multi-day forecast with advice per day', async () => {
            weatherService.getDailyForecast.mockResolvedValue(mockDailyForecast);

            const res = await request(app).get('/api/weather/forecast?city=London');
            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.daily).toBeInstanceOf(Array);
            expect(res.body.data.daily.length).toBe(2);
            expect(res.body.data.daily[0].advice).toBeDefined();
        });
    });

    describe('POST /api/chat', () => {
        test('returns 400 for empty message', async () => {
            const res = await request(app)
                .post('/api/chat')
                .send({ message: '' });
            expect(res.status).toBe(400);
        });

        test('returns 400 for missing message', async () => {
            const res = await request(app)
                .post('/api/chat')
                .send({});
            expect(res.status).toBe(400);
        });

        test('returns 400 for message over 500 chars', async () => {
            const res = await request(app)
                .post('/api/chat')
                .send({ message: 'a'.repeat(501) });
            expect(res.status).toBe(400);
        });

        test('returns greeting for hello message', async () => {
            const res = await request(app)
                .post('/api/chat')
                .send({ message: 'Hello!' });
            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
            expect(res.body.data.reply).toContain('Weather Assistant');
        });

        test('returns help info for help message', async () => {
            const res = await request(app)
                .post('/api/chat')
                .send({ message: 'What can you help me with?' });
            expect(res.status).toBe(200);
            expect(res.body.data.reply).toContain('Current weather');
        });
    });

    describe('GET /nonexistent', () => {
        test('returns 404', async () => {
            const res = await request(app).get('/nonexistent');
            expect(res.status).toBe(404);
        });
    });
});
