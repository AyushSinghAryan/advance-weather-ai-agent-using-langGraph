import { Droplets, Wind, Thermometer, Eye } from 'lucide-react';
import { getWeatherEmoji } from '../utils/helpers';

export default function WeatherCard({ weather, size = 'large' }) {
    if (!weather) return null;

    const isLarge = size === 'large';

    return (
        <div className={`glass-card weather-hero ${!isLarge ? 'weather-hero-small' : ''}`} id="weather-card">
            <div className="weather-icon">
                {getWeatherEmoji(weather.weather?.main)}
            </div>

            <div className="weather-temp">
                {weather.temp}
                <span className="weather-temp-unit">°C</span>
            </div>

            <div className="weather-description">
                {weather.weather?.description}
            </div>

            <div className="weather-city">
                📍 {weather.city}{weather.country ? `, ${weather.country}` : ''}
            </div>

            <div className="weather-meta">
                <div className="weather-meta-item">
                    <Thermometer size={16} color="var(--text-tertiary)" />
                    <span className="weather-meta-label">Feels Like</span>
                    <span className="weather-meta-value">{weather.feelsLike}°C</span>
                </div>
                <div className="weather-meta-item">
                    <Droplets size={16} color="var(--color-hydration)" />
                    <span className="weather-meta-label">Humidity</span>
                    <span className="weather-meta-value">{weather.humidity}%</span>
                </div>
                <div className="weather-meta-item">
                    <Wind size={16} color="var(--color-wind)" />
                    <span className="weather-meta-label">Wind</span>
                    <span className="weather-meta-value">{weather.wind?.speed} m/s</span>
                </div>
                {weather.visibility && (
                    <div className="weather-meta-item">
                        <Eye size={16} color="var(--text-tertiary)" />
                        <span className="weather-meta-label">Visibility</span>
                        <span className="weather-meta-value">{(weather.visibility / 1000).toFixed(1)} km</span>
                    </div>
                )}
            </div>
        </div>
    );
}
