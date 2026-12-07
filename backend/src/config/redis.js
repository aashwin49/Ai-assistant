const Redis = require('ioredis');

let redisClient = null;
let isRedisAvailable = false;
let hasConnectedOnce = false;

/**
 * Initializes the Redis client once. Safe to call multiple times — subsequent
 * calls return the existing client instead of creating new connections.
 */
function initRedis() {
  if (redisClient) return redisClient;

  const rawUrl = process.env.REDIS_URL?.trim();
  if (!rawUrl) {
    console.warn('[Redis] REDIS_URL not set — caching disabled, app will call Gemini directly.');
    return null;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch (err) {
    console.error('[Redis] Invalid REDIS_URL — caching disabled:', err.message);
    return null;
  }

  const requiresTls =
    parsedUrl.protocol === 'rediss:' || parsedUrl.hostname.endsWith('.upstash.io');

  if (requiresTls && parsedUrl.protocol === 'redis:') {
    parsedUrl.protocol = 'rediss:';
  }

  redisClient = new Redis(parsedUrl.toString(), {
    tls: requiresTls ? { servername: parsedUrl.hostname } : undefined,
    family: 0,
    keepAlive: 30000,
    connectTimeout: 10000,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    retryStrategy(times) {
      if (!hasConnectedOnce && times > 5) {
        console.error('[Redis] Giving up after 5 initial retries — running without cache.');
        return null;
      }
      return Math.min(times * 1000, 30000);
    },
    lazyConnect: true,
  });

  redisClient.on('ready', () => {
    hasConnectedOnce = true;
    isRedisAvailable = true;
    console.log('[Redis] Connected and ready.');
  });

  redisClient.on('error', (err) => {
    isRedisAvailable = false;
    console.error('[Redis] Connection error:', err.message);
  });

  redisClient.on('close', () => {
    isRedisAvailable = false;
  });

  redisClient.on('end', () => {
    isRedisAvailable = false;
  });

  redisClient.connect().catch((err) => {
    isRedisAvailable = false;
    console.error('[Redis] Initial connect failed:', err.message);
  });

  return redisClient;
}

function getRedisClient() {
  return redisClient;
}

function isReady() {
  return isRedisAvailable && redisClient?.status === 'ready';
}

module.exports = { initRedis, getRedisClient, isReady };
