const express = require('express');
const cors = require('cors');
const config = require('./config');
const logger = require('./utils/logger');
const weatherRoutes = require('./routes/weather');
const chatRoutes = require('./routes/chat');
const gmailAuthRoutes = require('./routes/gmailAuth');
const schedulerRoutes = require('./routes/scheduler');
const { initScheduler, runDailyJob } = require('./jobs/daily');
const { initTelegramBot } = require('./services/telegram');

const app = express();

// ── Middleware ──
app.use(cors({
    origin: process.env.NODE_ENV === 'production'
        ? process.env.ALLOWED_ORIGINS?.split(',')
        : ['http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
}));
app.use(express.json({ limit: '1mb' }));

// ── Request logging ──
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        logger.debug(`${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
    });
    next();
});

// ── Routes ──
app.use('/api/weather', weatherRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/auth/gmail', gmailAuthRoutes);
app.use('/api/schedules', schedulerRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        version: '1.0.0',
    });
});

// Trigger daily job manually (useful for testing)
app.post('/api/trigger-daily', async (req, res) => {
    try {
        const result = await runDailyJob();
        res.json({ success: true, data: result });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// ── 404 handler ──
app.use((req, res) => {
    res.status(404).json({ success: false, error: 'Endpoint not found' });
});

// ── Error handler ──
app.use((err, req, res, _next) => {
    logger.error('Unhandled error', { error: err.message, stack: err.stack });
    res.status(500).json({ success: false, error: 'Internal server error' });
});

// ── Start server ──
const PORT = config.port;

if (process.env.NODE_ENV !== 'test') {
    app.listen(PORT, () => {
        logger.info(`🚀 Weather Assistant API running on port ${PORT}`);
        logger.info(`📍 Health check: http://localhost:${PORT}/api/health`);

        // Initialize the cron scheduler
        initScheduler();

        // Initialize Telegram bot
        initTelegramBot();
    });
}

module.exports = app;
