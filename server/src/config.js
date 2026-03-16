require('dotenv').config();

const config = {
  port: parseInt(process.env.PORT, 10) || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',

  openWeather: {
    apiKey: process.env.OPENWEATHER_API_KEY,
    baseUrl: 'https://api.openweathermap.org/data/2.5',
    defaultCity: process.env.DEFAULT_CITY || 'London',
    units: 'metric',
  },

  gmail: {
    clientId: process.env.GMAIL_CLIENT_ID,
    clientSecret: process.env.GMAIL_CLIENT_SECRET,
    refreshToken: process.env.GMAIL_REFRESH_TOKEN,
    user: process.env.GMAIL_USER,
    recipient: process.env.EMAIL_RECIPIENT,
  },

  googleSheets: {
    sheetId: process.env.GOOGLE_SHEET_ID,
    serviceAccountEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    privateKey: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  },

  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
  },

  groq: {
    apiKey: process.env.GROQ_API_KEY,
    apiUrl: process.env.GROQ_API_URL || 'https://api.groq.com/openai/v1',
    model: process.env.GROQ_MODEL,
    timeoutMs: process.env.GROQ_TIMEOUT_MS ? parseInt(process.env.GROQ_TIMEOUT_MS, 10) : undefined,
  },

  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
  },

  cron: {
    schedule: process.env.CRON_SCHEDULE || '0 7 * * *',
  },
};

// Validate required config
const requiredKeys = ['openWeather.apiKey'];
for (const key of requiredKeys) {
  const parts = key.split('.');
  let value = config;
  for (const part of parts) {
    value = value?.[part];
  }
  if (!value) {
    console.warn(`⚠️  Missing required config: ${key}. Some features may not work.`);
  }
}

module.exports = config;
