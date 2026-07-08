-- Phase 5: Wishlist Feature Schema
-- Manages user wishlists with product tracking

-- Wishlist table - One wishlist per user
CREATE TABLE IF NOT EXISTS wishlists (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Wishlist Items table - Products in each wishlist
CREATE TABLE IF NOT EXISTS wishlist_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wishlist_id UUID NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    added_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    UNIQUE(wishlist_id, product_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_wishlists_user_id ON wishlists(user_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_items_wishlist_id ON wishlist_items(wishlist_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_items_product_id ON wishlist_items(product_id);

-- Views for easy data retrieval
CREATE OR REPLACE VIEW wishlist_with_items AS
SELECT 
    w.id as wishlist_id,
    w.user_id,
    COUNT(wi.id) as item_count,
    w.created_at,
    w.updated_at
FROM wishlists w
LEFT JOIN wishlist_items wi ON w.id = wi.wishlist_id
GROUP BY w.id, w.user_id, w.created_at, w.updated_at;

-- Wishlist items with product details
CREATE OR REPLACE VIEW wishlist_items_with_products AS
SELECT 
    wi.id as wishlist_item_id,
    wi.wishlist_id,
    wi.product_id,
    p.name as product_name,
    p.price,
    p.sale_price,
    p.description,
    p.short_description,
    p.sku,
    p.in_stock,
    wi.added_at,
    wi.notes
FROM wishlist_items wi
JOIN products p ON wi.product_id = p.id;
