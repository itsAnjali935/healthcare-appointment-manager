/**
 * Background job worker for:
 * - Expired hold cleanup (every 1 min)
 * - Appointment reminders (every 15 min)
 * - Medication reminders (every 5 min)
 * - Failed email retries (every 10 min)
 */
const env = require('../config/env');
const logger = require('../config/logger');
const prisma = require('../config/database');
const tasks = require('./tasks');

let useRedis = false;
let Queue, Worker;

try {
  const bullmq = require('bullmq');
  Queue = bullmq.Queue;
  Worker = bullmq.Worker;
  const { getRedisConnection } = require('../config/redis');
  const conn = getRedisConnection();
  if (conn) useRedis = true;
} catch {
  logger.info('BullMQ/Redis not available. Using in-process scheduling.');
}

// ─── Start workers ───

function startInProcessWorkers() {
  logger.info('🔧 Starting in-process background workers...');

  // Cleanup expired holds every 60 seconds
  setInterval(tasks.cleanupExpiredHolds, 60 * 1000);

  // Appointment reminders every 15 minutes
  setInterval(tasks.processAppointmentReminders, 15 * 60 * 1000);

  // Medication reminders every 5 minutes
  setInterval(tasks.processMedicationReminders, 5 * 60 * 1000);

  // Failed email retries every 10 minutes
  setInterval(tasks.retryFailedEmails, 10 * 60 * 1000);

  // Run immediately on startup
  tasks.cleanupExpiredHolds();
  tasks.processAppointmentReminders();

  logger.info('✅ Background workers started (in-process mode)');
}

// ─── Main ───
startInProcessWorkers();
logger.info('🎯 Worker process running. Press Ctrl+C to stop.');

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('Shutting down workers...');
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('Shutting down workers...');
  await prisma.$disconnect();
  process.exit(0);
});
