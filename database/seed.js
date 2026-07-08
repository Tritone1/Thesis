require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const { query } = require('../backend/config/database');

const CATEGORIES = [
  { name: 'Home & Kitchen', slug: 'home-kitchen', description: 'Kitchen appliances and home essentials' },
  { name: 'Fashion', slug: 'fashion', description: 'Clothing and fashion accessories' },
  { name: 'Electronics', slug: 'electronics', description: 'Electronic devices and gadgets' },
  { name: 'Sports & Outdoors', slug: 'sports-outdoors', description: 'Sports equipment and outdoor gear' }
];

const PRODUCTS = [
  // Home & Kitchen Products
  {
    name: 'Professional Espresso Machine',
    slug: 'professional-espresso-machine',
    description: 'Premium espresso maker with advanced temperature control, dual boiler system, multiple brewing options, and durable stainless steel construction for cafe-quality coffee at home.',
    short_description: 'Premium espresso maker with advanced features',
    price: 549.99,
    sale_price: null,
    sku: 'ESPRESSO-PRO-001',
    stock_quantity: 25,
    category_slug: 'home-kitchen',
    featured: true,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1559056199-641a0ac8b3f7?w=500']
  },
  {
    name: 'Premium Olive Oil',
    slug: 'premium-olive-oil',
    description: 'Extra virgin olive oil from Italian countryside, cold-pressed and unfiltered. Perfect for salads, cooking, and dipping. Rich in antioxidants.',
    short_description: 'Extra virgin olive oil from Italy',
    price: 18.99,
    sale_price: 14.99,
    sku: 'OIL-OLIVE-001',
    stock_quantity: 150,
    category_slug: 'home-kitchen',
    featured: true,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1584568694244-14fbdf83bd30?w=500']
  },
  {
    name: 'Organic Green Tea Set',
    slug: 'organic-green-tea-set',
    description: 'Complete tea set with ceramic teapot, 4 cups, and premium organic green tea. Perfect for tea lovers and a great gift.',
    short_description: 'Ceramic tea set with organic green tea',
    price: 24.99,
    sale_price: null,
    sku: 'TEA-SET-001',
    stock_quantity: 80,
    category_slug: 'home-kitchen',
    featured: false,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1597318130825-0e9dd4c6c06f?w=500']
  },
  {
    name: 'Smart Kitchen Scale',
    slug: 'smart-kitchen-scale',
    description: 'Digital kitchen scale with Bluetooth connectivity. Connect to app for recipe guidance, nutritional tracking, and cooking precision.',
    short_description: 'Smart digital kitchen scale with app',
    price: 34.95,
    sale_price: null,
    sku: 'SCALE-SMART-001',
    stock_quantity: 45,
    category_slug: 'home-kitchen',
    featured: false,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1578500494198-246f612d03b3?w=500']
  },
  {
    name: 'Stainless Steel Coffee Maker',
    slug: 'stainless-steel-coffee-maker',
    description: 'Manual pour-over coffee maker made from premium stainless steel. Eco-friendly alternative to electric makers. Capacity: 6 cups.',
    short_description: 'Premium stainless steel pour-over coffee maker',
    price: 45.50,
    sale_price: null,
    sku: 'COFFEE-MAKER-001',
    stock_quantity: 60,
    category_slug: 'home-kitchen',
    featured: true,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1517668808822-9ebb02ae2a0e?w=500']
  },

  // Fashion Products
  {
    name: 'White Premium Sneakers',
    slug: 'white-premium-sneakers',
    description: 'Comfortable and stylish white sneakers made from premium materials. Perfect for casual wear, goes with everything. Available in sizes 5-13.',
    short_description: 'Classic white sneakers for everyday wear',
    price: 79.99,
    sale_price: 59.99,
    sku: 'SNEAKER-WHITE-001',
    stock_quantity: 120,
    category_slug: 'fashion',
    featured: true,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1552820728-8ac41f1ce891?w=500']
  },
  {
    name: 'Chelsea Boots - Black',
    slug: 'chelsea-boots-black',
    description: 'Timeless black Chelsea boots perfect for smart casual or formal occasions. Made from genuine leather with comfortable elastic sides.',
    short_description: 'Classic black Chelsea boots',
    price: 129.99,
    sale_price: null,
    sku: 'BOOT-CHELSEA-001',
    stock_quantity: 40,
    category_slug: 'fashion',
    featured: true,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=500']
  },
  {
    name: 'Oversized Blazer',
    slug: 'oversized-blazer',
    description: 'Modern oversized blazer in navy. Perfect for layering and dressing up casual outfits. Tailored fit with comfortable sleeves.',
    short_description: 'Trendy oversized blazer in navy',
    price: 99.99,
    sale_price: 74.99,
    sku: 'BLAZER-NAVY-001',
    stock_quantity: 50,
    category_slug: 'fashion',
    featured: true,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1591047990746-33a6a0e44c48?w=500']
  },
  {
    name: 'Slim Fit Jeans - Blue',
    slug: 'slim-fit-jeans-blue',
    description: 'Premium denim slim fit jeans in classic blue. Comfortable stretch fabric, versatile style. Available in various sizes.',
    short_description: 'Classic blue slim fit jeans',
    price: 69.99,
    sale_price: null,
    sku: 'JEANS-SLIM-001',
    stock_quantity: 100,
    category_slug: 'fashion',
    featured: false,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1542272604-787c62d465d1?w=500']
  },
  {
    name: 'Casual T-Shirt Pack (3)',
    slug: 'casual-tshirt-pack-3',
    description: 'Pack of 3 comfortable casual t-shirts in neutral colors. Perfect for everyday wear, easy to mix and match.',
    short_description: '3-pack of casual t-shirts',
    price: 39.99,
    sale_price: 29.99,
    sku: 'TSHIRT-PACK-001',
    stock_quantity: 200,
    category_slug: 'fashion',
    featured: false,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=500']
  },

  // Electronics Products
  {
    name: 'Wireless Headphones',
    slug: 'wireless-headphones',
    description: 'Premium wireless headphones with noise cancellation, 30-hour battery life, and premium sound quality. Perfect for music lovers.',
    short_description: 'Premium noise-cancelling headphones',
    price: 199.99,
    sale_price: 149.99,
    sku: 'HEADPHONES-WIRELESS-001',
    stock_quantity: 35,
    category_slug: 'electronics',
    featured: true,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500']
  },
  {
    name: 'Portable Bluetooth Speaker',
    slug: 'portable-bluetooth-speaker',
    description: 'Compact yet powerful Bluetooth speaker with 360-degree sound. Waterproof design, 12-hour battery life. Great for outdoor use.',
    short_description: 'Waterproof portable speaker',
    price: 79.99,
    sale_price: null,
    sku: 'SPEAKER-PORTABLE-001',
    stock_quantity: 50,
    category_slug: 'electronics',
    featured: false,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1589003077984-894e133814c9?w=500']
  },
  {
    name: 'USB-C Charging Cable (2m)',
    slug: 'usb-c-charging-cable-2m',
    description: 'High-quality USB-C charging and data transfer cable. Durable braided design, compatible with all USB-C devices.',
    short_description: 'Durable USB-C charging cable',
    price: 12.99,
    sale_price: 9.99,
    sku: 'CABLE-USB-C-001',
    stock_quantity: 500,
    category_slug: 'electronics',
    featured: false,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1625948515291-69613efd103f?w=500']
  },

  // Sports & Outdoors Products
  {
    name: 'Yoga Mat - Premium',
    slug: 'yoga-mat-premium',
    description: 'Non-slip yoga mat made from eco-friendly materials. Perfect for yoga, pilates, and floor exercises. Includes carrying strap.',
    short_description: 'Professional non-slip yoga mat',
    price: 49.99,
    sale_price: 39.99,
    sku: 'YOGA-MAT-001',
    stock_quantity: 75,
    category_slug: 'sports-outdoors',
    featured: true,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1579009927640-f920a6ba8b8b?w=500']
  },
  {
    name: 'Water Bottle - 1L',
    slug: 'water-bottle-1l',
    description: 'Insulated water bottle keeps your drink cold for 24 hours or hot for 12 hours. Eco-friendly stainless steel construction.',
    short_description: 'Insulated 1L water bottle',
    price: 29.99,
    sale_price: null,
    sku: 'BOTTLE-WATER-001',
    stock_quantity: 150,
    category_slug: 'sports-outdoors',
    featured: false,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1602143407151-7111542de6e9?w=500']
  },
  {
    name: 'Running Shoes',
    slug: 'running-shoes',
    description: 'Professional running shoes with cushioned sole, breathable mesh upper, and superior grip. Suitable for all terrains.',
    short_description: 'Professional cushioned running shoes',
    price: 119.99,
    sale_price: 89.99,
    sku: 'SHOES-RUNNING-001',
    stock_quantity: 60,
    category_slug: 'sports-outdoors',
    featured: true,
    status: 'published',
    images: ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=500']
  }
];

async function seedDatabase() {
  try {
    console.log('🌱 Starting database seed...');

    // Clear existing data
    console.log('Clearing existing data...');
    await query('DELETE FROM product_images');
    await query('DELETE FROM products');
    await query('DELETE FROM categories');

    // Insert categories
    console.log('Inserting categories...');
    const categoryMap = {};
    for (const category of CATEGORIES) {
      const result = await query(
        `INSERT INTO categories (name, slug, description, is_active)
         VALUES ($1, $2, $3, true)
         RETURNING id`,
        [category.name, category.slug, category.description]
      );
      categoryMap[category.slug] = result.rows[0].id;
      console.log(`✅ Category created: ${category.name}`);
    }

    // Insert products
    console.log('\nInserting products...');
    for (const product of PRODUCTS) {
      const categoryId = categoryMap[product.category_slug];
      
      const productResult = await query(
        `INSERT INTO products (name, slug, description, short_description, price, sale_price, sku, 
         stock_quantity, manage_stock, in_stock, category_id, featured, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, true, $9, $10, $11)
         RETURNING id`,
        [
          product.name,
          product.slug,
          product.description,
          product.short_description,
          product.price,
          product.sale_price,
          product.sku,
          product.stock_quantity,
          categoryId,
          product.featured,
          product.status
        ]
      );

      const productId = productResult.rows[0].id;

      // Insert product images
      if (product.images && product.images.length > 0) {
        for (let i = 0; i < product.images.length; i++) {
          await query(
            `INSERT INTO product_images (product_id, image_url, is_primary, sort_order)
             VALUES ($1, $2, $3, $4)`,
            [productId, product.images[i], i === 0, i]
          );
        }
      }

      console.log(`✅ Product created: ${product.name}`);
    }

    console.log('\n✅ Database seeding completed successfully!');
    console.log(`Total products inserted: ${PRODUCTS.length}`);
    console.log('Total categories inserted:', CATEGORIES.length);
    process.exit(0);

  } catch (error) {
    console.error('❌ Seeding error:', error);
    process.exit(1);
  }
}

seedDatabase();
