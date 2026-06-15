const redis = require('../lib/redis');

/**
 * Redis-backed rate limiter for POST /orders
 * Limit: 10 requests per user per minute
 */
const orderRateLimiter = async (req, res, next) => {
  const userId = req.user.id;
  const key = `ratelimit:user:${userId}:orders`;
  const limit = 10;
  const windowSeconds = 60;

  try {
    const current = await redis.incr(key);
    
    if (current === 1) {
      await redis.expire(key, windowSeconds);
    }

    const ttl = await redis.ttl(key);
    const resetTime = Math.floor(Date.now() / 1000) + ttl;

    res.setHeader('X-RateLimit-Limit', limit);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, limit - current));
    res.setHeader('X-RateLimit-Reset', resetTime);

    if (current > limit) {
      res.setHeader('Retry-After', ttl);
      return res.status(429).json({
        error: 'Too many orders. Please try again later.',
        limit,
        remaining: 0,
        resetAt: resetTime
      });
    }

    next();
  } catch (err) {
    console.error('[RateLimit] Redis error, failing open:', err.message);
    next(); // Fail-open strategy
  }
};

module.exports = {
  orderRateLimiter
};
