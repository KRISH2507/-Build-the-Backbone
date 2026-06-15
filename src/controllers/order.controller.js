const db = require('../db');
const emailService = require('../lib/emailService');

/**
 * Get Order History for the authenticated user.
 * 
 * [OPTIMIZED - FIXED N+1]
 * Single query using JOINs and json_agg for nested data.
 * Reduced from ~150 queries to 1 query.
 */
const getOrderHistory = async (req, res) => {
    const userId = req.user.id;

    console.log(`[Order Controller] Fetching history for User #${userId}`);

    // Single query with JOINs and json aggregation
    const result = await db.query(`
        SELECT 
            o.id, o.user_id, o.restaurant_id, o.total, o.status, o.created_at,
            COALESCE(
                json_agg(
                    json_build_object(
                        'id', oi.id,
                        'order_id', oi.order_id,
                        'menu_item_id', oi.menu_item_id,
                        'quantity', oi.quantity,
                        'unit_price', oi.unit_price,
                        'menu_item', json_build_object(
                            'id', m.id,
                            'restaurant_id', m.restaurant_id,
                            'category_id', m.category_id,
                            'name', m.name,
                            'description', m.description,
                            'price', m.price,
                            'available', m.available
                        )
                    ) ORDER BY oi.id
                ) FILTER (WHERE oi.id IS NOT NULL),
                '[]'
            ) AS items
        FROM orders o
        LEFT JOIN order_items oi ON o.id = oi.order_id
        LEFT JOIN menu_items m ON oi.menu_item_id = m.id
        WHERE o.user_id = $1
        GROUP BY o.id
        ORDER BY o.created_at DESC
    `, [userId]);

    const orders = result.rows.map(row => ({
        id: row.id,
        user_id: row.user_id,
        restaurant_id: row.restaurant_id,
        total: row.total,
        status: row.status,
        created_at: row.created_at,
        items: row.items
    }));

    res.json({
        user_id: userId,
        total_orders: orders.length,
        orders
    });
};

/**
 * Create a new order.
 * 
 * [PLANTED PERFORMANCE PROBLEM 2]
 * Synchronous Email sending. The response is blocked by a simulated 
 * SMTP delay in every order creation.
 */
const createOrder = async (req, res) => {
    const { restaurant_id, items, delivery_fee } = req.body;
    const userId = req.user.id;

    if (!items || items.length === 0) {
        return res.status(400).json({ error: 'No items in order' });
    }

    // Wrap in a simple transaction behavior (manual in pg-pool is a bit different, but using individual queries for now)
    try {
        // 1. Calculate total
        let total = 0;
        for (const item of items) {
            total += item.price * item.quantity;
        }
        total += delivery_fee;

        // 2. Create the order
        const orderResult = await db.query(
            'INSERT INTO orders (user_id, restaurant_id, total_amount, delivery_fee) VALUES ($1, $2, $3, $4) RETURNING *',
            [userId, restaurant_id, total, delivery_fee]
        );
        const orderId = orderResult.rows[0].id;

        // 3. Add order items
        for (const item of items) {
            await db.query(
                'INSERT INTO order_items (order_id, menu_item_id, quantity, unit_price, subtotal) VALUES ($1, $2, $3, $4, $5)',
                [orderId, item.menu_item_id, item.quantity, item.price, item.price * item.quantity]
            );
        }

        // Send confirmation email asynchronously (non-blocking)
        // [OPTIMIZED - ASYNC EMAIL]
        emailService.sendConfirmation(orderId, req.user.email).catch(err => {
            console.error('[Email Error]', err);
        });

        res.status(201).json({
            message: 'Order created successfully!',
            order_id: orderId
        });

    } catch (err) {
        console.error('Error creating order:', err);
        res.status(500).json({ error: 'Failed to create order' });
    }
};

const getOrderById = async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;

    const result = await db.query(
        'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
        [id, userId]
    );

    if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Order not found' });
    }

    res.json(result.rows[0]);
};

module.exports = {
    getOrderHistory,
    createOrder,
    getOrderById
};
