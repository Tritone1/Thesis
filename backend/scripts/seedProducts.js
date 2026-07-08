const mongoose = require('mongoose');
const Product = require('../models/product');
require('dotenv').config({ path: '../../.env' });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ecommerce_thesis';

async function seed() {
  try {
    // modern mongoose no longer requires/accepts these options
    await mongoose.connect(MONGO_URI);
    console.log('Connected to Mongo for seeding');

    const sample = [
      {
        name: 'Handmade Ceramic Mug',
        slug: 'handmade-ceramic-mug',
        description: 'A beautiful handcrafted ceramic mug for your morning coffee.',
        price: 14.99,
        sku: 'MUG-001',
        stock_quantity: 50,
        in_stock: true,
        featured: true,
        category: 'Home',
        primary_image: '/images/products/mug.jpg'
      },
      {
        name: 'Organic Cotton T-Shirt',
        slug: 'organic-cotton-tshirt',
        description: 'Soft organic cotton t-shirt available in multiple colors.',
        price: 24.5,
        sku: 'TSHIRT-001',
        stock_quantity: 120,
        in_stock: true,
        featured: true,
        category: 'Apparel',
        primary_image: '/images/products/tshirt.jpg'
      },
      {
        name: 'Minimalist Desk Lamp',
        slug: 'minimalist-desk-lamp',
        description: 'Sleek desk lamp with warm LED lighting.',
        price: 39.0,
        sku: 'LAMP-001',
        stock_quantity: 30,
        in_stock: true,
        featured: false,
        category: 'Home',
        primary_image: '/images/products/lamp.jpg'
      }
    ];

    await Product.deleteMany({});
    const inserted = await Product.insertMany(sample);
    console.log(`Inserted ${inserted.length} products`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Seeding error', err);
    process.exit(1);
  }
}

seed();
