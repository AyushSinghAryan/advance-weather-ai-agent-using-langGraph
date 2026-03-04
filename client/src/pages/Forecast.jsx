import { useState, useEffect } from 'react';
import { Droplets, Wind } from 'lucide-react';
import { api } from '../services/api';
import { getWeatherEmoji, formatDayName } from '../utils/helpers';
import AdvicePanel from '../components/AdvicePanel';
import ForecastChart from '../components/ForecastChart';

export default function Forecast({ city }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedDay, setSelectedDay] = useState(null);

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            const result = await api.getForecast(city);
            setData(result);
            setSelectedDay(null);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [city]);

    if (loading) {
        return (
            <div className="page-container">
                <div className="loading-container">
                    <div className="loading-spinner" />
                    <div className="loading-text">Fetching forecast for {city}...</div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="page-container">
                <div className="error-container">
                    <div className="error-icon">⚠️</div>
                    <div className="error-title">Couldn't Load Forecast</div>
                    <div className="error-message">{error}</div>
                    <button className="error-retry-btn" onClick={fetchData}>
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="page-container" id="forecast-page">
            <div className="page-header">
                <h1 className="page-title">5-Day Forecast</h1>
                <p className="page-subtitle">
                    Extended outlook for {data?.city || city}{data?.country ? `, ${data.country}` : ''}
                </p>
            </div>

            {/* Day Cards */}
            <div className="forecast-grid">
                {data?.daily?.map((day, index) => (
                    <div
                        key={day.date}
                        className="glass-card forecast-day-card"
                        style={{
                            cursor: 'pointer',
                            borderColor: selectedDay === index ? 'var(--accent-primary)' : undefined,
                            boxShadow: selectedDay === index ? 'var(--shadow-glow)' : undefined,
                        }}
                        onClick={() => setSelectedDay(selectedDay === index ? null : index)}
                    >
                        <div className="forecast-day-name">{formatDayName(day.date)}</div>
                        <div className="forecast-day-icon">{getWeatherEmoji(day.weather?.main)}</div>
                        <div className="forecast-day-temps">
                            <span className="forecast-day-temp-high">{day.tempMax}°</span>
                            <span className="forecast-day-temp-low">{day.tempMin}°</span>
                        </div>
                        <div className="forecast-day-desc">{day.weather?.description}</div>
                        <div className="forecast-day-meta">
                            <span><Droplets size={12} /> {day.humidity}%</span>
                            <span><Wind size={12} /> {day.windAvg} m/s</span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Temperature Trend Chart */}
            <ForecastChart data={data?.daily} />

            {/* Selected Day Advice */}
            {selectedDay !== null && data?.daily?.[selectedDay] && (
                <div style={{ marginTop: 24 }}>
                    <h2 style={{
                        fontSize: '1.1rem',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        marginBottom: 8
                    }}>
                        Advice for {formatDayName(data.daily[selectedDay].date)}
                    </h2>
                    <AdvicePanel advice={data.daily[selectedDay].advice} />
                </div>
            )}
        </div>
    );
}
