# advance-weather-ai-chat-agent-using-langGraph

An AI-powered weather assistant with a React frontend and Node.js backend, built using LangGraph + Gemini for tool-driven chat workflows.

It fetches weather data, generates dynamic advice, sends Gmail reports, writes to Google Sheets, supports scheduling, and includes Telegram bot integration.

## ✨ Features

- 🌤 Real-time weather for today, tomorrow, and 5-day forecast (OpenWeather)
- 🤖 Gemini + LangGraph agent with tool-calling for multi-step weather actions
- 🧠 Dynamic advice generation with Groq (plus reliable local fallback rules)
- 😈 Configurable humorous/snarky advice tone with emoji-friendly tips
- 📧 Styled Gmail weather/forecast emails (OAuth2)
- 📊 Google Sheets weather logging + forecast sheet links in emails
- ⏰ Scheduled one-shot weather/forecast emails at user-selected times
- 📅 Daily cron automation for weather reporting
- 💬 In-app chat assistant and Telegram bot support

## 🧱 Project Structure

```text
.
├── client/                      # React + Vite frontend
│   └── src/
│       ├── components/          # Weather card, advice panel, chat UI
│       ├── pages/               # Today, Tomorrow, Forecast pages
│       └── services/            # API client
├── server/                      # Express backend
│   └── src/
│       ├── agent/               # LangGraph graph + tools
│       ├── jobs/                # Daily cron jobs
│       ├── routes/              # REST APIs (weather/chat/scheduler/auth)
│       ├── services/            # Weather, advice, gmail, sheets, telegram
│       └── utils/               # Logger and helpers
└── README.md
```

## 🛠 Tech Stack

| Layer | Tech |
| --- | --- |
| Frontend | React, Vite, CSS |
| Backend | Node.js, Express |
| AI Agent | LangGraph, LangChain, Gemini 2.5 Flash |
| Advice LLM | Groq Chat Completions API |
| Weather | OpenWeather API |
| Email | Gmail API (OAuth2) |
| Spreadsheets | Google Sheets API |
| Scheduling | node-cron |
| Messaging | node-telegram-bot-api |

## 🚀 Quick Start

### 1) Clone and install

```bash
git clone https://github.com/AyushSinghAryan/advance-weather-ai-agent-using-langGraph.git
cd advance-weather-ai-agent-using-langGraph

cd server && npm install
cd ../client && npm install
```

### 2) Configure backend env

Create `server/.env` (or copy from `server/.env.example`) and set:

```env
# OpenWeather
OPENWEATHER_API_KEY=your_openweather_api_key
DEFAULT_CITY=London

# Gemini (agent)
GEMINI_API_KEY=your_gemini_api_key

# Groq (dynamic advice)
GROQ_API_KEY=your_groq_api_key
GROQ_API_URL=https://api.groq.com/openai/v1
GROQ_MODEL=llama-3.1-8b-instant
GROQ_TIMEOUT_MS=7000

# Gmail OAuth2
GMAIL_USER=your-email@gmail.com
EMAIL_RECIPIENT=recipient@gmail.com
GMAIL_CLIENT_ID=your_gmail_client_id
GMAIL_CLIENT_SECRET=your_gmail_client_secret
GMAIL_REFRESH_TOKEN=your_gmail_refresh_token

# Google Sheets
GOOGLE_SHEET_ID=your_google_sheet_id
GOOGLE_SERVICE_ACCOUNT_EMAIL=your-sa@your-project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_KEY_HERE\n-----END PRIVATE KEY-----"

# Telegram (optional)
TELEGRAM_BOT_TOKEN=your_telegram_bot_token

# Server / scheduler
PORT=3001
NODE_ENV=development
CRON_SCHEDULE=0 7 * * *
```

### 3) Run

```bash
# terminal 1
cd server
npm start

# terminal 2
cd client
npm run dev
```

Frontend: http://localhost:5173  
Backend health: http://localhost:3001/api/health

## 🤖 Agent Tooling

The AI agent can call these tools:

| Tool | Description |
| --- | --- |
| `get_weather` | Current weather + advice |
| `get_forecast` | 5-day weather forecast |
| `send_email` | Send current-weather report email |
| `log_to_sheet` | Log weather/advice to Google Sheets |
| `send_forecast_email` | Email 5-day forecast with sheet link |
| `schedule_email` | Schedule weather/forecast email at a specific time |

## 💬 Example Prompts

- "What is the weather in London right now?"
- "Send weather of Delhi to me by email"
- "Schedule a forecast email for Mumbai at 18:30"
- "Log Tokyo weather to sheet"

## 🔒 Notes

- Dynamic Groq advice is used when available.
- If Groq fails or returns invalid output, the app automatically falls back to local rule-based advice.
- Do not commit real `.env` secrets to Git.

## 📄 License

MIT
