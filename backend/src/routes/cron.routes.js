const express = require('express');
const router = express.Router();
const logger = require('../config/logger');
const tasks = require('../jobs/tasks');

// Middleware to verify Vercel Cron Secret
const verifyCron = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const cronSecret = process.env.CRON_SECRET;

  // In local dev, we might not have a CRON_SECRET, but we shouldn't block testing if it's missing entirely.
  // However, for safety in production, we mandate it.
  if (process.env.NODE_ENV === 'production') {
    if (!cronSecret) {
      logger.error('CRON_SECRET is not configured');
      return res.status(500).json({ error: 'Server misconfiguration' });
    }
    
    if (authHeader !== `Bearer ${cronSecret}`) {
      logger.warn('Unauthorized cron invocation attempt');
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }

  next();
};

router.post('/run', verifyCron, async (req, res) => {
  logger.info('🤖 Vercel Cron Job Triggered');
  
  try {
    // Run all background tasks
    // Note: We don't await them all in sequence to avoid timeouts, 
    // but Vercel limits execution to 10s-60s depending on the plan.
    // We will await them to ensure they finish before Vercel kills the container.
    
    await tasks.cleanupExpiredHolds();
    await tasks.processAppointmentReminders();
    await tasks.processMedicationReminders();
    await tasks.retryFailedEmails();

    logger.info('✅ Vercel Cron Job completed successfully');
    res.status(200).json({ success: true, message: 'Cron jobs executed successfully' });
  } catch (error) {
    logger.error('Error executing cron jobs:', error.message);
    res.status(500).json({ error: 'Cron execution failed', details: error.message });
  }
});

// Some services ping via GET, so support that as well just in case
router.get('/run', verifyCron, async (req, res) => {
  logger.info('🤖 Vercel Cron Job Triggered via GET');
  
  try {
    await tasks.cleanupExpiredHolds();
    await tasks.processAppointmentReminders();
    await tasks.processMedicationReminders();
    await tasks.retryFailedEmails();

    logger.info('✅ Vercel Cron Job completed successfully');
    res.status(200).json({ success: true, message: 'Cron jobs executed successfully' });
  } catch (error) {
    logger.error('Error executing cron jobs:', error.message);
    res.status(500).json({ error: 'Cron execution failed', details: error.message });
  }
});

module.exports = router;
