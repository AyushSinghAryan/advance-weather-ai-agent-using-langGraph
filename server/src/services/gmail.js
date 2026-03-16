const { google } = require('googleapis');
const config = require('../config');
const logger = require('../utils/logger');

let gmailClient = null;
let oauth2Client = null;

/**
 * Initialize the Gmail API client with OAuth2 (lazy)
 */
function getGmailClient() {
  if (gmailClient) return gmailClient;

  const { clientId, clientSecret, refreshToken } = config.gmail;

  if (!clientId || !clientSecret || !refreshToken) {
    logger.warn('Gmail OAuth2 credentials not configured. Email sending disabled.');
    return null;
  }

  oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });

  gmailClient = google.gmail({ version: 'v1', auth: oauth2Client });
  logger.info('Gmail API client initialized with OAuth2');

  return gmailClient;
}

/**
 * Get the configured OAuth2 client (for use by auth route)
 */
function getOAuth2Client() {
  if (!oauth2Client) {
    const { clientId, clientSecret } = config.gmail;
    if (!clientId || !clientSecret) return null;
    oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      `http://localhost:${config.port}/api/auth/gmail/callback`
    );
  }
  return oauth2Client;
}

/**
 * Generate styled HTML email body
 */
function buildEmailHTML(weatherData, advice) {
  const tipRows = advice.tips
    .map(
      (tip) => `
    <tr>
      <td style="padding: 12px 16px; border-bottom: 1px solid #2a2a3e;">
        <span style="font-size: 25px; margin-right: 8px; color:#ffd76a;">${tip.icon}</span>
        <strong style="color: #f4f6ff; font-size:16px;">${tip.title}</strong>
        <br/>
        <span style="color: #c8cdea; font-size: 15px; line-height:1.6;">${tip.message}</span>
      </td>
    </tr>
  `
    )
    .join('');

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0; padding:0; background-color:#0f0f1a; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
  <div style="max-width:600px; margin:0 auto; background: linear-gradient(135deg, #1a1a2e, #16213e); border-radius:12px; overflow:hidden; border:1px solid #2a2a3e;">
    
    <!-- Header -->
    <div style="background: linear-gradient(135deg, #667eea, #764ba2); padding: 32px 24px; text-align:center;">
      <h1 style="margin:0; font-size:28px; color:#fff;">🌤 Weather Assistant</h1>
      <p style="margin:8px 0 0; color:rgba(255,255,255,0.85); font-size:14px;">
        Daily Weather Report — ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
      </p>
    </div>

    <!-- Weather Summary -->
    <div style="padding: 24px; text-align:center;">
      <div style="font-size: 48px; margin-bottom: 8px;">
        ${getWeatherEmoji(weatherData.weather?.main)}
      </div>
      <h2 style="margin:0; color:#fff; font-size: 36px;">${weatherData.temp}°C</h2>
      <p style="margin:4px 0; color:#a0a0c0; text-transform:capitalize;">${weatherData.weather?.description || ''}</p>
      <p style="margin:4px 0; color:#8080a0; font-size:14px;">
        ${weatherData.city}${weatherData.country ? ', ' + weatherData.country : ''}
      </p>
      
      <div style="display:flex; justify-content:center; gap:32px; margin-top:16px;">
        <div>
          <span style="color:#8080a0; font-size:12px;">Feels Like</span><br/>
          <strong style="color:#e0e0ff;">${weatherData.feelsLike}°C</strong>
        </div>
        <div>
          <span style="color:#8080a0; font-size:12px;">Humidity</span><br/>
          <strong style="color:#e0e0ff;">${weatherData.humidity}%</strong>
        </div>
        <div>
          <span style="color:#8080a0; font-size:12px;">Wind</span><br/>
          <strong style="color:#e0e0ff;">${weatherData.wind?.speed || 0} m/s</strong>
        </div>
      </div>
    </div>

    <!-- Advice -->
    <div style="padding: 0 24px 24px;">
      <h3 style="color:#667eea; margin:0 0 12px; font-size:16px; text-transform:uppercase; letter-spacing:1px;">
        Today's Advice
      </h3>
      <table style="width:100%; border-collapse:collapse; background:rgba(255,255,255,0.03); border-radius:8px; overflow:hidden;">
        ${tipRows || '<tr><td style="padding:16px; color:#a0a0c0;">✅ Conditions are pleasant — enjoy your day!</td></tr>'}
      </table>
    </div>

    <!-- Footer -->
    <div style="padding:16px 24px; text-align:center; border-top:1px solid #2a2a3e;">
      <p style="margin:0; color:#6060a0; font-size:12px;">
        Powered by OpenWeather • Weather Assistant v1.0
      </p>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Map weather condition to emoji
 */
function getWeatherEmoji(main) {
  const map = {
    Clear: '☀️',
    Clouds: '☁️',
    Rain: '🌧️',
    Drizzle: '🌦️',
    Thunderstorm: '⛈️',
    Snow: '❄️',
    Mist: '🌫️',
    Fog: '🌫️',
    Haze: '🌫️',
    Smoke: '🌫️',
    Dust: '🌪️',
    Tornado: '🌪️',
  };
  return map[main] || '🌤️';
}

/**
 * RFC 2047 MIME encode a string for use in email headers (supports emojis/UTF-8)
 */
function mimeEncode(text) {
  return '=?UTF-8?B?' + Buffer.from(text, 'utf-8').toString('base64') + '?=';
}

/**
 * Encode email in base64url format for Gmail API
 */
function createRawEmail({ from, to, subject, html }) {
  const boundary = 'boundary_' + Date.now();

  // Extract display name and email from "Display Name <email>" format
  const fromMatch = from.match(/^"?(.+?)"?\s*<(.+)>$/);
  const fromHeader = fromMatch
    ? `${mimeEncode(fromMatch[1])} <${fromMatch[2]}>`
    : from;

  const emailLines = [
    `From: ${fromHeader}`,
    `To: ${to}`,
    `Subject: ${mimeEncode(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(html).toString('base64'),
    '',
    `--${boundary}--`,
  ];
  const rawEmail = emailLines.join('\r\n');
  return Buffer.from(rawEmail)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Send the daily weather email via Gmail API
 */
async function sendDailyEmail(weatherData, advice, recipientOverride) {
  const gmail = getGmailClient();
  if (!gmail) {
    logger.warn('Skipping email — Gmail OAuth2 not configured');
    return { sent: false, reason: 'Gmail OAuth2 not configured' };
  }

  const to = recipientOverride || config.gmail.recipient;
  if (!to) {
    logger.warn('Skipping email — no recipient configured');
    return { sent: false, reason: 'No recipient configured' };
  }

  const from = config.gmail.user;
  if (!from) {
    logger.warn('Skipping email — GMAIL_USER not configured');
    return { sent: false, reason: 'GMAIL_USER not configured' };
  }

  const html = buildEmailHTML(weatherData, advice);
  const subject = `${getWeatherEmoji(weatherData.weather?.main)} ${weatherData.temp}°C in ${weatherData.city} — ${advice.summary}`;

  try {
    const raw = createRawEmail({
      from: `"Weather Assistant 🌤" <${from}>`,
      to,
      subject,
      html,
    });

    const response = await gmail.users.messages.send({
      userId: 'me',
      requestBody: { raw },
    });

    const messageId = response.data.id;
    logger.info(`Email sent to ${to} via Gmail API`, { messageId });
    return { sent: true, messageId };
  } catch (error) {
    logger.error('Failed to send email via Gmail API', { error: error.message });
    throw error;
  }
}

/**
 * Generate styled HTML email body for 5-day forecast with Google Sheet link
 */
function buildForecastEmailHTML(forecastData, sheetUrl) {
  const forecastRows = forecastData.daily
    .map(
      (day) => `
    <tr>
      <td style="padding: 10px 12px; border-bottom: 1px solid #2a2a3e; color: #e0e0ff; font-size: 14px;">${day.date}</td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #2a2a3e; color: #e0e0ff; font-size: 14px; text-align:center;">
        ${getWeatherEmoji(day.weather?.main)} ${day.weather?.description || ''}
      </td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #2a2a3e; color: #80b0ff; font-size: 14px; text-align:center;">${day.tempMin}°</td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #2a2a3e; color: #ff9080; font-size: 14px; text-align:center;">${day.tempMax}°</td>
      <td style="padding: 10px 12px; border-bottom: 1px solid #2a2a3e; color: #a0a0c0; font-size: 14px; text-align:center;">${day.humidity}%</td>
    </tr>
  `
    )
    .join('');

  const sheetButton = sheetUrl
    ? `
    <div style="text-align:center; margin: 24px 0;">
      <a href="${sheetUrl}" target="_blank"
         style="display:inline-block; background: linear-gradient(135deg, #34a853, #0f9d58); color:#fff; padding: 14px 28px; border-radius: 8px; text-decoration:none; font-weight:bold; font-size:15px; letter-spacing:0.5px;">
        📊 Open Google Sheet
      </a>
      <p style="margin:8px 0 0; color:#6060a0; font-size:12px;">
        Full forecast data has been saved to your Google Sheet
      </p>
    </div>`
    : '';

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin:0; padding:0; background-color:#0f0f1a; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
  <div style="max-width:600px; margin:0 auto; background: linear-gradient(135deg, #1a1a2e, #16213e); border-radius:12px; overflow:hidden; border:1px solid #2a2a3e;">
    
    <!-- Header -->
    <div style="background: linear-gradient(135deg, #34a853, #0f9d58); padding: 32px 24px; text-align:center;">
      <h1 style="margin:0; font-size:26px; color:#fff;">📅 5-Day Weather Forecast</h1>
      <p style="margin:8px 0 0; color:rgba(255,255,255,0.85); font-size:14px;">
        ${forecastData.city}${forecastData.country ? ', ' + forecastData.country : ''} — Generated ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
      </p>
    </div>

    <!-- Forecast Table -->
    <div style="padding: 24px;">
      <table style="width:100%; border-collapse:collapse; background:rgba(255,255,255,0.03); border-radius:8px; overflow:hidden;">
        <thead>
          <tr style="background:rgba(52,168,83,0.15);">
            <th style="padding:10px 12px; text-align:left; color:#34a853; font-size:12px; text-transform:uppercase; letter-spacing:1px;">Date</th>
            <th style="padding:10px 12px; text-align:center; color:#34a853; font-size:12px; text-transform:uppercase; letter-spacing:1px;">Condition</th>
            <th style="padding:10px 12px; text-align:center; color:#34a853; font-size:12px; text-transform:uppercase; letter-spacing:1px;">Min</th>
            <th style="padding:10px 12px; text-align:center; color:#34a853; font-size:12px; text-transform:uppercase; letter-spacing:1px;">Max</th>
            <th style="padding:10px 12px; text-align:center; color:#34a853; font-size:12px; text-transform:uppercase; letter-spacing:1px;">Humidity</th>
          </tr>
        </thead>
        <tbody>
          ${forecastRows}
        </tbody>
      </table>
    </div>

    <!-- Google Sheet Button -->
    ${sheetButton}

    <!-- Footer -->
    <div style="padding:16px 24px; text-align:center; border-top:1px solid #2a2a3e;">
      <p style="margin:0; color:#6060a0; font-size:12px;">
        Powered by OpenWeather • Weather Assistant v1.0
      </p>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Send forecast email with Google Sheet link via Gmail API
 * @param {Object} forecastData - Forecast data from getDailyForecast
 * @param {string|null} sheetUrl - URL to the Google Sheet (can be null)
 * @param {string} [recipientOverride] - Optional recipient email
 */
async function sendForecastEmailWithSheet(forecastData, sheetUrl, recipientOverride) {
  const gmail = getGmailClient();
  if (!gmail) {
    logger.warn('Skipping forecast email — Gmail OAuth2 not configured');
    return { sent: false, reason: 'Gmail OAuth2 not configured' };
  }

  const to = recipientOverride || config.gmail.recipient;
  if (!to) {
    logger.warn('Skipping forecast email — no recipient configured');
    return { sent: false, reason: 'No recipient configured' };
  }

  const from = config.gmail.user;
  if (!from) {
    logger.warn('Skipping forecast email — GMAIL_USER not configured');
    return { sent: false, reason: 'GMAIL_USER not configured' };
  }

  const html = buildForecastEmailHTML(forecastData, sheetUrl);
  const subject = `📅 5-Day Forecast for ${forecastData.city} — ${forecastData.daily.length} days`;

  try {
    const raw = createRawEmail({
      from: `"Weather Assistant 🌤" <${from}>`,
      to,
      subject,
      html,
    });

    const response = await gmail.users.messages.send({
      userId: 'me',
      requestBody: { raw },
    });

    const messageId = response.data.id;
    logger.info(`Forecast email sent to ${to} via Gmail API`, { messageId });
    return { sent: true, messageId };
  } catch (error) {
    logger.error('Failed to send forecast email via Gmail API', { error: error.message });
    throw error;
  }
}

module.exports = {
  sendDailyEmail,
  sendForecastEmailWithSheet,
  buildEmailHTML,
  buildForecastEmailHTML,
  getWeatherEmoji,
  getOAuth2Client,
};
