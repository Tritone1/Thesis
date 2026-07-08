'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { productsAPI } from '../lib/api';
import ProductCard from '../components/ProductCard';
import CategoryBar from '../components/CategoryBar';
import FeaturedProducts from '../components/FeaturedProducts';
import HeroFeatured from '../components/HeroFeatured';

export default function HomePage() {
    const [featuredProducts, setFeaturedProducts] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        productsAPI.getFeatured(8)
            .then(res => setFeaturedProducts(res.data?.products || []))
            .catch(() => setFeaturedProducts([]))
            .finally(() => setLoading(false));
    }, []);

    return (
        <div>
            {/* Hero Section */}
            <section className="relative bg-white border-b border-gray-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                        <div>
                            <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-full px-4 py-2 text-blue-700 text-sm font-semibold mb-6">
                                Free Shipping on Orders Over $50
                            </div>
                            <h1 className="text-5xl lg:text-6xl font-bold text-gray-900 leading-tight mb-6">
                                Discover Amazing Products
                            </h1>
                            <p className="text-lg text-gray-600 mb-8 leading-relaxed">
                                Your one-stop destination for quality electronics, fashion, home goods and more. Unbeatable prices delivered to your door.
                            </p>
                            <div className="flex flex-wrap gap-4">
                                <Link href="/products" className="bg-gray-900 hover:bg-gray-800 text-white font-bold px-8 py-3 rounded transition-colors">
                                    Shop Now
                                </Link>
                                <Link href="/search" className="bg-gray-200 hover:bg-gray-300 text-gray-900 font-bold px-8 py-3 rounded transition-colors">
                                    Search Products
                                </Link>
                            </div>
                        </div>
                        <HeroFeatured limit={1} />
                    </div>
                </div>
            </section>

            {/* Features Section */}
            <section className="py-16 bg-gray-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <h2 className="text-3xl font-bold text-gray-900 mb-12 text-center">Why Shop With Us</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        <div className="bg-white p-8 rounded-lg border border-gray-200">
                            <div className="text-4xl font-bold text-gray-900 mb-4">✓</div>
                            <h3 className="text-lg font-bold text-gray-900 mb-2">Fast & Free Shipping</h3>
                            <p className="text-gray-600 text-sm">Free shipping on all orders above $50. Get your products in 2–5 business days.</p>
                        </div>
                        <div className="bg-white p-8 rounded-lg border border-gray-200">
                            <div className="text-4xl font-bold text-gray-900 mb-4">◆</div>
                            <h3 className="text-lg font-bold text-gray-900 mb-2">Secure Payments</h3>
                            <p className="text-gray-600 text-sm">Bank-level encryption with Stripe. Your payment data is always protected.</p>
                        </div>
                        <div className="bg-white p-8 rounded-lg border border-gray-200">
                            <div className="text-4xl font-bold text-gray-900 mb-4">↻</div>
                            <h3 className="text-lg font-bold text-gray-900 mb-2">30-Day Easy Returns</h3>
                            <p className="text-gray-600 text-sm">Not satisfied? Return any item within 30 days for a full refund.</p>
                        </div>
                    </div>
                </div>
            </section>

            <CategoryBar />

            <FeaturedProducts />

            {/* Subscription Banner */}
            <section className="py-16 bg-gradient-to-r from-indigo-600 to-purple-600">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
                        <div className="text-center lg:text-left">
                            <div className="inline-flex items-center gap-2 bg-white/20 rounded-full px-4 py-1.5 text-white text-sm font-semibold mb-4">
                                ⭐ Premium Membership
                            </div>
                            <h2 className="text-3xl lg:text-4xl font-bold text-white mb-3">
                                Unlock Exclusive Benefits
                            </h2>
                            <p className="text-indigo-100 text-lg max-w-xl">
                                Free shipping on every order, early access to sales, priority support and member-only discounts — all with a subscription plan.
                            </p>
                            <ul className="mt-4 flex flex-wrap gap-4 text-white text-sm">
                                <li className="flex items-center gap-2">✓ Free unlimited shipping</li>
                                <li className="flex items-center gap-2">✓ Exclusive member discounts</li>
                                <li className="flex items-center gap-2">✓ Early sale access</li>
                                <li className="flex items-center gap-2">✓ Priority customer support</li>
                            </ul>
                        </div>
                        <div className="flex-shrink-0 text-center">
                            <p className="text-indigo-100 text-sm mb-4">Plans starting from</p>
                            <p className="text-5xl font-bold text-white mb-1">$9.99<span className="text-2xl font-normal">/mo</span></p>
                            <Link
                                href="/subscriptions"
                                className="mt-4 inline-block bg-white text-indigo-600 font-bold px-8 py-3 rounded-lg hover:bg-indigo-50 transition-colors shadow-lg"
                            >
                                View Plans →
                            </Link>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
