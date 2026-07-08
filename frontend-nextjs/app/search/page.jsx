'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import ProductCard from '@/components/ProductCard';
import ComparisonSelector from '@/components/ComparisonSelector';

function SearchContent() {
  const searchParams = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || 0);
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || 10000);
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(1);
  
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState(null);

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch('/api/search/categories');
        const data = await res.json();
        if (data.success) {
          setCategories(data.data);
        }
      } catch (err) {
        console.error('Failed to load categories:', err);
      }
    };
    fetchCategories();
  }, []);

  // Fetch products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams({
          q: searchQuery,
          category,
          minPrice,
          maxPrice,
          sort,
          page,
          limit: 12
        });
        
        const res = await fetch(`/api/search/search?${params}`);
        const data = await res.json();
        
        if (data.success) {
          setProducts(Array.isArray(data.data?.data) ? data.data.data : []);
          setPagination(data.data?.pagination || null);
          setError('');
        } else {
          setProducts([]);
          setPagination(null);
          setError(data.message || 'Failed to load products');
        }
      } catch (err) {
        setProducts([]);
        setPagination(null);
        setError('Error loading products');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [searchQuery, category, minPrice, maxPrice, sort, page]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    // Update URL
    const params = new URLSearchParams({ q: searchQuery });
    window.history.pushState({}, '', `/search?${params}`);
  };

  const handleFilterChange = () => {
    setPage(1);
  };

  return (
    <div className="min-h-screen bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 py-8">
        
        {/* Search Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-4">Search Products</h1>
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products..."
              className="flex-1 px-4 py-2 bg-gray-800 text-white border border-gray-700 rounded-lg focus:outline-none focus:border-green-500"
            />
            <button
              type="submit"
              className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition"
            >
              Search
            </button>
          </form>
        </div>

        {/* Filters and Results */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          
          {/* Sidebar Filters */}
          <div className="bg-gray-800 p-6 rounded-lg h-fit">
            <h2 className="text-xl font-bold text-white mb-4">Filters</h2>

            {/* Category Filter */}
            <div className="mb-6">
              <h3 className="text-white font-semibold mb-2">Category</h3>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  handleFilterChange();
                }}
                className="w-full px-3 py-2 bg-gray-700 text-white border border-gray-600 rounded-lg focus:outline-none focus:border-green-500"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name} ({cat.product_count})
                  </option>
                ))}
              </select>
            </div>

            {/* Price Filter */}
            <div className="mb-6">
              <h3 className="text-white font-semibold mb-2">Price Range</h3>
              <div className="space-y-2">
                <div>
                  <label className="text-gray-400 text-sm">Min: ${minPrice}</label>
                  <input
                    type="range"
                    min="0"
                    max="10000"
                    value={minPrice}
                    onChange={(e) => {
                      setMinPrice(e.target.value);
                      handleFilterChange();
                    }}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="text-gray-400 text-sm">Max: ${maxPrice}</label>
                  <input
                    type="range"
                    min="0"
                    max="10000"
                    value={maxPrice}
                    onChange={(e) => {
                      setMaxPrice(e.target.value);
                      handleFilterChange();
                    }}
                    className="w-full"
                  />
                </div>
              </div>
            </div>

            {/* Sort Filter */}
            <div className="mb-6">
              <h3 className="text-white font-semibold mb-2">Sort By</h3>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  handleFilterChange();
                }}
                className="w-full px-3 py-2 bg-gray-700 text-white border border-gray-600 rounded-lg focus:outline-none focus:border-green-500"
              >
                <option value="newest">Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name">Name: A to Z</option>
                <option value="popular">Most Popular</option>
              </select>
            </div>
          </div>

          {/* Products Grid */}
          <div className="md:col-span-3">
            {error && (
              <div className="bg-red-900 text-red-100 p-4 rounded-lg mb-4">
                {error}
              </div>
            )}

            {loading ? (
              <div className="flex justify-center items-center h-96">
                <div className="text-gray-400">Loading products...</div>
              </div>
            ) : !products || !Array.isArray(products) || products.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-400 text-lg">No products found</p>
              </div>
            ) : (
              <>
                <ComparisonSelector products={products} />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {products.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {/* Pagination */}
                {pagination && pagination.pages > 1 && (
                  <div className="mt-8 flex justify-center gap-2">
                    {page > 1 && (
                      <button
                        onClick={() => setPage(page - 1)}
                        className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition"
                      >
                        Previous
                      </button>
                    )}
                    {Array.from({ length: pagination.pages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        onClick={() => setPage(p)}
                        className={`px-4 py-2 rounded-lg transition ${
                          page === p
                            ? 'bg-green-600 text-white'
                            : 'bg-gray-800 text-white hover:bg-gray-700'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                    {page < pagination.pages && (
                      <button
                        onClick={() => setPage(page + 1)}
                        className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition"
                      >
                        Next
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-gray-400 text-lg">Loading search...</div>
      </div>
    }>
      <SearchContent />
    </Suspense>
  );
}
