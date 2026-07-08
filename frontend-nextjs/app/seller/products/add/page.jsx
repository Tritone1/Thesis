'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { sellerProductsAPI, productsAPI } from '@/lib/api';
import DynamicForm from '@/components/DynamicForm';

const APPAREL_CATEGORY_KEYWORDS = ['fashion', 'clothing', 'apparel', 'jewelry', 'shoe', 'accessor'];

const usesApparelOptions = (category) => {
  const label = (category?.name || category?.slug || '').toLowerCase();
  return APPAREL_CATEGORY_KEYWORDS.some((keyword) => label.includes(keyword));
};

const getDetailTitle = (category) => {
  const label = (category?.name || category?.slug || '').toLowerCase();
  if (label.includes('electronic')) return 'Technical Details';
  if (label.includes('book')) return 'Book Details';
  if (label.includes('beauty')) return 'Beauty Details';
  if (label.includes('health')) return 'Health Product Details';
  if (label.includes('toy') || label.includes('game')) return 'Toy and Game Details';
  if (label.includes('auto')) return 'Automotive Details';
  if (label.includes('kitchen')) return 'Kitchen Product Details';
  if (label.includes('office')) return 'Office Product Details';
  if (label.includes('home') || label.includes('garden')) return 'Home Product Details';
  if (label.includes('sport')) return 'Sport Product Details';
  if (usesApparelOptions(category)) return 'Fashion Details';
  return 'Product Details';
};

const getMissingRequiredDetailFields = (schema, value = {}) => {
  if (!schema || !Array.isArray(schema.required)) return [];
  return schema.required.filter((key) => {
    const fieldValue = value?.[key];
    return fieldValue === undefined || fieldValue === null || fieldValue === '';
  });
};

export default function AddProductPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    name: '',
    description: '',
    shortDescription: '',
    price: '',
    salePrice: '',
    sku: '',
    stockQuantity: '',
    categoryId: '',
    images: ['','', ''], // start with three slots to encourage adding 3 images
    sizes: [],
    colors: [],
    weight: '',
    dimensionsLength: '',
    dimensionsWidth: '',
    dimensionsHeight: '',
    details: {},
  });

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [sizeInput, setSizeInput] = useState('');
  const [colorInput, setColorInput] = useState('');
  const [detailsSpec, setDetailsSpec] = useState(null);
  const selectedCategory = categories.find((cat) => String(cat.id) === String(form.categoryId));
  const showApparelOptions = usesApparelOptions(selectedCategory);
  const detailTitle = getDetailTitle(selectedCategory);

  // Load categories on mount
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const res = await productsAPI.getCategories();
        setCategories(res.data.categories || []);
      } catch (err) {
        console.error('Failed to load categories:', err );
      }
    };
    loadCategories();
  }, []);

  useEffect(() => {
    if (form.categoryId && !showApparelOptions) {
      setForm((f) => ({ ...f, sizes: [], colors: [] }));
      setSizeInput('');
      setColorInput('');
    }
  }, [form.categoryId, showApparelOptions]);

  useEffect(() => {
    if (!selectedCategory?.id) {
      setDetailsSpec(null);
      setForm((f) => ({ ...f, details: {} }));
      return;
    }

    let mounted = true;
    (async () => {
      try {
        const res = await productsAPI.getCategorySpec(selectedCategory.id);
        if (!mounted) return;
        setDetailsSpec(res.data?.schema || null);
        setForm((f) => ({ ...f, details: {} }));
      } catch (err) {
        if (!mounted) return;
        setDetailsSpec(null);
      }
    })();

    return () => { mounted = false; };
  }, [selectedCategory?.id]);

  const validate = () => {
    const newErrors = {};
    if (!form.name.trim()) newErrors.name = 'Product name is required';
    if (!form.price || parseFloat(form.price) <= 0) newErrors.price = 'Valid price is required';
    if (!form.sku.trim()) newErrors.sku = 'SKU is required';
    if (!form.stockQuantity || parseInt(form.stockQuantity) < 0) newErrors.stockQuantity = 'Valid stock quantity is required';
    const providedImages = Array.isArray(form.images) ? form.images.filter(Boolean) : [];
    if (providedImages.length < 3) newErrors.images = 'Please provide at least 3 product images (URLs)';
    const missingDetails = getMissingRequiredDetailFields(detailsSpec, form.details);
    if (missingDetails.length > 0) newErrors.details = `Please fill required detail fields: ${missingDetails.join(', ')}`;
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

  const handleImageChange = (index, value) => {
    setForm(f => {
      const images = Array.isArray(f.images) ? [...f.images] : [];
      images[index] = value;
      return { ...f, images };
    });
    if (errors.images) setErrors(e => ({ ...e, images: '' }));
  };

  const addSizeField = () => {
    const v = (sizeInput || '').trim();
    if (!v) return;
    if ((form.sizes || []).includes(v)) { setError('Size already added'); return; }
    setForm(f => ({ ...f, sizes: [...(f.sizes || []), v] }));
    setSizeInput('');
  };

  const removeSizeField = (idx) => setForm(f => ({ ...f, sizes: (f.sizes || []).filter((_, i) => i !== idx) }));

  const addColorField = () => {
    const v = (colorInput || '').trim();
    if (!v) return;
    if ((form.colors || []).includes(v)) { setError('Color already added'); return; }
    setForm(f => ({ ...f, colors: [...(f.colors || []), v] }));
    setColorInput('');
  };

  const removeColorField = (idx) => setForm(f => ({ ...f, colors: (f.colors || []).filter((_, i) => i !== idx) }));

  const addImageField = () => {
    setForm(f => ({ ...f, images: [...(f.images || []), ''] }));
  };

  const removeImageField = (index) => {
    setForm(f => ({ ...f, images: (f.images || []).filter((_, i) => i !== index) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setError('');

    try {
      const imagesToSend = (form.images || []).map(s => s.trim()).filter(Boolean);
      const optionalNumber = (value) => value === '' || value === null || value === undefined ? null : parseFloat(value);

      await sellerProductsAPI.create({
        name: form.name.trim(),
        description: form.description.trim(),
        shortDescription: form.shortDescription.trim(),
        price: parseFloat(form.price),
        salePrice: form.salePrice ? parseFloat(form.salePrice) : null,
        sku: form.sku.trim(),
        stockQuantity: parseInt(form.stockQuantity),
        categoryId: form.categoryId || null,
        images: imagesToSend,
        sizes: showApparelOptions ? (form.sizes || []) : [],
        colors: showApparelOptions ? (form.colors || []) : [],
        weight: optionalNumber(form.weight),
        dimensionsLength: optionalNumber(form.dimensionsLength),
        dimensionsWidth: optionalNumber(form.dimensionsWidth),
        dimensionsHeight: optionalNumber(form.dimensionsHeight),
        details: form.details || {},
      });

      router.replace('/seller/products');
    } catch (err) {
      setError(err.message || 'Failed to create product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white">Add New Product</h1>
        <p className="text-gray-400 mt-1">Create a new product to sell on your store</p>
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
              className={`w-full bg-gray-700 border rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.sku ? 'border-red-500' : 'border-gray-600'
              }`}
            />
            {errors.sku && <p className="text-red-400 text-sm mt-1">{errors.sku}</p>}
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

        {/* Images (require at least 3) */}
        <div>
          <label className="block text-sm font-semibold text-gray-300 mb-2">Product Images (at least 3) </label>
          <p className="text-gray-400 text-sm mb-2">Enter image URLs (hosted images) or add multiple URLs. First image will be used as primary.</p>
          <div className="space-y-3">
            {(form.images || []).map((img, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <input
                  type="url"
                  value={img}
                  onChange={(e) => handleImageChange(idx, e.target.value)}
                  placeholder={`Image URL #${idx + 1}`}
                  className="flex-1 bg-gray-700 border border-gray-600 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button type="button" onClick={() => removeImageField(idx)} className="px-3 py-2 bg-red-600 rounded text-white">Remove</button>
                {img && /^https?:\/\//i.test(img) && (
                  <img src={img} alt={`preview-${idx}`} className="w-14 h-14 object-cover rounded border border-gray-600" />
                )}
              </div>
            ))}
            <div className="flex gap-3">
              <button type="button" onClick={addImageField} className="px-4 py-2 bg-green-600 text-white rounded">Add image URL</button>
              {errors.images && <p className="text-red-400 text-sm">{errors.images}</p>}
            </div>
          </div>
        </div>

        {/* Sizes & Colors */}
        {form.categoryId && showApparelOptions && (
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">Available Sizes (optional)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={sizeInput}
                onChange={(e) => setSizeInput(e.target.value)}
                placeholder="e.g. S, M, L"
                className="flex-1 bg-gray-700 border border-gray-600 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none"
              />
              <button type="button" onClick={addSizeField} className="px-4 py-2 bg-green-600 text-white rounded">Add</button>
            </div>
            <div className="mt-3 flex gap-2 flex-wrap">
              {(form.sizes || []).map((s, idx) => (
                <div key={idx} className="inline-flex items-center gap-2 bg-gray-700 border border-gray-600 px-3 py-1 rounded">
                  <span className="text-sm text-white">{s}</span>
                  <button type="button" onClick={() => removeSizeField(idx)} className="text-red-400">×</button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">Available Colors (optional)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={colorInput}
                onChange={(e) => setColorInput(e.target.value)}
                placeholder="e.g. Red or #ff0000"
                className="flex-1 bg-gray-700 border border-gray-600 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none"
              />
              <button type="button" onClick={addColorField} className="px-4 py-2 bg-green-600 text-white rounded">Add</button>
            </div>
            <div className="mt-3 flex gap-2 flex-wrap">
              {(form.colors || []).map((c, idx) => (
                <div key={idx} className="inline-flex items-center gap-2 bg-gray-700 border border-gray-600 px-3 py-1 rounded">
                  <span className="text-sm text-white">{c}</span>
                  <button type="button" onClick={() => removeColorField(idx)} className="text-red-400">×</button>
                </div>
              ))}
            </div>
          </div>
        </div>
        )}

        {form.categoryId && (
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">{detailTitle}</label>
            <p className="text-gray-400 text-sm mb-3">Add category-specific details for this product.</p>
            {detailsSpec ? (
              <DynamicForm
                schema={detailsSpec}
                value={form.details}
                onChange={(details) => setForm((f) => ({ ...f, details }))}
              />
            ) : (
              <div className="rounded-lg border border-amber-700 bg-amber-900/20 p-3 text-sm text-amber-200">
                No unique detail form is configured for this category yet. Run the category specs SQL in pgAdmin.
              </div>
            )}
            {errors.details && <p className="text-red-400 text-sm mt-2">{errors.details}</p>}
          </div>
        )}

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
            disabled={loading}
            className="flex-1 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition disabled:opacity-50"
          >
            {loading ? 'Creating...' : '✅ Create Product'}
          </button>
        </div>
      </form>
    </div>
  );
}
