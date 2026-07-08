'use client';

import { createContext, useContext, useState, useEffect } from 'react';

const ComparisonContext = createContext();

export function ComparisonProvider({ children }) {
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [mounted, setMounted] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('comparisonProducts');
    if (stored) {
      try {
        setSelectedProducts(JSON.parse(stored));
      } catch (e) {
        console.error('Error loading comparison:', e);
      }
    }
    setMounted(true);
  }, []);

  // Save to localStorage whenever selectedProducts changes
  useEffect(() => {
    if (mounted) {
      localStorage.setItem('comparisonProducts', JSON.stringify(selectedProducts));
      // Dispatch custom event to notify other components
      window.dispatchEvent(new CustomEvent('comparisonUpdated', { detail: selectedProducts }));
    }
  }, [selectedProducts, mounted]);

  const addToComparison = (productId) => {
    setSelectedProducts(prev => {
      if (!prev.includes(productId)) {
        if (prev.length < 4) {
          return [...prev, productId];
        } else {
          return prev;
        }
      }
      return prev;
    });
  };

  const removeFromComparison = (productId) => {
    setSelectedProducts(prev => prev.filter(id => id !== productId));
  };

  const clearComparison = () => {
    setSelectedProducts([]);
  };

  const toggleComparison = (productId) => {
    if (selectedProducts.includes(productId)) {
      removeFromComparison(productId);
      return false;
    } else if (selectedProducts.length < 4) {
      addToComparison(productId);
      return true;
    }
    return false;
  };

  return (
    <ComparisonContext.Provider value={{
      selectedProducts,
      addToComparison,
      removeFromComparison,
      clearComparison,
      toggleComparison,
      isInComparison: (productId) => selectedProducts.includes(productId),
      count: selectedProducts.length
    }}>
      {children}
    </ComparisonContext.Provider>
  );
}

export function useComparison() {
  const context = useContext(ComparisonContext);
  if (!context) {
    throw new Error('useComparison must be used within ComparisonProvider');
  }
  return context;
}
