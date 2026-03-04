const { normalizeCurrentWeather, normalizeForecastItem } = require('../src/services/weather');

// Mock axios
jest.mock('axios', () => {
    const mockAxios = {
        create: jest.fn(() => mockAxios),
        get: jest.fn(),
        defaults: { params: {} },
        interceptors: {
            request: { use: jest.fn() },
            response: { use: jest.fn() },
        },
    };
    return mockAxios;
});

describe('Weather Service', () => {
    describe('normalizeCurrentWeather()', () => {
        test('normalizes raw API response correctly', () => {
            const raw = {
                name: 'London',
                sys: { country: 'GB', sunrise: 1700000000, sunset: 1700040000 },
                main: {
                    temp: 12.6,
                    feels_like: 10.2,
                    temp_min: 10,
                    temp_max: 14,
                    humidity: 72,
                    pressure: 1013,
                },
                wind: { speed: 5.4, deg: 220 },
                weather: [{ main: 'Clouds', description: 'overcast clouds', icon: '04d' }],
                visibility: 10000,
                clouds: { all: 85 },
                dt: 1700020000,
                timezone: 0,
            };

            const result = normalizeCurrentWeather(raw);

            expect(result.city).toBe('London');
            expect(result.country).toBe('GB');
            expect(result.temp).toBe(13);
            expect(result.feelsLike).toBe(10);
            expect(result.humidity).toBe(72);
            expect(result.wind.speed).toBe(5.4);
            expect(result.weather.main).toBe('Clouds');
            expect(result.weather.description).toBe('overcast clouds');
        });

        test('rounds temperatures to integers', () => {
            const raw = {
                name: 'Test',
                sys: {},
                main: {
                    temp: 15.7,
                    feels_like: 14.3,
                    temp_min: 13.2,
                    temp_max: 17.8,
                    humidity: 60,
                    pressure: 1015,
                },
                wind: { speed: 2, deg: 180 },
                weather: [{ main: 'Clear', description: 'clear sky', icon: '01d' }],
                visibility: 10000,
                dt: 1700020000,
                timezone: 0,
            };

            const result = normalizeCurrentWeather(raw);
            expect(result.temp).toBe(16);
            expect(result.feelsLike).toBe(14);
            expect(result.tempMin).toBe(13);
            expect(result.tempMax).toBe(18);
        });
    });

    describe('normalizeForecastItem()', () => {
        test('normalizes forecast item correctly', () => {
            const item = {
                dt: 1700020000,
                dt_txt: '2024-01-15 12:00:00',
                main: {
                    temp: 8.5,
                    feels_like: 5.2,
                    temp_min: 7,
                    temp_max: 10,
                    humidity: 80,
                    pressure: 1010,
                },
                wind: { speed: 7, deg: 300 },
                weather: [{ main: 'Rain', description: 'light rain', icon: '10d' }],
                clouds: { all: 90 },
                pop: 0.7,
            };

            const result = normalizeForecastItem(item);

            expect(result.dt).toBe(1700020000);
            expect(result.dtText).toBe('2024-01-15 12:00:00');
            expect(result.temp).toBe(9);
            expect(result.humidity).toBe(80);
            expect(result.weather.main).toBe('Rain');
            expect(result.pop).toBe(0.7);
        });
    });
});
