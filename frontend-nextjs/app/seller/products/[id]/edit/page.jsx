'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { sellerProductsAPI, productsAPI } from '@/lib/api';

export default function EditProductPage() {
  const router = useRouter();
  const params = useParams();
  const productId = params.id;
  const { user } = useAuth();

  const [form, setForm] = useState({
    name: '',
    description: '',
    shortDescription: '',
    price: '',
    salePrice: '',
    sku: '',
    stockQuantity: '',
    categoryId: '',
    imageUrl: '',
  });

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});

  // Load product and categories on mount
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);

        // Load product
        const productRes = await productsAPI.getById(productId);
        const product = productRes.data.product;

        setForm({
          name: product.name,
          description: product.description || '',
          shortDescription: product.short_description || '',
          price: product.price.toString(),
          salePrice: product.sale_price ? product.sale_price.toString() : '',
          sku: product.sku,
          stockQuantity: product.stock_quantity.toString(),
          categoryId: product.category_id || '',
          imageUrl: product.image_url || '',
        });

        // Load categories
        const catsRes = await productsAPI.getCategories();
        setCategories(catsRes.data.categories || []);
      } catch (err) {
        setError(err. message || 'Failed to load product');
      } finally {
        setLoading(false);
      }
    };

    if (productId) loadData();
  }, [productId]);

  const validate = () => {
    const newErrors = {};
    if (!form.name.trim()) newErrors.name = 'Product name is required';
    if (!form.price || parseFloat(form.price) <= 0) newErrors.price = 'Valid price is required';
    if (!form.sku.trim()) newErrors.sku = 'SKU is required';
    if (!form.stockQuantity || parseInt(form.stockQuantity) < 0) newErrors.stockQuantity = 'Valid stock quantity is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    if (errors[name]) {
      setErrors(e => ({ ...e, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSaving(true);
    setError('');

    try {
      await sellerProductsAPI.update(productId, {
        name: form.name.trim(),
        description: form.description.trim(),
        shortDescription: form.shortDescription.trim(),
        price: parseFloat(form.price),
        salePrice: form.salePrice ? parseFloat(form.salePrice) : null,
        sku: form.sku.trim(),
        stockQuantity: parseInt(form.stockQuantity),
        categoryId: form.categoryId || null,
        imageUrl: form.imageUrl.trim() || null,
      });

      router.replace('/seller/products');
    } catch (err) {
      setError(err.message || 'Failed to update product');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="text-gray-400 mt-4">Loading product...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white">Edit Product</h1>
        <p className="text-gray-400 mt-1">Update your product information</p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="bg-gray-800 border border-gray-700 rounded-lg p-8 max-w-3xl space-y-6">
        {error && (
          <div className="bg-red-900/40 border border-red-700 rounded-lg p-4 text-red-400">
            ❌ {error}
          </div>
        )}

        {/* Product Name */}
        <div>
          <label className="block text-sm font-semibold text-gray-300 mb-2">
            Product Name <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. Wireless Bluetooth Headphones"
            className={`w-full bg-gray-700 border rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              errors.name ? 'border-red-500' : 'border-gray-600'
            }`}
          />
          {errors.name && <p className="text-red-400 text-sm mt-1">{errors.name}</p>}
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-semibold text-gray-300 mb-2">Description</label>
          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="Detailed product description..."
            rows="4"
            className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Short Description */}
        <div>
          <label className="block text-sm font-semibold text-gray-300 mb-2">Short Description</label>
          <input
            type="text"
            name="shortDescription"
            value={form.shortDescription}
            onChange={handleChange}
            placeholder="Brief one-line description..."
            className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Pricing Row */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">
              Price <span className="text-red-400">*</span>
            </label>
            <div className="flex items-center">
              <span className="text-gray-400 mr-2">$</span>
              <input
                type="number"
                name="price"
                value={form.price}
                onChange={handleChange}
                placeholder="0.00"
                step="0.01"
                min="0"
                className={`flex-1 bg-gray-700 border rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.price ? 'border-red-500' : 'border-gray-600'
                }`}
              />
            </div>
            {errors.price && <p className="text-red-400 text-sm mt-1">{errors.price}</p>}
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">Sale Price (optional)</label>
            <div className="flex items-center">
              <span className="text-gray-400 mr-2">$</span>
              <input
                type="number"
                name="salePrice"
                value={form.salePrice}
                onChange={handleChange}
                placeholder="0.00"
                step="0.01"
                min="0"
                className="flex-1 bg-gray-700 border border-gray-600 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>

        {/* SKU & Stock */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">
              SKU <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              name="sku"
              value={form.sku}
              onChange={handleChange}
              placeholder="e.g. HBP-001"
              disabled
              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-3 text-gray-400 placeholder-gray-500 cursor-not-allowed opacity-75"
            />
            <p className="text-xs text-gray-500 mt-1">SKU cannot be changed</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">
              Stock Quantity <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              name="stockQuantity"
              value={form.stockQuantity}
              onChange={handleChange}
              placeholder="0"
              min="0"
              className={`w-full bg-gray-700 border rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.stockQuantity ? 'border-red-500' : 'border-gray-600'
              }`}
            />
            {errors.stockQuantity && <p className="text-red-400 text-sm mt-1">{errors.stockQuantity}</p>}
          </div>
        </div>

        {/* Category */}
        <div>
          <label className="block text-sm font-semibold text-gray-300 mb-2">Category (optional)</label>
          <select
            name="categoryId"
            value={form.categoryId}
            onChange={handleChange}
            className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">-- Select Category --</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
        </div>

        {/* Image URL */}
        <div>
          <label className="block text-sm font-semibold text-gray-300 mb-2">Image URL (optional)</label>
          <input
            type="url"
            name="imageUrl"
            value={form.imageUrl}
            onChange={handleChange}
            placeholder="https://example.com/image.jpg"
            className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Buttons */}
        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex-1 px-6 py-3 bg-gray-700 hover:bg-gray-600 text-white font-semibold rounded-lg transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition disabled:opacity-50"
          >
            {saving ? 'Saving...' : '✅ Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
