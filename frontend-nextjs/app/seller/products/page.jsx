'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { productsAPI, uploadsAPI, sellerProductsAPI } from '@/lib/api';
import DynamicForm from '@/components/DynamicForm';

const CATEGORIES = [
  'Electronics', 'Clothing', 'Home & Garden', 'Sports & Outdoors',
  'Toys & Games', 'Books', 'Beauty & Personal Care', 'Food & Beverages',
  'Pet Accessories', 'Health & Wellness', 'Automotive', 'Office Supplies',
  'Arts & Crafts', 'Jewelry', 'Music & Instruments', 'Tools', 'Other',
];

const EMPTY_FORM = {
  name: '', description: '', shortDescription: '', price: '', salePrice: '',
  sku: '', stockQuantity: '', categoryName: '', featured: false,
  weight: '', dimensionsLength: '', dimensionsWidth: '', dimensionsHeight: '',
};

const APPAREL_CATEGORY_KEYWORDS = ['fashion', 'clothing', 'apparel', 'jewelry', 'shoe', 'accessor'];

const getCategoryLabel = (categories, categoryName) => {
  const matched = categories.find((cat) => cat.name === categoryName || cat.slug === categoryName);
  return (matched?.name || categoryName || '').toLowerCase();
};

const usesApparelOptions = (categories, categoryName) => {
  const label = getCategoryLabel(categories, categoryName);
  return APPAREL_CATEGORY_KEYWORDS.some((keyword) => label.includes(keyword));
};

const getDetailTitle = (categories, categoryName) => {
  const label = getCategoryLabel(categories, categoryName);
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
  if (usesApparelOptions(categories, categoryName)) return 'Fashion Details';
  return 'Product Details';
};

const getMissingRequiredDetailFields = (schema, value = {}) => {
  if (!schema || !Array.isArray(schema.required)) return [];
  return schema.required.filter((key) => {
    const fieldValue = value?.[key];
    return fieldValue === undefined || fieldValue === null || fieldValue === '';
  });
};

export default function SellerProductsPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const router = useRouter();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [categories, setCategories] = useState([]);

  // Modal state
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [currentTab, setCurrentTab] = useState('images'); // images | sizes | colors
  const [sizeInput, setSizeInput] = useState('');
  const [sizes, setSizes] = useState([]);
  const [colorInput, setColorInput] = useState('');
  const [colors, setColors] = useState([]);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [detailsSpec, setDetailsSpec] = useState(null);
  const [details, setDetails] = useState({});

  const hasSelectedCategory = Boolean(formData.categoryName);
  const showApparelOptions = usesApparelOptions(categories, formData.categoryName);
  const detailTitle = getDetailTitle(categories, formData.categoryName);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) { router.push('/login'); return; }
      if (user?.role !== 'seller' && user?.role !== 'admin') { router.push('/dashboard'); return; }
    }
  }, [isAuthenticated, authLoading, user]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchProducts();
      fetchCategories();
    }
  }, [isAuthenticated, page]);

  useEffect(() => {
    if (!hasSelectedCategory) {
      if (currentTab === 'sizes' || currentTab === 'colors' || currentTab === 'details') {
        setCurrentTab('images');
      }
      return;
    }

    if (!showApparelOptions) {
      setSizes([]);
      setColors([]);
      setSizeInput('');
      setColorInput('');
      if (currentTab === 'sizes' || currentTab === 'colors') {
        setCurrentTab('details');
      }
    }
  }, [hasSelectedCategory, showApparelOptions, currentTab]);

  useEffect(() => {
    const matchedCat = categories.find(
      (c) => c.name === formData.categoryName || c.slug === formData.categoryName
    );
    if (!matchedCat) { setDetailsSpec(null); return; }

    let mounted = true;
    (async () => {
      try {
        const res = await productsAPI.getCategorySpec(matchedCat.id);
        if (!mounted) return;
        setDetailsSpec(res.data?.schema || null);
        if (!editingProduct) setDetails({});
      } catch (err) {
        if (!mounted) return;
        setDetailsSpec(null);
      }
    })();

    return () => { mounted = false; };
  }, [formData.categoryName, categories, editingProduct]);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await sellerProductsAPI.getMyProducts({ page });
      setProducts(Array.isArray(res.data?.products) ? res.data.products : []);
      setTotalPages(res.data?.pagination?.totalPages || 1);
    } catch (err) {
      console.error('Fetch products error:', err);
      setProducts([]);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await productsAPI.getCategories();
      setCategories(res.data?.categories || CATEGORIES.map((name, i) => ({ id: i + 1, name })));
    } catch {
      setCategories(CATEGORIES.map((name, i) => ({ id: i + 1, name })));
    }
  };

  const resetModalState = () => {
    setFormData({ ...EMPTY_FORM });
    setFormError('');
    setSelectedFiles([]);
    setUploadedImages([]);
    setUploadingImages(false);
    setCurrentTab('images');
    setSizeInput('');
    setSizes([]);
    setColorInput('');
    setColors([]);
    setDetails({});
    setFileInputKey((key) => key + 1);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingProduct(null);
    resetModalState();
  };

  const openCreate = () => {
    setEditingProduct(null);
    resetModalState();
    setShowForm(true);
  };

  const openEdit = (product) => {
    resetModalState();
    setEditingProduct(product);
    setFormData({
      name: product.name || '',
      description: product.description || '',
      shortDescription: product.short_description || '',
      price: product.price || '',
      salePrice: product.sale_price || '',
      sku: product.sku || '',
      stockQuantity: product.stock_quantity || '',
      categoryName: product.category_name || '',
      featured: product.featured || false,
      weight: product.weight || '',
      dimensionsLength: product.dimensions_length || '',
      dimensionsWidth: product.dimensions_width || '',
      dimensionsHeight: product.dimensions_height || '',
    });
    setDetails(product.details || {});
    setFormError('');
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    const optionalNumber = (value) => value === '' || value === null || value === undefined ? null : parseFloat(value);

    // Find category_id from category name
    const matchedCat = categories.find(
      (c) => c.name === formData.categoryName || c.slug === formData.categoryName
    );

    const missingDetails = getMissingRequiredDetailFields(detailsSpec, details);
    if (missingDetails.length > 0) {
      setFormError(`Please fill required detail fields: ${missingDetails.join(', ')}`);
      setCurrentTab('details');
      setSaving(false);
      return;
    }

    const payload = {
      name: formData.name,
      description: formData.description,
      shortDescription: formData.shortDescription,
      price: parseFloat(formData.price),
      salePrice: formData.salePrice ? parseFloat(formData.salePrice) : undefined,
      sku: formData.sku,
      stockQuantity: parseInt(formData.stockQuantity),
      categoryId: matchedCat?.id || null,
      weight: optionalNumber(formData.weight),
      dimensionsLength: optionalNumber(formData.dimensionsLength),
      dimensionsWidth: optionalNumber(formData.dimensionsWidth),
      dimensionsHeight: optionalNumber(formData.dimensionsHeight),
      details: details || {},
    };

    // When creating a new product, require uploaded images (at least 3)
    if (!editingProduct) {
      if (!Array.isArray(uploadedImages) || uploadedImages.length < 3) {
        setFormError('Please upload at least 3 product images before creating the product');
        setSaving(false);
        return;
      }
      payload.images = uploadedImages;
      payload.sizes = showApparelOptions ? sizes : [];
      payload.colors = showApparelOptions ? colors : [];
    } else {
      if (uploadedImages.length > 0) {
        payload.images = uploadedImages;
      }
      if (!showApparelOptions) {
        payload.sizes = [];
        payload.colors = [];
      } else if (sizes.length || colors.length) {
        payload.sizes = sizes;
        payload.colors = colors;
      }
    }

    try {
      if (editingProduct) {
        await sellerProductsAPI.update(editingProduct.id, payload);
      } else {
        await sellerProductsAPI.create(payload);
      }
      closeForm();
      await fetchProducts();
    } catch (err) {
      setFormError(err.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product) => {
    if (!confirm(`Delete "${product.name}"? This cannot be undone.`)) return;
    try {
      await sellerProductsAPI.delete(product.id);
      fetchProducts();
    } catch (err) {
      alert('Failed to delete product: ' + err.message);
    }
  };

  // File selection for image uploads
  const handleFileSelect = (e) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    setSelectedFiles(files);
    setFormError('');
  };

  // Upload selected files to server and store returned URLs
  const handleUploadImages = async () => {
    if (!selectedFiles || selectedFiles.length === 0) {
      setFormError('Select image files to upload');
      return;
    }
    setUploadingImages(true);
    setFormError('');
    try {
      const res = await uploadsAPI.uploadImages(selectedFiles);
      const urls = (res.data?.files || []).map(f => f.url);
      setUploadedImages(prev => [...prev, ...urls]);
      setSelectedFiles([]);
      setFileInputKey((key) => key + 1);
    } catch (err) {
      setFormError(err.message || 'Upload failed');
    } finally {
      setUploadingImages(false);
    }
  };

  const removeUploadedImage = (index) => {
    setUploadedImages(prev => prev.filter((_, i) => i !== index));
  };

  const addSize = () => {
    const v = (sizeInput || '').trim();
    if (!v) return;
    if (sizes.includes(v)) { setFormError('Size already added'); return; }
    setSizes(prev => [...prev, v]);
    setSizeInput('');
    setFormError('');
  };

  const removeSize = (idx) => setSizes(prev => prev.filter((_, i) => i !== idx));

  const addColor = () => {
    const v = (colorInput || '').trim();
    if (!v) return;
    if (colors.includes(v)) { setFormError('Color already added'); return; }
    setColors(prev => [...prev, v]);
    setColorInput('');
    setFormError('');
  };

  const removeColor = (idx) => setColors(prev => prev.filter((_, i) => i !== idx));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">My Products</h1>
          <p className="text-gray-400 text-sm mt-1">Manage your product listings</p>
        </div>
        <button
          onClick={openCreate}
          className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-lg font-semibold transition flex items-center gap-2"
        >
          + Add Product
        </button>
      </div>

      {/* Product List */}
      <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-gray-400">Loading products...</div>
        ) : products.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-5xl mb-3">📦</div>
            <p className="text-gray-300 font-semibold mb-2">No products yet</p>
            <p className="text-gray-500 text-sm mb-4">Start selling by adding your first product</p>
            <button
              onClick={openCreate}
              className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-lg font-semibold transition"
            >
              + Add First Product
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-700 border-b border-gray-600">
                  <tr>
                    <th className="text-left py-3 px-4 text-gray-300 font-semibold">Product</th>
                    <th className="text-left py-3 px-4 text-gray-300 font-semibold">SKU</th>
                    <th className="text-left py-3 px-4 text-gray-300 font-semibold">Category</th>
                    <th className="text-left py-3 px-4 text-gray-300 font-semibold">Price</th>
                    <th className="text-left py-3 px-4 text-gray-300 font-semibold">Stock</th>
                    <th className="text-left py-3 px-4 text-gray-300 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id} className="border-b border-gray-700 hover:bg-gray-750 transition">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-white">{product.name}</p>
                        <p className="text-xs text-gray-400 truncate max-w-xs">
                          {product.short_description || product.description}
                        </p>
                        {product.featured && (
                          <span className="inline-block mt-1 text-xs bg-yellow-900 text-yellow-300 px-2 py-0.5 rounded-full">
                            ⭐ Featured
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-gray-300">{product.sku}</td>
                      <td className="py-3 px-4 text-gray-300">{product.category_name || '—'}</td>
                      <td className="py-3 px-4">
                        {product.sale_price ? (
                          <div>
                            <span className="line-through text-gray-500 text-xs">
                              ${Number(product.price).toFixed(2)}
                            </span>
                            <p className="font-bold text-green-400">
                              ${Number(product.sale_price).toFixed(2)}
                            </p>
                          </div>
                        ) : (
                          <p className="font-bold text-green-400">${Number(product.price).toFixed(2)}</p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-white">{product.stock_quantity}</p>
                        <p className={`text-xs ${product.in_stock ? 'text-green-400' : 'text-red-400'}`}>
                          {product.in_stock ? 'In Stock' : 'Out of Stock'}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex gap-3">
                          <button
                            onClick={() => openEdit(product)}
                            className="text-blue-400 hover:text-blue-300 font-semibold"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(product)}
                            className="text-red-400 hover:text-red-300 font-semibold"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="bg-gray-700 px-4 py-3 flex justify-between items-center">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-4 py-2 bg-gray-600 hover:bg-gray-500 rounded-lg text-sm disabled:opacity-40 transition"
                >
                  Previous
                </button>
                <span className="text-gray-300 text-sm">Page {page} of {totalPages}</span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="px-4 py-2 bg-gray-600 hover:bg-gray-500 rounded-lg text-sm disabled:opacity-40 transition"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Create / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-gray-800 rounded-2xl border border-gray-600 w-full max-w-2xl max-h-screen overflow-y-auto">
            <div className="p-6 border-b border-gray-700 flex items-center justify-between">
              <h2 className="text-xl font-bold">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                onClick={closeForm}
                className="text-gray-400 hover:text-white text-2xl leading-none"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg text-sm">
                  {formError}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Premium Wireless Headphones"
                    className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    placeholder="PROD-001"
                    className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-green-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Description *</label>
                <textarea
                  required
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Detailed product description..."
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-green-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Short Description</label>
                <input
                  type="text"
                  value={formData.shortDescription}
                  onChange={(e) => setFormData({ ...formData, shortDescription: e.target.value })}
                  placeholder="Brief summary"
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-green-500"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Price ($) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    placeholder="29.99"
                    className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Sale Price ($)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.salePrice}
                    onChange={(e) => setFormData({ ...formData, salePrice: e.target.value })}
                    placeholder="Optional"
                    className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-green-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">Stock Qty *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={formData.stockQuantity}
                    onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })}
                    placeholder="100"
                    className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-green-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Category</label>
                <select
                  value={formData.categoryName}
                  onChange={(e) => setFormData({ ...formData, categoryName: e.target.value })}
                  className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-green-500"
                >
                  <option value="">Select a category...</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex gap-2 mb-3">
                  <button type="button" onClick={() => setCurrentTab('images')}
                    className={`px-3 py-1 rounded ${currentTab === 'images' ? 'bg-gray-700 text-white' : 'bg-transparent text-gray-400'}`}>
                    Images
                  </button>
                  {showApparelOptions && (
                    <>
                      <button type="button" onClick={() => setCurrentTab('sizes')}
                        className={`px-3 py-1 rounded ${currentTab === 'sizes' ? 'bg-gray-700 text-white' : 'bg-transparent text-gray-400'}`}>
                        Sizes
                      </button>
                      <button type="button" onClick={() => setCurrentTab('colors')}
                        className={`px-3 py-1 rounded ${currentTab === 'colors' ? 'bg-gray-700 text-white' : 'bg-transparent text-gray-400'}`}>
                        Colors
                      </button>
                    </>
                  )}
                  {hasSelectedCategory && (
                    <button type="button" onClick={() => setCurrentTab('details')}
                      className={`px-3 py-1 rounded ${currentTab === 'details' ? 'bg-gray-700 text-white' : 'bg-transparent text-gray-400'}`}>
                      Details
                    </button>
                  )}
                </div>

                {currentTab === 'images' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">Product Images</label>
                    <p className="text-gray-400 text-sm mb-2">
                      {editingProduct
                        ? 'Upload new images only if you want to replace the current product images.'
                        : 'Upload at least 3 images (JPG/PNG). You can select multiple files and then click Upload.'}
                    </p>
                    <input
                      key={fileInputKey}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileSelect}
                      className="w-full bg-gray-700 border border-gray-600 rounded-lg px-2 py-2 text-white focus:outline-none"
                    />

                    <div className="flex items-center gap-3 mt-2">
                      <button
                        type="button"
                        onClick={handleUploadImages}
                        disabled={uploadingImages || selectedFiles.length === 0}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition disabled:opacity-50"
                      >
                        {uploadingImages ? 'Uploading...' : `Upload ${selectedFiles.length} file(s)`}
                      </button>
                      <span className="text-sm text-gray-400">{selectedFiles.length} selected</span>
                    </div>

                    {uploadedImages.length > 0 && (
                      <div className="mt-3 flex gap-3 overflow-x-auto">
                        {uploadedImages.map((url, idx) => (
                          <div key={idx} className="relative">
                            <img src={url} alt={`img-${idx}`} className="w-20 h-20 object-cover rounded border border-gray-600" />
                            <button
                              type="button"
                              onClick={() => removeUploadedImage(idx)}
                              className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-6 h-6 text-xs"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {!editingProduct && uploadedImages.length < 3 && (
                      <p className="text-red-400 text-sm mt-2">At least 3 images required</p>
                    )}
                  </div>
                )}

                {currentTab === 'sizes' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">Available Sizes</label>
                    <p className="text-gray-400 text-sm mb-2">Add sizes (e.g. S, M, L, XL). Buyers will see these on the product page.</p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={sizeInput}
                        onChange={(e) => setSizeInput(e.target.value)}
                        placeholder="e.g. M"
                        className="flex-1 bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none"
                      />
                      <button type="button" onClick={addSize} className="px-4 py-2 bg-green-600 rounded text-white">Add</button>
                    </div>
                    <div className="mt-3 flex gap-2 flex-wrap">
                      {sizes.map((s, idx) => (
                        <div key={idx} className="inline-flex items-center gap-2 bg-gray-700 border border-gray-600 px-3 py-1 rounded">
                          <span className="text-sm text-white">{s}</span>
                          <button type="button" onClick={() => removeSize(idx)} className="text-red-400">×</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {currentTab === 'colors' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">Available Colors</label>
                    <p className="text-gray-400 text-sm mb-2">Add color names or hex codes (e.g. Red, #ff0000).</p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={colorInput}
                        onChange={(e) => setColorInput(e.target.value)}
                        placeholder="e.g. Red or #ff0000"
                        className="flex-1 bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none"
                      />
                      <button type="button" onClick={addColor} className="px-4 py-2 bg-green-600 rounded text-white">Add</button>
                    </div>
                    <div className="mt-3 flex gap-2 flex-wrap">
                      {colors.map((c, idx) => (
                        <div key={idx} className="inline-flex items-center gap-2 bg-gray-700 border border-gray-600 px-3 py-1 rounded">
                          <span className="text-sm text-white">{c}</span>
                          <button type="button" onClick={() => removeColor(idx)} className="text-red-400">×</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {currentTab === 'details' && hasSelectedCategory && (
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-1">{detailTitle}</label>
                    <p className="text-gray-400 text-sm mb-3">Add category-specific details for this product.</p>
                    {detailsSpec ? (
                      <DynamicForm schema={detailsSpec} value={details} onChange={setDetails} />
                    ) : (
                      <div className="rounded-lg border border-amber-700 bg-amber-900/20 p-3 text-sm text-amber-200">
                        No unique detail form is configured for this category yet. Run the category specs SQL in pgAdmin.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Featured flag removed for sellers - featured is now auto-selected by reviews */}

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingProduct ? 'Update Product' : 'Create Product'}
                </button>
                <button
                  type="button"
                  onClick={closeForm}
                  className="px-6 py-2.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg font-medium transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

