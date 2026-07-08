'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useAuth } from '../context/AuthContext';
import { useComparison } from '../context/ComparisonContext';
import { useRouter } from 'next/navigation';

export default function ProductCard({ product }) {
    const { addItem } = useCart();
    const { addToWishlist, removeFromWishlist, wishlistItems } = useWishlist();
    const { user } = useAuth();
    const { toggleComparison, isInComparison } = useComparison();
    const router = useRouter();
    const [isInWishlist, setIsInWishlist] = useState(false);
    const [isInComp, setIsInComp] = useState(false);
    const [loading, setLoading] = useState(false);

    const effectivePrice = product.salePrice ?? product.price;
    const hasDiscount = product.salePrice && product.salePrice < product.price;
    const backendOrigin = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api').replace(/\/api\/?$/, '');
    const rawImage =
        product.primary_image ||
        product.image_url ||
        product.product_image ||
        product.image ||
        (Array.isArray(product.images) && product.images.length > 0
            ? (product.images[0]?.image_url || product.images[0]?.url || product.images[0])
            : null);
    const productImage = typeof rawImage === 'string' && rawImage.startsWith('/uploads/')
        ? `${backendOrigin}${rawImage}`
        : rawImage;
    const productTitle = product.name || 'Product';
    const sellerName = [product.seller_first_name, product.seller_last_name].filter(Boolean).join(' ');
    const productStoreName = product.store_name || product.storeName || sellerName;

    // Check if product is in wishlist
    useEffect(() => {
        const inWishlist = wishlistItems?.some(item => item.product_id === product.id);
        setIsInWishlist(!!inWishlist);
    }, [wishlistItems, product.id]);

    // Check if product is in comparison
    useEffect(() => {
        setIsInComp(isInComparison(product.id));
    }, [product.id, isInComparison]);

    const handleAddToCart = (e) => {
        e.preventDefault();
        e.stopPropagation();
        addItem(product, 1);
    };

    const handleWishlistToggle = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        // Check if user is logged in
        if (!user?.id) {
            alert('Please log in to add items to your wishlist');
            router.push('/login');
            return;
        }

        setLoading(true);
        try {
            if (isInWishlist) {
                await removeFromWishlist(product.id);
                setIsInWishlist(false);
            } else {
                await addToWishlist(product.id);
                setIsInWishlist(true);
            }
        } catch (err) {
            console.error('Wishlist error:', err);
            alert('Failed to update wishlist. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleAddToComparison = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const added = toggleComparison(product.id);
        if (added) {
            alert('Product added to comparison');
        } else if (isInComp) {
            alert('Product is already in comparison');
        } else {
            alert('Maximum 4 products can be compared');
        }
    };

    return (
        <Link href={`/products/${product.id}`} className="group block">
            <div className="bg-white rounded-lg shadow hover:shadow-lg transition-all duration-300 overflow-hidden border border-gray-200">
                <div className="relative bg-gray-100 h-48 overflow-hidden">
                    {productImage ? (
                        <img src={productImage} alt={productTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-300 font-bold">No Image</div>
                    )}
                    {hasDiscount && <span className="absolute top-3 left-3 bg-red-600 text-white text-xs font-bold px-3 py-1 rounded">SALE</span>}
                    
                    {/* Wishlist Heart Button */}
                    <button
                        onClick={handleWishlistToggle}
                        disabled={loading}
                        title={user?.id ? (isInWishlist ? 'Remove from wishlist' : 'Add to wishlist') : 'Login to add to wishlist'}
                        className="absolute top-3 right-3 bg-white hover:bg-gray-100 transition-all p-2 rounded-full shadow hover:shadow-md disabled:opacity-50"
                    >
                        <span className={`text-lg transition-all block ${isInWishlist ? '♥' : '♡'}`}>
                            {isInWishlist ? '♥' : '♡'}
                        </span>
                    </button>

                    {product.in_stock === false && <div className="absolute inset-0 bg-black/50 flex items-center justify-center"><span className="bg-white text-gray-900 text-xs font-semibold px-3 py-1 rounded">Out of Stock</span></div>}
                </div>

                <div className="p-4">
                    <h3 className="text-xs text-blue-600 font-bold uppercase tracking-wide mb-2 line-clamp-2 group-hover:text-blue-700 transition-colors">{productTitle}</h3>
                    {productStoreName && (
                        <p className="text-sm text-gray-700 leading-snug line-clamp-2 mb-2">{productStoreName}</p>
                    )}

                    {product.average_rating !== undefined && (
                        <div className="flex items-center gap-1 mb-2">
                            <span className="text-yellow-500 text-xs font-bold">★</span>
                            <span className="text-xs text-gray-700 font-semibold">{Number(product.average_rating).toFixed(1)}</span>
                            {product.review_count !== undefined && <span className="text-xs text-gray-500">({product.review_count})</span>}
                        </div>
                    )}

                    <div className="flex items-center justify-between mt-4">
                        <div>
                            <span className="text-lg font-bold text-gray-900">${Number(effectivePrice).toFixed(2)}</span>
                            {hasDiscount && <span className="ml-2 text-sm text-gray-500 line-through">${Number(product.price).toFixed(2)}</span>}
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={handleAddToComparison}
                                title={isInComp ? "Remove from comparison" : "Add to comparison"}
                                className={`text-xs font-bold px-2 py-2 rounded transition-colors ${
                                    isInComp 
                                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white' 
                                        : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                                }`}
                            >
                                ⚖
                            </button>
                            <button
                                onClick={handleAddToCart}
                                disabled={product.in_stock === false}
                                className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white text-xs font-bold px-3 py-2 rounded transition-colors"
                            >Add</button>
                        </div>
                    </div>
                </div>
            </div>
        </Link>
    );
}
