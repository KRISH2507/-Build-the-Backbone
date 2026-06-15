-- QuickBite Performance Optimization: Index Creation
-- Created to resolve N+1 queries and full table scans
-- Run after 001_create_tables.sql and 002_seed_data.sql

BEGIN;

-- Index 1: orders.user_id
-- Justification: WHERE clause in getOrderHistory filters by user_id
-- Query improved: SELECT * FROM orders WHERE user_id = $1
-- Expected benefit: Eliminates full table scan on 5000+ orders
CREATE INDEX idx_orders_user_id ON orders(user_id);

-- Index 2: order_items.order_id
-- Justification: JOIN condition in getOrderHistory joins on order_id
-- Query improved: LEFT JOIN order_items ON o.id = oi.order_id
-- Expected benefit: Speeds up nested loop join from sequential scan to index scan
CREATE INDEX idx_order_items_order_id ON order_items(order_id);

-- Index 3: menu_items.id (already has primary key, but ensure it's used)
-- Justification: JOIN condition in getOrderHistory joins on menu_item_id
-- Query improved: LEFT JOIN menu_items ON oi.menu_item_id = m.id
-- Expected benefit: Fast lookup for menu item details (already optimized via PK)

-- Index 4: menu_items.restaurant_id
-- Justification: WHERE clause in getMenu filters by restaurant_id
-- Query improved: WHERE m.restaurant_id = $1
-- Expected benefit: Reduces full table scan on 3000+ menu items
CREATE INDEX idx_menu_items_restaurant_id ON menu_items(restaurant_id);

-- Index 5: menu_items.category_id
-- Justification: JOIN condition in getMenu joins on category_id
-- Query improved: LEFT JOIN categories ON m.category_id = c.id
-- Expected benefit: Speeds up category lookup for menu items
CREATE INDEX idx_menu_items_category_id ON menu_items(category_id);

-- Index 6: categories.restaurant_id
-- Justification: Foreign key for future queries filtering categories by restaurant
-- Query improved: WHERE restaurant_id = $1 (future proofing)
-- Expected benefit: Supports restaurant-specific category queries
CREATE INDEX idx_categories_restaurant_id ON categories(restaurant_id);

-- Index 7: restaurants.city
-- Justification: WHERE clause in getRestaurants filters by city
-- Query improved: WHERE city = $1
-- Expected benefit: Eliminates full table scan when filtering by city
CREATE INDEX idx_restaurants_city ON restaurants(city);

-- Index 8: orders.restaurant_id
-- Justification: Foreign key for restaurant order queries
-- Query improved: WHERE restaurant_id = $1 (for restaurant dashboard)
-- Expected benefit: Fast restaurant order lookups
CREATE INDEX idx_orders_restaurant_id ON orders(restaurant_id);

-- Index 9: reviews.restaurant_id
-- Justification: Foreign key for restaurant review queries
-- Query improved: WHERE restaurant_id = $1 (for future review endpoints)
-- Expected benefit: Fast restaurant review aggregation
CREATE INDEX idx_reviews_restaurant_id ON reviews(restaurant_id);

-- Index 10: users.email
-- Justification: Already has UNIQUE constraint which creates index
-- Query improved: WHERE email = $1 (login and register)
-- Expected benefit: Already optimized via UNIQUE constraint

-- Composite Index 11: menu_items(restaurant_id, is_available)
-- Justification: WHERE clause combines restaurant_id and is_available check
-- Query improved: WHERE restaurant_id = $1 AND is_available = TRUE
-- Expected benefit: Optimal index for getMenu query, avoids index scan + filter
CREATE INDEX idx_menu_items_restaurant_available ON menu_items(restaurant_id, is_available);

COMMIT;
