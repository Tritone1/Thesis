-- Migration: Add coupon tracking columns to orders table
-- Purpose: Enable proper audit trail and reporting for applied coupons on orders
-- Created: 2026-04-07

ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(50);

ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS coupon_id UUID REFERENCES coupons(id) ON DELETE SET NULL;

-- Create index for faster coupon lookups in order history
CREATE INDEX IF NOT EXISTS idx_orders_coupon_id ON orders(coupon_id);
CREATE INDEX IF NOT EXISTS idx_orders_coupon_code ON orders(coupon_code);

-- Log the migration
INSERT INTO migrations (name, status, executed_at) VALUES 
('001_add_coupon_columns_to_orders', 'success', NOW())
ON CONFLICT (name) DO NOTHING;

COMMIT;
