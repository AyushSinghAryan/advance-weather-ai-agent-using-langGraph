const express = require('express');
const { scheduleEmail, getSchedules, cancelSchedule } = require('../services/scheduler');
const logger = require('../utils/logger');

const router = express.Router();

/**
 * POST /api/schedules
 * Body: { city, type, time, recipientEmail? }
 */
router.post('/', (req, res) => {
    const { city, type, time, recipientEmail } = req.body;

    if (!city || typeof city !== 'string') {
        return res.status(400).json({ success: false, error: 'city is required' });
    }
    if (!type || !['weather', 'forecast'].includes(type)) {
        return res.status(400).json({ success: false, error: 'type must be "weather" or "forecast"' });
    }
    if (!time || !/^\d{1,2}:\d{2}$/.test(time)) {
        return res.status(400).json({ success: false, error: 'time must be in HH:MM (24h) format' });
    }

    try {
        const schedule = scheduleEmail(city.trim(), type, time, recipientEmail || undefined);
        logger.info(`[Route] Schedule created: ${schedule.id}`);
        return res.status(201).json({ success: true, data: schedule });
    } catch (error) {
        logger.error('[Route] Failed to create schedule', { error: error.message });
        return res.status(400).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/schedules
 */
router.get('/', (_req, res) => {
    const scheduleList = getSchedules();
    return res.json({ success: true, data: scheduleList });
});

/**
 * DELETE /api/schedules/:id
 */
router.delete('/:id', (req, res) => {
    const { id } = req.params;
    const cancelled = cancelSchedule(id);

    if (!cancelled) {
        return res.status(404).json({ success: false, error: `Schedule ${id} not found` });
    }

    return res.json({ success: true, data: { id, cancelled: true } });
});

module.exports = router;
