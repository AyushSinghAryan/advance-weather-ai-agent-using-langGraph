const express = require('express');
const { google } = require('googleapis');
const config = require('../config');
const logger = require('../utils/logger');

const router = express.Router();

const SCOPES = ['https://www.googleapis.com/auth/gmail.send'];

/**
 * GET /api/auth/gmail
 * Redirects to Google's OAuth2 consent screen
 */
router.get('/', (req, res) => {
    const { clientId, clientSecret } = config.gmail;

    if (!clientId || !clientSecret) {
        return res.status(400).json({
            error: 'GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET must be set in .env',
        });
    }

    const oauth2Client = new google.auth.OAuth2(
        clientId,
        clientSecret,
        `http://localhost:${config.port}/api/auth/gmail/callback`
    );

    const authUrl = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent',
        scope: SCOPES,
    });

    logger.info('Redirecting to Google OAuth2 consent screen');
    res.redirect(authUrl);
});

/**
 * GET /api/auth/gmail/callback
 * Handles the OAuth2 redirect, exchanges code for tokens
 */
router.get('/callback', async (req, res) => {
    const { code } = req.query;

    if (!code) {
        return res.status(400).json({ error: 'Authorization code missing' });
    }

    const { clientId, clientSecret } = config.gmail;
    const oauth2Client = new google.auth.OAuth2(
        clientId,
        clientSecret,
        `http://localhost:${config.port}/api/auth/gmail/callback`
    );

    try {
        const { tokens } = await oauth2Client.getToken(code);
        logger.info('Gmail OAuth2 tokens received successfully');

        // Display the refresh token for the user to copy into .env
        res.send(`
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Gmail OAuth2 Setup Complete</title>
  <style>
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      background: #0f0f1a;
      color: #e0e0ff;
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      margin: 0;
      padding: 20px;
    }
    .card {
      background: linear-gradient(135deg, #1a1a2e, #16213e);
      border: 1px solid #2a2a3e;
      border-radius: 12px;
      padding: 32px;
      max-width: 600px;
      width: 100%;
    }
    h1 { color: #667eea; margin-top: 0; }
    .token-box {
      background: #0a0a15;
      border: 1px solid #333;
      border-radius: 8px;
      padding: 16px;
      word-break: break-all;
      font-family: monospace;
      font-size: 13px;
      margin: 16px 0;
      color: #a0ffa0;
      cursor: pointer;
    }
    .step { margin: 12px 0; color: #a0a0c0; }
    .step strong { color: #e0e0ff; }
    .warning { color: #ffcc00; margin-top: 16px; font-size: 14px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>✅ Gmail OAuth2 Setup Complete!</h1>
    <p>Your refresh token has been generated. Copy it into your <code>.env</code> file:</p>
    
    <div class="step">
      <strong>1.</strong> Copy the refresh token below:
    </div>
    <div class="token-box" onclick="navigator.clipboard.writeText(this.innerText).then(() => alert('Copied!'))" title="Click to copy">
${tokens.refresh_token || 'No refresh token received — try revoking access at https://myaccount.google.com/permissions and re-running this flow'}
    </div>
    
    <div class="step">
      <strong>2.</strong> Paste it in your <code>.env</code> file:
    </div>
    <div class="token-box" style="color: #80c0ff;">
GMAIL_REFRESH_TOKEN=${tokens.refresh_token || 'YOUR_REFRESH_TOKEN_HERE'}
    </div>
    
    <div class="step">
      <strong>3.</strong> Restart your server (<code>npm start</code>)
    </div>
    
    <p class="warning">⚠️ Keep this token secret! Do not share or commit it to version control.</p>
  </div>
</body>
</html>
        `);
    } catch (error) {
        logger.error('Failed to exchange OAuth2 code for tokens', { error: error.message });
        res.status(500).json({
            error: 'Failed to get tokens',
            details: error.message,
        });
    }
});

module.exports = router;
