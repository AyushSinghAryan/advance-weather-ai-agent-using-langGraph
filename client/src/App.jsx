import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import ChatWindow from './components/ChatWindow';
import Today from './pages/Today';
import Tomorrow from './pages/Tomorrow';
import Forecast from './pages/Forecast';

export default function App() {
    const [city, setCity] = useState('London');

    return (
        <BrowserRouter>
            <Navbar city={city} onCityChange={setCity} />
            <Routes>
                <Route path="/" element={<Navigate to="/today" replace />} />
                <Route path="/today" element={<Today city={city} />} />
                <Route path="/tomorrow" element={<Tomorrow city={city} />} />
                <Route path="/forecast" element={<Forecast city={city} />} />
            </Routes>
            <ChatWindow city={city} />
        </BrowserRouter>
    );
}
