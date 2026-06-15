const redis = require('./redis');

/**
 * Invalidate restaurant caches when data changes
 */
const invalidateRestaurantCache = async (city = null) => {
  try {
    if (city) {
      // Invalidate specific city cache
      const pattern = `restaurants:city=${city}:*`;
      const keys = await redis.keys(pattern);
      if (keys.length > 0) {
        await redis.del(...keys);
        console.log(`[Cache] Invalidated ${keys.length} keys for city: ${city}`);
      }
    } else {
      // Invalidate all restaurant caches
      const pattern = `restaurants:*`;
      const keys = await redis.keys(pattern);
      if (keys.length > 0) {
        await redis.del(...keys);
        console.log(`[Cache] Invalidated ${keys.length} restaurant keys`);
      }
    }
  } catch (err) {
    console.error('[Cache] Invalidation error:', err.message);
  }
};

module.exports = {
  invalidateRestaurantCache
};
