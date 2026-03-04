import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X, Send, Bot, Sparkles } from 'lucide-react';
import { api } from '../services/api';

const TOOL_LABELS = {
    get_weather: { icon: '🌤️', label: 'Weather Fetched' },
    get_forecast: { icon: '📊', label: 'Forecast Retrieved' },
    send_email: { icon: '📧', label: 'Email Sent' },
    log_to_sheet: { icon: '📋', label: 'Logged to Sheet' },
};

export default function ChatWindow({ city }) {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([
        {
            role: 'bot',
            text: 'Hey there! 👋 I\'m your AI Weather Agent powered by Gemini. I can:\n\n🌤️ Get weather for any city\n📊 Show 5-day forecasts\n📧 Send weather emails\n📋 Log data to Google Sheets\n\nTry: "Get weather for Tokyo and send me an email"',
        },
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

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
                .filter((m) => m.role === 'user')
                .slice(-5) // Last 5 user messages for context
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
        </>
    );
}
