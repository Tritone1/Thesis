const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: String,
    price: { type: Number, required: true },
    sku: { type: String, unique: true },
    stock_quantity: { type: Number, default: 0 },
    in_stock: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
    category: String,
    primary_image: String,
    slug: { type: String, unique: true },
    created_at: { type: Date, default: Date.now },
    updated_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Product', productSchema);
