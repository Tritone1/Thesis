'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';

export default function CategoryBar() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const scrollContainerRef = useRef(null);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch('/api/search/categories');
        const data = await res.json();
        if (data.success) {
          setCategories(data.data.slice(0, 8)); // Show first 8 categories
        }
      } catch (err) {
        console.error('Failed to load categories:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
  }, []);

  // Add mouse wheel scrolling
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const handleWheel = (e) => {
      e.preventDefault();
      container.scrollLeft += e.deltaY;
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, []);

  if (loading || categories.length === 0) {
    return null;
  }

  return (
    <div className="bg-gray-800 border-b border-gray-700">
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div 
          ref={scrollContainerRef}
          className="flex items-center gap-4 overflow-x-auto pb-2 scroll-smooth"
          style={{ scrollBehavior: 'smooth' }}
        >
          <Link 
            href="/products"
            className="px-4 py-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition whitespace-nowrap flex-shrink-0"
          >
            All Products
          </Link>
          
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/search?category=${category.slug}`}
              className="px-4 py-2 text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition whitespace-nowrap flex-shrink-0"
            >
              {category.name}
            </Link>
          ))}

          <Link 
            href="/search"
            className="px-4 py-2 text-green-400 hover:text-green-300 rounded-lg transition whitespace-nowrap flex-shrink-0 ml-auto"
          >
            View All →
          </Link>
        </div>
      </div>
    </div>
  );
}
