# advance-weather-ai-agent-using-langGraph

An intelligent weather assistant powered by **Google Gemini AI** and **LangGraph.js** that provides real-time weather data, actionable advice, and automated notifications.

## ✨ Features

- 🌤 **Real-time Weather** — Current weather and 5-day forecast via OpenWeather API
- 🤖 **AI Agent** — Natural language chat powered by Google Gemini with tool-calling via LangGraph
- 📧 **Email Reports** — Styled HTML weather emails sent via Gmail API (OAuth2)
- 📊 **Google Sheets Logging** — Automatically logs weather data to Google Sheets
- 🧠 **Smart Advice Engine** — Generates tips for umbrella, hydration, clothing, sunscreen, etc.
- ⏰ **Daily Cron Job** — Automated daily weather reports at a configurable time

## 🏗 Architecture

```
├── client/          # React frontend (Vite)
│   ├── src/
│   │   ├── components/  # Chat, Weather cards, Forecast views
│   │   └── ...
│   └── ...
├── server/          # Node.js + Express backend
│   ├── src/
│   │   ├── agent/       # LangGraph AI agent (graph, tools)
│   │   ├── services/    # Weather, Gmail, Sheets, Advice
│   │   ├── routes/      # API endpoints
│   │   ├── jobs/        # Cron scheduler
│   │   └── utils/       # Logger
│   └── ...
└── README.md
```

## 🛠 Tech Stack

| Layer      | Technology                                                    |
| ---------- | ------------------------------------------------------------- |
| Frontend   | React, Vite, CSS                                              |
| Backend    | Node.js, Express                                              |
| AI Agent   | Google Gemini 2.5 Flash, LangGraph.js, LangChain              |
| Email      | Gmail API (OAuth2)                                            |
| Sheets     | Google Sheets API v4 (Service Account)                        |
| Weather    | OpenWeather API                                               |
| Scheduler  | node-cron                                                     |

## 🚀 Getting Started

### Prerequisites

- Node.js ≥ 18
- An [OpenWeather API key](https://openweathermap.org/api)
- Google Cloud project with Gmail API & Sheets API enabled
- [Gemini API key](https://aistudio.google.com/apikey)

### Installation

```bash
# Clone the repo
git clone https://github.com/AyushSinghAryan/advance-weather-ai-agent-using-langGraph.git
cd advance-weather-ai-agent-using-langGraph

# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### Configuration

Create a `.env` file in the `server/` directory:

```env
# OpenWeather API
OPENWEATHER_API_KEY=your_openweather_api_key
DEFAULT_CITY=London

# Gmail OAuth2
GMAIL_USER=your-email@gmail.com
EMAIL_RECIPIENT=recipient@gmail.com
GMAIL_CLIENT_ID=your_client_id
GMAIL_CLIENT_SECRET=your_client_secret
GMAIL_REFRESH_TOKEN=your_refresh_token

# Google Sheets
GOOGLE_SHEET_ID=your_sheet_id
GOOGLE_SERVICE_ACCOUNT_EMAIL=your-sa@your-project.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_KEY_HERE\n-----END PRIVATE KEY-----"

# Google Gemini AI
GEMINI_API_KEY=your_gemini_api_key

# Server
PORT=3001
NODE_ENV=development

# Cron Schedule (default: 7:00 AM daily)
CRON_SCHEDULE=0 7 * * *
```

### Running

```bash
# Start the server
cd server
npm start

# Start the client (in a new terminal)
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

## 🤖 AI Agent Tools

The Gemini-powered agent can perform these actions via natural language:

| Tool             | Description                                        |
| ---------------- | -------------------------------------------------- |
| `get_weather`    | Fetch current weather + advice for any city         |
| `get_forecast`   | Fetch 5-day weather forecast for any city           |
| `send_email`     | Send a styled weather report email                  |
| `log_to_sheet`   | Log weather data to Google Sheets                   |

### Example Chat Commands

- *"What's the weather in Tokyo?"*
- *"Send me a weather email for Delhi"*
- *"Log London weather to the sheet"*
- *"Get the 5-day forecast for New York"*

## 📄 License

MIT
