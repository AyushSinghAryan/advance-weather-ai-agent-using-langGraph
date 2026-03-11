/**
 * Tests for the AI Agent module
 */

// Mock all external dependencies
jest.mock('../src/services/weather', () => ({
    getCurrentWeather: jest.fn(),
    getDailyForecast: jest.fn(),
    getTomorrowWeather: jest.fn(),
    getForecast: jest.fn(),
}));

jest.mock('../src/services/gmail', () => ({
    sendDailyEmail: jest.fn(),
    buildEmailHTML: jest.fn(),
    getWeatherEmoji: jest.fn(),
}));

jest.mock('../src/services/sheets', () => ({
    appendRow: jest.fn(),
    getSheetsClient: jest.fn(),
}));

jest.mock('../src/services/scheduler', () => ({
    scheduleEmail: jest.fn(),
    getSchedules: jest.fn(),
    cancelSchedule: jest.fn(),
}));

jest.mock('../src/config', () => ({
    port: 3001,
    nodeEnv: 'test',
    openWeather: {
        apiKey: 'test-key',
        baseUrl: 'https://api.openweathermap.org/data/2.5',
        defaultCity: 'London',
        units: 'metric',
    },
    gmail: { user: 'test@test.com', appPassword: 'test', recipient: 'to@test.com' },
    googleSheets: { sheetId: 'test-id', serviceAccountEmail: 'sa@test.com', privateKey: 'key' },
    gemini: { apiKey: 'test-gemini-key' },
    cron: { schedule: '0 7 * * *' },
}));

const weatherService = require('../src/services/weather');
const gmailService = require('../src/services/gmail');
const sheetsService = require('../src/services/sheets');

// Mock weather data
const mockWeather = {
    city: 'London',
    country: 'GB',
    temp: 15,
    feelsLike: 12,
    humidity: 65,
    wind: { speed: 5, deg: 220 },
    weather: { main: 'Clouds', description: 'overcast clouds', icon: '04d' },
};

const mockForecast = {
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
    ],
};

describe('Agent Module', () => {
    describe('Tools', () => {
        const { allTools, getWeatherTool, getForecastTool, sendEmailTool, logToSheetTool, sendForecastEmailTool, scheduleEmailTool } =
            require('../src/agent/tools');

        test('exports 6 tools', () => {
            expect(allTools).toHaveLength(6);
        });

        test('all tools have name, description, and schema', () => {
            for (const tool of allTools) {
                expect(tool.name).toBeDefined();
                expect(tool.description).toBeDefined();
                expect(tool.schema).toBeDefined();
            }
        });

        test('tool names are correct', () => {
            expect(getWeatherTool.name).toBe('get_weather');
            expect(getForecastTool.name).toBe('get_forecast');
            expect(sendEmailTool.name).toBe('send_email');
            expect(logToSheetTool.name).toBe('log_to_sheet');
            expect(sendForecastEmailTool.name).toBe('send_forecast_email');
            expect(scheduleEmailTool.name).toBe('schedule_email');
        });

        test('get_weather tool calls weather service', async () => {
            weatherService.getCurrentWeather.mockResolvedValue(mockWeather);

            const result = await getWeatherTool.invoke({ city: 'London' });
            const parsed = JSON.parse(result);

            expect(parsed.success).toBe(true);
            expect(parsed.city).toBe('London');
            expect(parsed.temp).toBe(15);
            expect(weatherService.getCurrentWeather).toHaveBeenCalledWith('London');
        });

        test('get_forecast tool calls forecast service', async () => {
            weatherService.getDailyForecast.mockResolvedValue(mockForecast);

            const result = await getForecastTool.invoke({ city: 'London' });
            const parsed = JSON.parse(result);

            expect(parsed.success).toBe(true);
            expect(parsed.city).toBe('London');
            expect(parsed.daily).toBeInstanceOf(Array);
        });

        test('send_email tool calls gmail service', async () => {
            weatherService.getCurrentWeather.mockResolvedValue(mockWeather);
            gmailService.sendDailyEmail.mockResolvedValue({ sent: true, messageId: 'test-123' });

            const result = await sendEmailTool.invoke({ city: 'London' });
            const parsed = JSON.parse(result);

            expect(parsed.success).toBe(true);
            expect(parsed.action).toBe('email_sent');
            expect(gmailService.sendDailyEmail).toHaveBeenCalled();
        });

        test('log_to_sheet tool calls sheets service', async () => {
            weatherService.getCurrentWeather.mockResolvedValue(mockWeather);
            sheetsService.appendRow.mockResolvedValue({ appended: true, range: 'Sheet1!A2:H2' });

            const result = await logToSheetTool.invoke({ city: 'London' });
            const parsed = JSON.parse(result);

            expect(parsed.success).toBe(true);
            expect(parsed.action).toBe('sheet_logged');
            expect(sheetsService.appendRow).toHaveBeenCalled();
        });

        test('get_weather tool handles errors gracefully', async () => {
            weatherService.getCurrentWeather.mockRejectedValue(new Error('City not found'));

            const result = await getWeatherTool.invoke({ city: 'InvalidCity' });
            const parsed = JSON.parse(result);

            expect(parsed.success).toBe(false);
            expect(parsed.error).toContain('City not found');
        });

        test('send_email tool handles errors gracefully', async () => {
            weatherService.getCurrentWeather.mockRejectedValue(new Error('API down'));

            const result = await sendEmailTool.invoke({ city: 'London' });
            const parsed = JSON.parse(result);

            expect(parsed.success).toBe(false);
            expect(parsed.error).toContain('API down');
        });
    });

    describe('Agent Index', () => {
        const { extractToolActions } = require('../src/agent');

        test('extractToolActions returns empty array for no tool calls', () => {
            const messages = [{ content: 'Hello' }];
            const actions = extractToolActions(messages);
            expect(actions).toEqual([]);
        });

        test('extractToolActions extracts tool calls from messages', () => {
            const messages = [
                {
                    tool_calls: [
                        { name: 'get_weather', args: { city: 'London' } },
                        { name: 'send_email', args: { city: 'London' } },
                    ],
                },
            ];
            const actions = extractToolActions(messages);
            expect(actions).toHaveLength(2);
            expect(actions[0].tool).toBe('get_weather');
            expect(actions[1].tool).toBe('send_email');
        });
    });

    describe('Graph', () => {
        const { SYSTEM_PROMPT } = require('../src/agent/graph');

        test('system prompt includes all tool names', () => {
            expect(SYSTEM_PROMPT).toContain('get_weather');
            expect(SYSTEM_PROMPT).toContain('get_forecast');
            expect(SYSTEM_PROMPT).toContain('send_email');
            expect(SYSTEM_PROMPT).toContain('log_to_sheet');
        });

        test('system prompt describes assistant capabilities', () => {
            expect(SYSTEM_PROMPT).toContain('Weather Assistant');
            expect(SYSTEM_PROMPT).toContain('email');
            expect(SYSTEM_PROMPT).toContain('Google Sheets');
        });
    });
});
