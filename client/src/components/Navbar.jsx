import { NavLink } from 'react-router-dom';
import { Sun, CloudSun, Calendar, MapPin } from 'lucide-react';
import { useState } from 'react';

export default function Navbar({ city, onCityChange }) {
    const [inputValue, setInputValue] = useState(city);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (inputValue.trim()) {
            onCityChange(inputValue.trim());
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') {
            handleSubmit(e);
        }
    };

    return (
        <nav className="navbar" id="main-navbar">
            <div className="navbar-brand">
                <div className="navbar-brand-icon">🌤</div>
                <span>Weather Assistant</span>
            </div>

            <div className="navbar-links">
                <NavLink
                    to="/today"
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                    id="nav-today"
                >
                    <Sun size={16} />
                    Today
                </NavLink>
                <NavLink
                    to="/tomorrow"
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                    id="nav-tomorrow"
                >
                    <CloudSun size={16} />
                    Tomorrow
                </NavLink>
                <NavLink
                    to="/forecast"
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                    id="nav-forecast"
                >
                    <Calendar size={16} />
                    Forecast
                </NavLink>
            </div>

            <div className="navbar-city-input">
                <MapPin size={16} color="var(--text-tertiary)" />
                <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onBlur={handleSubmit}
                    placeholder="Enter city..."
                    id="city-input"
                    aria-label="City name"
                />
            </div>
        </nav>
    );
}
