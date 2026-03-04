import { useState, useEffect } from 'react';
import { api } from '../services/api';
import WeatherCard from '../components/WeatherCard';
import AdvicePanel from '../components/AdvicePanel';

export default function Tomorrow({ city }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            const result = await api.getTomorrow(city);
            setData(result);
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
                    <div className="loading-text">Fetching tomorrow's forecast for {city}...</div>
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
        <div className="page-container" id="tomorrow-page">
            <div className="page-header">
                <h1 className="page-title">Tomorrow's Forecast</h1>
                <p className="page-subtitle">
                    What to expect tomorrow in {data?.city || city}
                </p>
            </div>

            <WeatherCard weather={{ ...data?.weather, city: data?.city, country: data?.country }} />
            <AdvicePanel advice={data?.advice} />
        </div>
    );
}
