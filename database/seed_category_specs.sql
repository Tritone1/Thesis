-- Seed unique product detail forms for each existing category.
-- Run this in pgAdmin against your project database.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

ALTER TABLE products ADD COLUMN IF NOT EXISTS details JSONB;

CREATE TABLE IF NOT EXISTS category_specs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_id UUID UNIQUE REFERENCES categories(id) ON DELETE CASCADE,
  schema JSONB,
  ui_schema JSONB,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

WITH specs(slug, schema) AS (
  VALUES
  (
    'auto',
    '{
      "type": "object",
      "title": "Automotive Details",
      "properties": {
        "vehicleType": { "type": "string", "title": "Vehicle Type", "enum": ["Car", "Motorcycle", "Truck", "Bicycle", "Universal"] },
        "compatibleModels": { "type": "string", "title": "Compatible Models" },
        "partNumber": { "type": "string", "title": "Part Number" },
        "material": { "type": "string", "title": "Material" },
        "installationRequired": { "type": "boolean", "title": "Installation Required" },
        "warrantyMonths": { "type": "integer", "title": "Warranty Months" }
      }
    }'::jsonb
  ),
  (
    'beauty',
    '{
      "type": "object",
      "title": "Beauty Details",
      "properties": {
        "brand": { "type": "string", "title": "Brand" },
        "skinType": { "type": "string", "title": "Skin Type", "enum": ["All", "Dry", "Oily", "Combination", "Sensitive"] },
        "volumeMl": { "type": "number", "title": "Volume (ml)" },
        "ingredients": { "type": "string", "title": "Key Ingredients" },
        "fragranceFree": { "type": "boolean", "title": "Fragrance Free" },
        "expiryMonths": { "type": "integer", "title": "Shelf Life After Opening (months)" }
      }
    }'::jsonb
  ),
  (
    'books',
    '{
      "type": "object",
      "title": "Book Details",
      "properties": {
        "author": { "type": "string", "title": "Author" },
        "publisher": { "type": "string", "title": "Publisher" },
        "isbn": { "type": "string", "title": "ISBN" },
        "language": { "type": "string", "title": "Language" },
        "pageCount": { "type": "integer", "title": "Page Count" },
        "format": { "type": "string", "title": "Format", "enum": ["Paperback", "Hardcover", "Magazine", "E-book", "Audiobook"] }
      }
    }'::jsonb
  ),
  (
    'fashion',
    '{
      "type": "object",
      "title": "Fashion Details",
      "properties": {
        "brand": { "type": "string", "title": "Brand" },
        "material": { "type": "string", "title": "Material" },
        "fit": { "type": "string", "title": "Fit", "enum": ["Slim", "Regular", "Relaxed", "Oversized"] },
        "gender": { "type": "string", "title": "Gender", "enum": ["Women", "Men", "Unisex", "Kids"] },
        "careInstructions": { "type": "string", "title": "Care Instructions" },
        "season": { "type": "string", "title": "Season", "enum": ["All Season", "Spring/Summer", "Fall/Winter"] }
      }
    }'::jsonb
  ),
  (
    'electronics',
    '{
      "type": "object",
      "title": "Electronic Device Details",
      "properties": {
        "brand": { "type": "string", "title": "Brand" },
        "model": { "type": "string", "title": "Model" },
        "warrantyMonths": { "type": "integer", "title": "Warranty Months" },
        "powerWatts": { "type": "number", "title": "Power (W)" },
        "connectivity": { "type": "string", "title": "Connectivity" },
        "batteryLifeHours": { "type": "number", "title": "Battery Life (hours)" }
      }
    }'::jsonb
  ),
  (
    'health',
    '{
      "type": "object",
      "title": "Health Product Details",
      "properties": {
        "brand": { "type": "string", "title": "Brand" },
        "productType": { "type": "string", "title": "Product Type" },
        "dosage": { "type": "string", "title": "Dosage or Usage" },
        "packageCount": { "type": "integer", "title": "Package Count" },
        "suitableFor": { "type": "string", "title": "Suitable For" },
        "medicalCertification": { "type": "string", "title": "Medical Certification" }
      }
    }'::jsonb
  ),
  (
    'home-kitchen',
    '{
      "type": "object",
      "title": "Kitchen and Home Details",
      "properties": {
        "brand": { "type": "string", "title": "Brand" },
        "material": { "type": "string", "title": "Material" },
        "capacity": { "type": "string", "title": "Capacity" },
        "dishwasherSafe": { "type": "boolean", "title": "Dishwasher Safe" },
        "powerWatts": { "type": "number", "title": "Power (W)" },
        "roomType": { "type": "string", "title": "Room Type", "enum": ["Kitchen", "Dining", "Bedroom", "Living Room", "Bathroom", "General Home"] }
      }
    }'::jsonb
  ),
  (
    'office',
    '{
      "type": "object",
      "title": "Office Product Details",
      "properties": {
        "brand": { "type": "string", "title": "Brand" },
        "officeUse": { "type": "string", "title": "Office Use", "enum": ["Writing", "Printing", "Storage", "Furniture", "Organization", "Technology"] },
        "material": { "type": "string", "title": "Material" },
        "paperSize": { "type": "string", "title": "Paper Size" },
        "packQuantity": { "type": "integer", "title": "Pack Quantity" },
        "assemblyRequired": { "type": "boolean", "title": "Assembly Required" }
      }
    }'::jsonb
  ),
  (
    'sports-outdoors',
    '{
      "type": "object",
      "title": "Sports and Outdoor Details",
      "properties": {
        "sportType": { "type": "string", "title": "Sport Type" },
        "skillLevel": { "type": "string", "title": "Skill Level", "enum": ["Beginner", "Intermediate", "Advanced", "Professional"] },
        "material": { "type": "string", "title": "Material" },
        "indoorOutdoor": { "type": "string", "title": "Indoor/Outdoor", "enum": ["Indoor", "Outdoor", "Both"] },
        "recommendedAge": { "type": "string", "title": "Recommended Age" },
        "weatherResistant": { "type": "boolean", "title": "Weather Resistant" }
      }
    }'::jsonb
  ),
  (
    'toy',
    '{
      "type": "object",
      "title": "Toy and Game Details",
      "properties": {
        "ageRange": { "type": "string", "title": "Age Range" },
        "playerCount": { "type": "string", "title": "Player Count" },
        "piecesCount": { "type": "integer", "title": "Pieces Count" },
        "batteryRequired": { "type": "boolean", "title": "Battery Required" },
        "material": { "type": "string", "title": "Material" },
        "safetyCertification": { "type": "string", "title": "Safety Certification" }
      }
    }'::jsonb
  )
)
INSERT INTO category_specs (category_id, schema, ui_schema, created_at, updated_at)
SELECT c.id, specs.schema, NULL, NOW(), NOW()
FROM specs
JOIN categories c ON c.slug = specs.slug
ON CONFLICT (category_id)
DO UPDATE SET
  schema = EXCLUDED.schema,
  ui_schema = EXCLUDED.ui_schema,
  updated_at = NOW();

SELECT c.name, cs.schema->>'title' AS detail_form
FROM categories c
JOIN category_specs cs ON cs.category_id = c.id
ORDER BY c.name;
