-- Migration: add image_url to products
-- Run this against your PostgreSQL database to fix seller product creation 500 error.

ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url VARCHAR(255);
