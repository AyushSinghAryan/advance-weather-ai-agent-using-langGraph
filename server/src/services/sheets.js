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

/**
 * Write 5-day forecast data to a dedicated "Forecast" tab in the Google Sheet.
 * Creates the tab if it doesn't exist, clears it if it does, then writes fresh data.
 * @param {Object} forecastData - { city, country, daily: [{ date, tempMin, tempMax, humidity, weather, windAvg }] }
 * @returns {{ written: boolean, sheetUrl: string|null, reason?: string }}
 */
async function writeForecastToSheet(forecastData) {
    const sheets = await getSheetsClient();
    if (!sheets) {
        logger.warn('Skipping forecast sheet write — Google Sheets not configured');
        return { written: false, sheetUrl: null, reason: 'Google Sheets not configured' };
    }

    const spreadsheetId = config.googleSheets.sheetId;
    const tabName = 'Forecast';

    try {
        // Check if the Forecast tab exists
        const spreadsheet = await sheets.spreadsheets.get({ spreadsheetId });
        const existingTab = spreadsheet.data.sheets.find(
            (s) => s.properties.title === tabName
        );

        if (existingTab) {
            // Clear the existing tab
            await sheets.spreadsheets.values.clear({
                spreadsheetId,
                range: `${tabName}!A:F`,
            });
            logger.info('Cleared existing Forecast tab');
        } else {
            // Create the tab
            await sheets.spreadsheets.batchUpdate({
                spreadsheetId,
                requestBody: {
                    requests: [
                        {
                            addSheet: {
                                properties: { title: tabName },
                            },
                        },
                    ],
                },
            });
            logger.info('Created new Forecast tab');
        }

        // Prepare header + data rows
        const headers = ['Date', 'Temp Min (°C)', 'Temp Max (°C)', 'Humidity (%)', 'Weather', 'Wind (m/s)'];
        const rows = forecastData.daily.map((day) => [
            day.date,
            day.tempMin,
            day.tempMax,
            day.humidity,
            day.weather?.description || '',
            day.windAvg,
        ]);

        // Add a title row with city info
        const titleRow = [`5-Day Forecast for ${forecastData.city}, ${forecastData.country}`, '', '', '', '', `Generated: ${new Date().toLocaleString()}`];

        await sheets.spreadsheets.values.update({
            spreadsheetId,
            range: `${tabName}!A1:F${rows.length + 2}`,
            valueInputOption: 'RAW',
            requestBody: {
                values: [titleRow, headers, ...rows],
            },
        });

        const sheetUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit#gid=${
            existingTab ? existingTab.properties.sheetId : (await sheets.spreadsheets.get({ spreadsheetId })).data.sheets.find((s) => s.properties.title === tabName).properties.sheetId
        }`;

        logger.info('Forecast data written to Google Sheet', { sheetUrl });
        return { written: true, sheetUrl };
    } catch (error) {
        logger.error('Failed to write forecast to Google Sheet', { error: error.message });
        throw error;
    }
}

module.exports = {
    appendRow,
    writeForecastToSheet,
    getSheetsClient,
};
