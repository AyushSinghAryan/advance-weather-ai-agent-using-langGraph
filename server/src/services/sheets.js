const { google } = require('googleapis');
const config = require('../config');
const logger = require('../utils/logger');

let sheetsClient = null;

/**
 * Initialize Google Sheets API client (lazy)
 */
async function getSheetsClient() {
    if (sheetsClient) return sheetsClient;

    const { serviceAccountEmail, privateKey, sheetId } = config.googleSheets;

    if (!serviceAccountEmail || !privateKey || !sheetId) {
        logger.warn('Google Sheets credentials not configured. Sheet logging disabled.');
        return null;
    }

    try {
        const auth = new google.auth.JWT(
            serviceAccountEmail,
            null,
            privateKey,
            ['https://www.googleapis.com/auth/spreadsheets']
        );

        await auth.authorize();
        sheetsClient = google.sheets({ version: 'v4', auth });
        logger.info('Google Sheets client initialized');
        return sheetsClient;
    } catch (error) {
        logger.error('Failed to initialize Google Sheets client', { error: error.message });
        return null;
    }
}

/**
 * Ensure header row exists
 */
async function ensureHeaders(sheets) {
    try {
        const response = await sheets.spreadsheets.values.get({
            spreadsheetId: config.googleSheets.sheetId,
            range: 'Sheet1!A1:H1',
        });

        if (!response.data.values || response.data.values.length === 0) {
            await sheets.spreadsheets.values.update({
                spreadsheetId: config.googleSheets.sheetId,
                range: 'Sheet1!A1:H1',
                valueInputOption: 'RAW',
                requestBody: {
                    values: [['Date', 'Time', 'City', 'Temperature (°C)', 'Humidity (%)', 'Weather', 'Wind (m/s)', 'Advice']],
                },
            });
            logger.info('Sheet headers created');
        }
    } catch (error) {
        logger.warn('Could not verify/create headers', { error: error.message });
    }
}

/**
 * Append a weather + advice row to the Google Sheet
 */
async function appendRow(weatherData, advice) {
    const sheets = await getSheetsClient();
    if (!sheets) {
        logger.warn('Skipping sheet append — Google Sheets not configured');
        return { appended: false, reason: 'Google Sheets not configured' };
    }

    await ensureHeaders(sheets);

    const now = new Date();
    const row = [
        now.toISOString().split('T')[0],
        now.toTimeString().split(' ')[0],
        weatherData.city || 'Unknown',
        weatherData.temp,
        weatherData.humidity,
        weatherData.weather?.description || '',
        weatherData.wind?.speed || 0,
        advice.tips.map((t) => `${t.icon} ${t.title}`).join(', ') || 'No special advice',
    ];

    try {
        const response = await sheets.spreadsheets.values.append({
            spreadsheetId: config.googleSheets.sheetId,
            range: 'Sheet1!A:H',
            valueInputOption: 'RAW',
            insertDataOption: 'INSERT_ROWS',
            requestBody: {
                values: [row],
            },
        });

        logger.info('Row appended to Google Sheet', {
            updatedRange: response.data.updates?.updatedRange,
        });

        return { appended: true, range: response.data.updates?.updatedRange };
    } catch (error) {
        logger.error('Failed to append row to Google Sheet', { error: error.message });
        throw error;
    }
}

module.exports = {
    appendRow,
    getSheetsClient,
};
