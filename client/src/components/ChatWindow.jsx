import { useState, useRef, useEffect, useCallback } from 'react';
import { MessageCircle, X, Send, Bot, Sparkles, Clock } from 'lucide-react';
import { api } from '../services/api';

const TOOL_LABELS = {
    get_weather: { icon: '🌤️', label: 'Weather Fetched' },
    get_forecast: { icon: '📊', label: 'Forecast Retrieved' },
    send_email: { icon: '📧', label: 'Email Sent' },
    log_to_sheet: { icon: '📋', label: 'Logged to Sheet' },
    schedule_email: { icon: '⏰', label: 'Email Scheduled' },
};

export default function ChatWindow({ city }) {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([
        {
            role: 'bot',
            text: 'Hey there! 👋 I\'m your AI Weather Agent powered by Gemini. I can:\n\n🌤️ Get weather for any city\n📊 Show 5-day forecasts\n📧 Send weather emails\n📋 Log data to Google Sheets\n⏰ Schedule weather emails\n\nTry: "Schedule a forecast email for Delhi at 6 PM"',
        },
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    // ── Scheduler state ──
    const [showScheduler, setShowScheduler] = useState(false);
    const [scheduleCity, setScheduleCity] = useState('');
    const [scheduleType, setScheduleType] = useState('weather');
    const [scheduleTime, setScheduleTime] = useState('');
    const [scheduleRecipient, setScheduleRecipient] = useState('');
    const [activeSchedules, setActiveSchedules] = useState([]);
    const [scheduleLoading, setScheduleLoading] = useState(false);
    const [toast, setToast] = useState(null);

    const showToast = (msg, isError = false) => {
        setToast({ msg, isError });
        setTimeout(() => setToast(null), 3500);
    };

    const loadSchedules = useCallback(async () => {
        try {
            const data = await api.getSchedules();
            setActiveSchedules(data);
        } catch (_) { }
    }, []);

    useEffect(() => {
        if (isOpen) loadSchedules();
    }, [isOpen, loadSchedules]);

    // Pre-fill city from navbar context
    useEffect(() => {
        if (city) setScheduleCity(city);
    }, [city]);

    const handleCreateSchedule = async () => {
        if (!scheduleCity.trim() || !scheduleTime) {
            showToast('Please enter a city and time.', true);
            return;
        }
        setScheduleLoading(true);
        try {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (scheduleRecipient.trim() && !emailRegex.test(scheduleRecipient.trim())) {
                showToast('Invalid email address.', true);
                return;
            }
            await api.createSchedule(
                scheduleCity.trim(),
                scheduleType,
                scheduleTime,
                scheduleRecipient.trim() || undefined,
            );
            showToast(`⏰ Scheduled ${scheduleType} email for ${scheduleCity.trim()} at ${scheduleTime}`);
            setShowScheduler(false);
            setScheduleRecipient('');
            loadSchedules();
        } catch (err) {
            showToast(err.message, true);
        } finally {
            setScheduleLoading(false);
        }
    };

    const handleCancelSchedule = async (id) => {
        try {
            await api.cancelSchedule(id);
            setActiveSchedules((prev) => prev.filter((s) => s.id !== id));
        } catch (err) {
            showToast(err.message, true);
        }
    };

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isOpen]);

    const sendMessage = async () => {
        const text = input.trim();
        if (!text || isLoading) return;

        const userMessage = { role: 'user', text };
        setMessages((prev) => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        try {
            // Build history from previous messages for multi-turn
            const history = messages
                .filter((m) => m.role === 'user' || m.role === 'bot')
                .slice(-10) // Last 10 messages (user + bot) for context
                .map((m) => ({ role: m.role, text: m.text }));

            const data = await api.sendMessage(text, city, history);
            const botMessage = {
                role: 'bot',
                text: data.reply,
                toolActions: data.toolActions || [],
            };
            setMessages((prev) => [...prev, botMessage]);
        } catch (error) {
            setMessages((prev) => [
                ...prev,
                { role: 'bot', text: `Sorry, something went wrong: ${error.message}` },
            ]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    return (
        <>
            {/* Toggle Button */}
            <button
                className="chat-toggle"
                onClick={() => setIsOpen(!isOpen)}
                id="chat-toggle"
                aria-label={isOpen ? 'Close chat' : 'Open chat'}
            >
                {isOpen ? <X size={24} /> : <MessageCircle size={24} />}
            </button>

            {/* Toast notification */}
            {toast && (
                <div className={`scheduler-toast ${toast.isError ? 'scheduler-toast-error' : ''}`}>
                    {toast.msg}
                </div>
            )}

            {/* Chat Window */}
            {isOpen && (
                <div className="chat-window" id="chat-window">
                    <div className="chat-header">
                        <div className="chat-header-title">
                            <Bot size={18} />
                            <Sparkles size={12} style={{ color: '#667eea' }} />
                            AI Weather Agent
                        </div>
                        <button
                            className="chat-header-close"
                            onClick={() => setIsOpen(false)}
                            aria-label="Close chat"
                        >
                            <X size={14} />
                        </button>
                    </div>

                    <div className="chat-messages" id="chat-messages">
                        {messages.map((msg, index) => (
                            <div key={index} className={`chat-message ${msg.role}`}>
                                <div className="chat-message-text">{msg.text}</div>
                                {/* Tool action badges */}
                                {msg.toolActions && msg.toolActions.length > 0 && (
                                    <div className="chat-tool-actions">
                                        {msg.toolActions.map((action, i) => {
                                            const toolInfo = TOOL_LABELS[action.tool] || {
                                                icon: '⚡',
                                                label: action.tool,
                                            };
                                            return (
                                                <span key={i} className="chat-tool-badge">
                                                    {toolInfo.icon} {toolInfo.label}
                                                </span>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        ))}
                        {isLoading && (
                            <div className="chat-typing">
                                <Bot size={14} style={{ marginRight: '6px', opacity: 0.7 }} />
                                <div className="chat-typing-dot" />
                                <div className="chat-typing-dot" />
                                <div className="chat-typing-dot" />
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Active schedule chips — inside chat window, above toolbar */}
                    {activeSchedules.length > 0 && (
                        <div className="scheduler-chips">
                            {activeSchedules.map((s) => (
                                <span key={s.id} className="scheduler-chip">
                                    ⏰ {s.city} · {s.type} · {s.time}
                                    <button
                                        className="scheduler-chip-remove"
                                        onClick={() => handleCancelSchedule(s.id)}
                                        aria-label="Cancel schedule"
                                    >
                                        <X size={10} />
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}

                    {/* ── Toolbar + input area ── */}
                    <div className="chat-toolbar">
                        <button
                            className={`chat-toolbar-btn ${showScheduler ? 'active' : ''}`}
                            onClick={() => setShowScheduler((v) => !v)}
                            title="Schedule email"
                            aria-label="Toggle scheduler"
                        >
                            <Clock size={16} />
                        </button>
                    </div>

                    <div className="chat-input-area">
                        <input
                            ref={inputRef}
                            className="chat-input"
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="Ask the AI agent anything..."
                            id="chat-input"
                            maxLength={500}
                            disabled={isLoading}
                        />
                        <button
                            className="chat-send-btn"
                            onClick={sendMessage}
                            disabled={!input.trim() || isLoading}
                            id="chat-send"
                            aria-label="Send message"
                        >
                            <Send size={18} />
                        </button>
                    </div>
                </div>
            )}

            {/* ── Scheduler panel — fixed overlay above chat window, outside overflow:hidden ── */}
            {isOpen && showScheduler && (
                <div className="scheduler-panel">
                    <div className="scheduler-panel-header">
                        <span>⏰ Schedule Email</span>
                        <button
                            className="scheduler-panel-close"
                            onClick={() => setShowScheduler(false)}
                            aria-label="Close scheduler"
                        >
                            <X size={12} />
                        </button>
                    </div>
                    <div className="scheduler-fields">
                        <input
                            className="scheduler-input"
                            type="text"
                            placeholder="City (e.g. Delhi)"
                            value={scheduleCity}
                            onChange={(e) => setScheduleCity(e.target.value)}
                        />
                        <div className="scheduler-type-toggle">
                            <button
                                className={`scheduler-type-btn ${scheduleType === 'weather' ? 'active' : ''}`}
                                onClick={() => setScheduleType('weather')}
                            >
                                🌤️ Current
                            </button>
                            <button
                                className={`scheduler-type-btn ${scheduleType === 'forecast' ? 'active' : ''}`}
                                onClick={() => setScheduleType('forecast')}
                            >
                                📊 Forecast
                            </button>
                        </div>
                        <input
                            className="scheduler-input"
                            type="time"
                            value={scheduleTime}
                            onChange={(e) => setScheduleTime(e.target.value)}
                        />
                        <input
                            className="scheduler-input"
                            type="email"
                            placeholder="Recipient email (optional)"
                            value={scheduleRecipient}
                            onChange={(e) => setScheduleRecipient(e.target.value)}
                        />
                        <button
                            className="scheduler-confirm-btn"
                            onClick={handleCreateSchedule}
                            disabled={scheduleLoading}
                        >
                            {scheduleLoading ? 'Scheduling…' : '⏰ Schedule'}
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}
