const Redis = require('ioredis');
const env = require('./env');
const logger = require('./logger');

let connection = null;

function getRedisConnection() {
  if (connection) return connection;

  try {
    connection = new Redis({
      host: env.REDIS_HOST,
      port: env.REDIS_PORT,
      password: env.REDIS_PASSWORD || undefined,
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      retryStrategy(times) {
        if (times > 3) {
          logger.warn('Redis connection failed after 3 retries. Background jobs will be unavailable.');
          return null;
        }
        return Math.min(times * 200, 2000);
      },
    });

    connection.on('connect', () => logger.info('✅ Redis connected'));
    connection.on('error', (err) => logger.error('Redis error:', err.message));

    return connection;
  } catch (err) {
    logger.warn('Redis not available. Background jobs disabled.', err.message);
    return null;
  }
}

module.exports = { getRedisConnection };
