const db = require('../db');
const redis = require('../lib/redis');

/**
 * Get List of Restaurants with Redis caching
 * Cache TTL: 300 seconds
 */
const getRestaurants = async (req, res) => {
    const { city, limit = 20, offset = 0 } = req.query;
    
    // Generate cache key
    const cacheKey = city 
        ? `restaurants:city=${city}:limit=${limit}:offset=${offset}`
        : `restaurants:all:limit=${limit}:offset=${offset}`;

    try {
        // Try cache first
        const cached = await redis.get(cacheKey);
        if (cached) {
            console.log(`[Cache] HIT: ${cacheKey}`);
            res.setHeader('X-Cache', 'HIT');
            return res.json(JSON.parse(cached));
        }
    } catch (err) {
        console.error('[Cache] Redis error:', err.message);
    }

    // Cache MISS - query database
    console.log(`[Cache] MISS: ${cacheKey}`);
    let queryStr = 'SELECT * FROM restaurants';
    const params = [];

    if (city) {
        queryStr += ' WHERE city = $1';
        params.push(city);
        queryStr += ` LIMIT $2 OFFSET $3`;
        params.push(limit, offset);
    } else {
        queryStr += ` LIMIT $1 OFFSET $2`;
        params.push(limit, offset);
    }

    const result = await db.query(queryStr, params);

    const response = {
        total: result.rowCount,
        restaurants: result.rows
    };

    // Store in cache (TTL: 300s)
    try {
        await redis.setex(cacheKey, 300, JSON.stringify(response));
    } catch (err) {
        console.error('[Cache] Failed to set:', err.message);
    }

    res.setHeader('X-Cache', 'MISS');
    res.json(response);
};

/**
 * Get Restaurant Menu items with category details.
 * 
 * [PLANTED PERFORMANCE PROBLEM 4]
 * N+1 for category details inside a loop.
 */
const getMenu = async (req, res) => {
    const { id } = req.params;

    console.log(`[Restaurant Controller] Fetching menu for Restaurant #${id}`);

    // Query 1: Get menu items
    const menuItemsResult = await db.query(
        'SELECT * FROM menu_items WHERE restaurant_id = $1 AND is_available = TRUE',
        [id]
    );
    const menuItems = menuItemsResult.rows;

    const populatedMenu = [];

    // // Attach category details to each item (N+1 query pattern)
    // For each menu item, perform a separate query to fetch its category name.
    for (const item of menuItems) {
        const categoryResult = await db.query(
            'SELECT * FROM categories WHERE id = $1',
            [item.category_id]
        );
        
        populatedMenu.push({
            ...item,
            category: categoryResult.rows[0] ? categoryResult.rows[0].name : 'Uncategorized'
        });
    }

    res.json({
        restaurant_id: id,
        menu: populatedMenu
    });
};

const getHealth = async (req, res) => {
    try {
        await db.query('SELECT 1');
        res.json({ status: 'UP', database: 'connected' });
    } catch (err) {
        res.status(503).json({ status: 'DOWN', database: 'disconnected' });
    }
};

module.exports = {
    getRestaurants,
    getMenu,
    getHealth
};
