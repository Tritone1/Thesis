'use client';

import { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext(null);

const STORAGE_KEY = 'eshop_cart';

function loadCart() {
    if (typeof window === 'undefined') return [];
    try {
        const items = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        // Filter out any corrupted items missing id or a valid price
        return items.filter(i => i.id != null && !isNaN(parseFloat(i.price)));
    } catch {
        return [];
    }
}

function saveCart(items) {
    if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    }
}

export function CartProvider({ children }) {
    const [items, setItems] = useState([]);

    // Load cart from localStorage on mount
    useEffect(() => {
        setItems(loadCart());
    }, []);

    const addItem = (product, quantity = 1, options = {}) => {
        // options: { size, color }
        const size = options.size || options.selectedSize || product.selectedSize || null;
        const color = options.color || options.selectedColor || product.selectedColor || null;
        const image = product.image_url || product.primary_image || product.image || (product.images && product.images[0] && (product.images[0].image_url || product.images[0])) || null;

        setItems(prev => {
            // Match existing by product id + variant
            const existing = prev.find(i => i.id === product.id && (i.size || null) === (size || null) && (i.color || null) === (color || null));
            let updated;
            if (existing) {
                updated = prev.map(i =>
                    i.id === existing.id && (i.size || null) === (size || null) && (i.color || null) === (color || null)
                        ? { ...i, quantity: i.quantity + quantity }
                        : i
                );
            } else {
                updated = [...prev, {
                    id: product.id,
                    name: product.name,
                    price: product.sale_price ?? product.price,
                    image,
                    slug: product.slug,
                    quantity,
                    size,
                    color,
                }];
            }
            saveCart(updated);
            return updated;
        });
    };

    const updateItem = (productId, quantity, options = {}) => {
        if (quantity <= 0) {
            removeItem(productId, options);
            return;
        }
        setItems(prev => {
            const updated = prev.map(i => {
                const match = i.id === productId && (options.size ? i.size === options.size : true) && (options.color ? i.color === options.color : true);
                return match ? { ...i, quantity } : i;
            });
            saveCart(updated);
            return updated;
        });
    };

    const removeItem = (productId, options = {}) => {
        setItems(prev => {
            const updated = prev.filter(i => !(i.id === productId && (options.size ? i.size === options.size : true) && (options.color ? i.color === options.color : true)));
            saveCart(updated);
            return updated;
        });
    };

    const clearCart = () => {
        setItems([]);
        saveCart([]);
    };

    const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

    return (
        <CartContext.Provider
            value={{ items, itemCount, subtotal, addItem, updateItem, removeItem, clearCart }}
        >
            {children}
        </CartContext.Provider>
    );
}

export function useCart() {
    const ctx = useContext(CartContext);
    if (!ctx) throw new Error('useCart must be used within CartProvider');
    return ctx;
}
