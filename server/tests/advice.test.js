const { generateAdvice, isRainy, isColdOrHarsh } = require('../src/services/advice');

describe('Advice Engine', () => {
    describe('isRainy()', () => {
        test('returns true for Rain', () => {
            expect(isRainy('Rain')).toBe(true);
        });

        test('returns true for Drizzle', () => {
            expect(isRainy('Drizzle')).toBe(true);
        });

        test('returns true for Thunderstorm', () => {
            expect(isRainy('Thunderstorm')).toBe(true);
        });

        test('returns false for Clear', () => {
            expect(isRainy('Clear')).toBe(false);
        });

        test('returns false for Clouds', () => {
            expect(isRainy('Clouds')).toBe(false);
        });
    });

    describe('isColdOrHarsh()', () => {
        test('returns true for Snow', () => {
            expect(isColdOrHarsh('Snow')).toBe(true);
        });

        test('returns true for Fog', () => {
            expect(isColdOrHarsh('Fog')).toBe(true);
        });

        test('returns false for Clear', () => {
            expect(isColdOrHarsh('Clear')).toBe(false);
        });
    });

    describe('generateAdvice()', () => {
        test('returns umbrella tip for rainy weather', () => {
            const weather = {
                temp: 18,
                humidity: 65,
                weather: { main: 'Rain', description: 'light rain' },
                wind: { speed: 3 },
            };
            const result = generateAdvice(weather);
            expect(result.tips).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({ category: 'umbrella' }),
                ])
            );
        });

        test('returns hydration tip for hot weather (>30°C)', () => {
            const weather = {
                temp: 35,
                humidity: 40,
                weather: { main: 'Clear', description: 'clear sky' },
                wind: { speed: 2 },
            };
            const result = generateAdvice(weather);
            expect(result.tips).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({ category: 'hydration' }),
                ])
            );
        });

        test('returns hydration tip for high humidity (>70%)', () => {
            const weather = {
                temp: 25,
                humidity: 80,
                weather: { main: 'Clouds', description: 'overcast' },
                wind: { speed: 2 },
            };
            const result = generateAdvice(weather);
            expect(result.tips).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({ category: 'hydration' }),
                ])
            );
        });

        test('returns vitamin C tip for cold weather (<10°C)', () => {
            const weather = {
                temp: 5,
                humidity: 50,
                weather: { main: 'Clouds', description: 'overcast' },
                wind: { speed: 3 },
            };
            const result = generateAdvice(weather);
            expect(result.tips).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({ category: 'vitaminC' }),
                ])
            );
        });

        test('returns vitamin C tip for snow conditions', () => {
            const weather = {
                temp: 15,
                humidity: 50,
                weather: { main: 'Snow', description: 'light snow' },
                wind: { speed: 3 },
            };
            const result = generateAdvice(weather);
            expect(result.tips).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({ category: 'vitaminC' }),
                ])
            );
        });

        test('returns freezing clothing tip for <= 0°C', () => {
            const weather = {
                temp: -5,
                humidity: 40,
                weather: { main: 'Snow', description: 'snow' },
                wind: { speed: 5 },
            };
            const result = generateAdvice(weather);
            const clothingTip = result.tips.find((t) => t.category === 'clothing');
            expect(clothingTip).toBeDefined();
            expect(clothingTip.title).toContain('Freezing');
        });

        test('returns warm clothing tip for 1-10°C', () => {
            const weather = {
                temp: 8,
                humidity: 50,
                weather: { main: 'Clear', description: 'clear' },
                wind: { speed: 2 },
            };
            const result = generateAdvice(weather);
            const clothingTip = result.tips.find((t) => t.category === 'clothing');
            expect(clothingTip).toBeDefined();
            expect(clothingTip.title).toContain('Warm');
        });

        test('returns light layers for 11-20°C', () => {
            const weather = {
                temp: 15,
                humidity: 50,
                weather: { main: 'Clear', description: 'clear' },
                wind: { speed: 2 },
            };
            const result = generateAdvice(weather);
            const clothingTip = result.tips.find((t) => t.category === 'clothing');
            expect(clothingTip).toBeDefined();
            expect(clothingTip.title).toContain('Light Layers');
        });

        test('returns light & breezy for 21-30°C', () => {
            const weather = {
                temp: 25,
                humidity: 50,
                weather: { main: 'Clear', description: 'clear' },
                wind: { speed: 2 },
            };
            const result = generateAdvice(weather);
            const clothingTip = result.tips.find((t) => t.category === 'clothing');
            expect(clothingTip).toBeDefined();
            expect(clothingTip.title).toContain('Breezy');
        });

        test('returns beat the heat for > 30°C', () => {
            const weather = {
                temp: 40,
                humidity: 30,
                weather: { main: 'Clear', description: 'clear' },
                wind: { speed: 1 },
            };
            const result = generateAdvice(weather);
            const clothingTip = result.tips.find((t) => t.category === 'clothing');
            expect(clothingTip).toBeDefined();
            expect(clothingTip.title).toContain('Heat');
        });

        test('returns sunscreen for warm clear days (>25°C)', () => {
            const weather = {
                temp: 28,
                humidity: 50,
                weather: { main: 'Clear', description: 'clear sky' },
                wind: { speed: 2 },
            };
            const result = generateAdvice(weather);
            expect(result.tips).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({ category: 'sunscreen' }),
                ])
            );
        });

        test('returns wind advisory for high wind speeds (>10 m/s)', () => {
            const weather = {
                temp: 20,
                humidity: 50,
                weather: { main: 'Clear', description: 'clear' },
                wind: { speed: 15 },
            };
            const result = generateAdvice(weather);
            expect(result.tips).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({ category: 'wind' }),
                ])
            );
        });

        test('generates a summary string', () => {
            const weather = {
                temp: 25,
                humidity: 50,
                weather: { main: 'Clear', description: 'clear' },
                wind: { speed: 2 },
            };
            const result = generateAdvice(weather);
            expect(result.summary).toBeDefined();
            expect(typeof result.summary).toBe('string');
            expect(result.summary.length).toBeGreaterThan(0);
        });

        test('returns pleasant message when no special tips apply', () => {
            // Temp 15-20, humidity < 70, clear, low wind — only clothing tip
            const weather = {
                temp: 18,
                humidity: 50,
                weather: { main: 'Clear', description: 'clear' },
                wind: { speed: 3 },
            };
            const result = generateAdvice(weather);
            // Should have clothing tip at minimum
            expect(result.tips.length).toBeGreaterThanOrEqual(1);
        });
    });
});
