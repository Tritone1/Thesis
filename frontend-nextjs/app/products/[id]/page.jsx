'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { productsAPI } from '../../../lib/api';
import { useCart } from '../../../context/CartContext';
import ProductReviews from '../../../components/ProductReviews';
import BackInStockSubscriber from '../../../components/BackInStockSubscriber';

const formatDetailLabel = (key) => key
    .replace(/_/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatDetailValue = (value) => {
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (Array.isArray(value)) return value.join(', ');
    if (value && typeof value === 'object') return JSON.stringify(value);
    return String(value);
};

export default function ProductDetailPage() {
    const params = useParams();
    const router = useRouter();
    const { addItem } = useCart();
    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [quantity, setQuantity] = useState(1);
    const [adding, setAdding] = useState(false);
    const [added, setAdded] = useState(false);
    const [selectedImageIndex, setSelectedImageIndex] = useState(0);
    const [selectedSize, setSelectedSize] = useState(null);
    const [selectedColor, setSelectedColor] = useState(null);

    useEffect(() => {
        if (!params.id) return;
        productsAPI.getById(params.id)
            .then(res => setProduct(res.data?.product || res.data))
            .catch(() => router.push('/products'))
            .finally(() => setLoading(false));
    }, [params.id, router]);

    const handleAddToCart = async () => {
        if (!product) return;
        setAdding(true);
        try {
            // Ensure size/color selected when available
            if (product.sizes && product.sizes.length > 0 && !selectedSize) {
                alert('Please select a size');
                setAdding(false);
                return;
            }
            if (product.colors && product.colors.length > 0 && !selectedColor) {
                alert('Please select a color');
                setAdding(false);
                return;
            }

            await addItem(product, quantity, { size: selectedSize, color: selectedColor });
            setAdded(true);
            setTimeout(() => setAdded(false), 2000);
        } catch (e) {
            console.error(e);
        } finally {
            setAdding(false);
        }
    };

    if (loading) return <div className="max-w-7xl mx-auto px-4 py-16 animate-pulse bg-slate-100 h-96 rounded-2xl" />;
    if (!product) return null;

    const price = product.sale_price ?? product.price;
    const hasDiscount = product.sale_price && product.sale_price < product.price;
    const imageList = (product.images && product.images.length) ? product.images.map(i => i.image_url || i) : (product.image_url ? [product.image_url] : []);
    const mainImage = imageList[selectedImageIndex] || product.image_url || null;
    const detailEntries = Object.entries(product.details || {}).filter(([, value]) => {
        if (value === undefined || value === null || value === '') return false;
        if (Array.isArray(value) && value.length === 0) return false;
        return true;
    });

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <nav className="text-sm text-slate-500 mb-6">
                <button onClick={() => router.push('/products')} className="hover:text-blue-600">Products</button>
                <span className="mx-2">›</span>
                <span className="text-slate-800 font-medium">{product.name}</span>
            </nav>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden flex flex-col items-center justify-center">
                                        <div className="w-full aspect-square flex items-center justify-center bg-white">
                                                {mainImage ? (
                                                        <img src={mainImage} alt={product.name} className="w-full h-full object-contain" />
                                                ) : (
                                                        <span className="text-8xl text-slate-200">📦</span>
                                                )}
                                        </div>
                                        {imageList.length > 1 && (
                                            <div className="mt-4 flex gap-3 px-4 pb-4 overflow-x-auto">
                                                {imageList.map((url, i) => (
                                                    <button key={i} onClick={() => setSelectedImageIndex(i)} className={`w-20 h-20 p-1 rounded border ${i===selectedImageIndex? 'border-blue-500':'border-gray-200'}`}>
                                                        <img src={url} alt={`thumb-${i}`} className="w-full h-full object-cover rounded" />
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                </div>

                <div>
                    {product.category_name && <span className="inline-block bg-blue-50 text-blue-600 text-xs font-semibold px-3 py-1 rounded-full uppercase mb-3">{product.category_name}</span>}
                    <h1 className="text-3xl font-extrabold text-slate-900 mb-2">{product.name}</h1>
                    {(product.store_name || product.seller_first_name || product.seller_last_name) && (
                        <p className="text-sm text-slate-500 mb-4">
                            {product.store_name || [product.seller_first_name, product.seller_last_name].filter(Boolean).join(' ')}
                        </p>
                    )}
                    <div className="flex items-baseline gap-3 mb-6">
                        <span className="text-4xl font-extrabold text-slate-900">${Number(price).toFixed(2)}</span>
                        {hasDiscount && <span className="text-xl text-slate-400 line-through">${Number(product.price).toFixed(2)}</span>}
                    </div>
                                        {product.sizes && product.sizes.length > 0 && (
                                            <div className="mb-4">
                                                <h4 className="text-sm font-medium text-slate-600 mb-2">Available Sizes</h4>
                                                <div className="flex gap-2 flex-wrap">
                                                    {product.sizes.map((s, i) => (
                                                        <button
                                                            key={i}
                                                            type="button"
                                                            onClick={() => setSelectedSize(s)}
                                                            className={`px-3 py-1 border rounded text-sm font-medium ${selectedSize === s ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-800 border-slate-200'}`}>
                                                            {s}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        {product.colors && product.colors.length > 0 && (
                                            <div className="mb-4">
                                                <h4 className="text-sm font-medium text-slate-600 mb-2">Available Colors</h4>
                                                <div className="flex gap-2 flex-wrap items-center">
                                                    {product.colors.map((c, i) => (
                                                        <button
                                                            key={i}
                                                            type="button"
                                                            onClick={() => setSelectedColor(c)}
                                                            className={`inline-flex items-center gap-2 px-3 py-1 border rounded text-sm ${selectedColor === c ? 'border-blue-600 bg-blue-50' : 'border-slate-200 bg-white'}`}>
                                                            <span className="w-3 h-3 rounded-full border" style={{ background: c }} />
                                                            <span className="text-slate-800">{c}</span>
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                    <p className="text-slate-600 leading-relaxed mb-6">{product.description}</p>

                    {/* Stock Status */}
                    <div className="mb-6 p-4 bg-blue-50 rounded-xl border border-blue-200">
                        <div className="flex justify-between items-center">
                            <span className="text-slate-600 font-medium">Stock Available:</span>
                            <span className={`font-bold text-lg ${product.in_stock ? 'text-green-600' : 'text-red-600'}`}>
                                {product.in_stock ? `${product.stock_quantity} units` : 'Out of Stock'}
                            </span>
                        </div>
                    </div>

                    {/* Back-in-Stock Subscription */}
                    <BackInStockSubscriber 
                      productId={product.id} 
                      inStock={product.in_stock} 
                      productName={product.name} 
                    />

                    {/* Product Details */}
                    {(product.sku || product.weight || product.dimensions_length || detailEntries.length > 0) && (
                        <div className="mb-6 p-4 bg-slate-50 rounded-xl border border-slate-200">
                            <h3 className="font-bold text-slate-900 mb-3">Product Details</h3>
                            <div className="space-y-2 text-sm">
                                {product.sku && <div className="flex justify-between"><span className="text-slate-600">SKU:</span><span className="font-medium text-slate-900">{product.sku}</span></div>}
                                {product.weight && <div className="flex justify-between"><span className="text-slate-600">Weight:</span><span className="font-medium text-slate-900">{product.weight} kg</span></div>}
                                {product.dimensions_length && <div className="flex justify-between"><span className="text-slate-600">Dimensions:</span><span className="font-medium text-slate-900">{product.dimensions_length} × {product.dimensions_width} × {product.dimensions_height} cm</span></div>}
                                {detailEntries.map(([key, value]) => (
                                    <div key={key} className="flex justify-between gap-4">
                                        <span className="text-slate-600">{formatDetailLabel(key)}:</span>
                                        <span className="font-medium text-slate-900 text-right">{formatDetailValue(value)}</span>
                                    </div>
                                ))}
                                {product.status && <div className="flex justify-between"><span className="text-slate-600">Status:</span><span className="font-medium capitalize text-slate-900">{product.status}</span></div>}
                            </div>
                        </div>
                    )}
                    
                    <div className="flex gap-3 items-center mb-4">
                        <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden">
                            <button onClick={() => setQuantity(q => Math.max(1, q - 1))} className="px-3 py-2.5 font-bold border-r border-slate-200">−</button>
                            <span className="px-4 py-2.5 text-sm font-semibold w-12 text-center">{quantity}</span>
                            <button onClick={() => setQuantity(q => q + 1)} className="px-3 py-2.5 font-bold border-l border-slate-200">+</button>
                        </div>
                        <button onClick={handleAddToCart} disabled={adding || product.in_stock === false} className={`flex-1 font-bold py-3 rounded-xl transition-all text-sm ${added ? 'bg-green-500 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white disabled:bg-slate-300'}`}>
                            {added ? '✓ Added!' : adding ? 'Adding...' : '🛒 Add to Cart'}
                        </button>
                    </div>
                </div>
            </div>

            {/* Additional Information */}
            <div className="mt-16 grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Description */}
                <div className="p-6 bg-white rounded-xl border border-slate-200">
                    <h2 className="text-xl font-bold text-slate-900 mb-4">📋 Description</h2>
                    <p className="text-slate-600 leading-relaxed">{product.description || product.short_description}</p>
                </div>

                {/* Key Information */}
                <div className="p-6 bg-white rounded-xl border border-slate-200">
                    <h2 className="text-xl font-bold text-slate-900 mb-4">ℹ️ Key Information</h2>
                    <div className="space-y-3 text-sm">
                        <div className="flex justify-between pb-3 border-b border-slate-100">
                            <span className="text-slate-600">Price:</span>
                            <span className="font-bold text-slate-900">${Number(price).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between pb-3 border-b border-slate-100">
                            <span className="text-slate-600">Category:</span>
                            <span className="font-bold text-slate-900">{product.category_name || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between pb-3 border-b border-slate-100">
                            <span className="text-slate-600">Stock:</span>
                            <span className={`font-bold ${product.in_stock ? 'text-green-600' : 'text-red-600'}`}>
                                {product.in_stock ? `${product.stock_quantity} available` : 'Out of Stock'}
                            </span>
                        </div>
                        <div className="flex justify-between pb-3 border-b border-slate-100">
                            <span className="text-slate-600">SKU:</span>
                            <span className="font-bold text-slate-900">{product.sku || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between pb-3 border-b border-slate-100">
                            <span className="text-slate-600">Status:</span>
                            <span className="font-bold capitalize text-slate-900">{product.status || 'Published'}</span>
                        </div>
                        {product.sale_price && (
                            <div className="flex justify-between pt-2">
                                <span className="text-slate-600">Original Price:</span>
                                <span className="font-bold line-through text-slate-600">${Number(product.price).toFixed(2)}</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Specifications */}
            {(product.weight || product.dimensions_length) && (
                <div className="mt-8 p-6 bg-white rounded-xl border border-slate-200">
                    <h2 className="text-xl font-bold text-slate-900 mb-4">📏 Specifications</h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {product.weight && (
                            <div className="p-4 bg-slate-50 rounded-lg text-center">
                                <p className="text-slate-600 text-sm mb-2">Weight</p>
                                <p className="font-bold text-slate-900">{product.weight} kg</p>
                            </div>
                        )}
                        {product.dimensions_length && (
                            <div className="p-4 bg-slate-50 rounded-lg text-center">
                                <p className="text-slate-600 text-sm mb-2">Length</p>
                                <p className="font-bold text-slate-900">{product.dimensions_length} cm</p>
                            </div>
                        )}
                        {product.dimensions_width && (
                            <div className="p-4 bg-slate-50 rounded-lg text-center">
                                <p className="text-slate-600 text-sm mb-2">Width</p>
                                <p className="font-bold text-slate-900">{product.dimensions_width} cm</p>
                            </div>
                        )}
                        {product.dimensions_height && (
                            <div className="p-4 bg-slate-50 rounded-lg text-center">
                                <p className="text-slate-600 text-sm mb-2">Height</p>
                                <p className="font-bold text-slate-900">{product.dimensions_height} cm</p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Product Reviews */}
            <ProductReviews productId={params.id} />
        </div>
    );
}
