'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { productsAPI } from '../../lib/api';
import ProductCard from '../../components/ProductCard';
import ComparisonSelector from '../../components/ComparisonSelector';

function ProductsContent() {
    const searchParams = useSearchParams();
    const sellerFilter = searchParams.get('seller') || '';
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('');
    const [sortBy, setSortBy] = useState('created_at');
    const [sortOrder, setSortOrder] = useState('desc');
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState(null);

    const fetchProducts = useCallback(async () => {
        setLoading(true);
        try {
            const params = { page, search, category, sortBy, sortOrder, limit: 12 };
            if (sellerFilter) params.seller = sellerFilter;
            const res = await productsAPI.getAll(params);
            setProducts(res.data?.products || []);
            setPagination(res.data?.pagination || null);
        } catch {
            setProducts([]);
        } finally {
            setLoading(false);
        }
    }, [page, search, category, sortBy, sortOrder, sellerFilter]);

    useEffect(() => {
        productsAPI.getCategories()
            .then(res => setCategories(res.data?.categories || []))
            .catch(() => { });
    }, []);

    useEffect(() => {
        fetchProducts();
    }, [fetchProducts]);

    const handleSearch = (e) => {
        e.preventDefault();
        setPage(1);
        fetchProducts();
    };

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <ComparisonSelector products={products} />
            <div className="mb-8">
                <h1 className="text-3xl font-extrabold text-slate-900">{sellerFilter ? 'My Store' : 'All Products'}</h1>
                <p className="text-slate-500 mt-1">{sellerFilter ? 'Your published product listings' : 'Browse our full catalogue of quality items'}</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 mb-8">
                <form onSubmit={handleSearch} className="flex flex-wrap gap-4">
                    <div className="flex-1 min-w-[200px]">
                        <input type="text" placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <select value={category} onChange={e => { setCategory(e.target.value); setPage(1); }} className="border border-slate-200 rounded-xl px-4 py-2.5 text-sm">
                        <option value="">All Categories</option>
                        {categories.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}
                    </select>
                    <select
                        value={`${sortBy}-${sortOrder}`}
                        onChange={e => {
                            const [by, order] = e.target.value.split('-');
                            setSortBy(by); setSortOrder(order); setPage(1);
                        }}
                        className="border border-slate-200 rounded-xl px-4 py-2.5 text-sm"
                    >
                        <option value="created_at-desc">Newest First</option>
                        <option value="created_at-asc">Oldest First</option>
                        <option value="price-asc">Price: Low → High</option>
                        <option value="price-desc">Price: High → Low</option>
                        <option value="name-asc">Name A–Z</option>
                    </select>
                    <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors">🔍 Search</button>
                </form>
            </div>

            {loading ? (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {Array.from({ length: 12 }).map((_, i) => <div key={i} className="bg-white rounded-2xl h-72 animate-pulse" />)}
                </div>
            ) : products.length > 0 ? (
                <>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                        {products.map(p => <ProductCard key={p.id} product={p} />)}
                    </div>
                    {pagination && pagination.totalPages > 1 && (
                        <div className="flex items-center justify-center gap-2 mt-12">
                            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={!pagination.hasPrevPage} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium disabled:opacity-40">← Prev</button>
                            <span className="px-4 py-2 text-sm text-slate-600">Page {pagination.page} of {pagination.totalPages}</span>
                            <button onClick={() => setPage(p => p + 1)} disabled={!pagination.hasNextPage} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium disabled:opacity-40">Next →</button>
                        </div>
                    )}
                </>
            ) : (
                <div className="text-center py-24 text-slate-400"><p className="text-6xl mb-4">🔍</p><p className="text-lg font-semibold">No products found</p></div>
            )}
        </div>
    );
}

export default function ProductsPage() {
    return (
        <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-24 text-center text-slate-400">Loading products...</div>}>
            <ProductsContent />
        </Suspense>
    );
}
