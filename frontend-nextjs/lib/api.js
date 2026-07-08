const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

function getToken() {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('auth_token');
}

function clearAuthOnExpire() {
    if (typeof window === 'undefined') return;
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    // Redirect to login
    window.location.href = '/login';
}

async function apiFetch(endpoint, options = {}) {
    const token = getToken();
    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
    };

    console.log(`📡 API Request: ${options.method || 'GET'} ${endpoint}`);
    console.log(`   Headers:`, headers);
    if (options.body) console.log(`   Body:`, options.body);

    try {
        const res = await fetch(`${API_URL}${endpoint}`, {
            ...options,
            headers,
            credentials: 'include',
        });

        console.log(`📥 API Response Status: ${res.status}`);
        
        // Handle token expiration (401)
        if (res.status === 401) {
            console.warn('⚠️ Token expired or invalid. Clearing auth and redirecting to login.');
            clearAuthOnExpire();
            throw new Error('Token expired. Please login again.');
        }
        
        let data;
        try {
            data = await res.json();
        } catch (parseErr) {
            console.error('❌ JSON Parse Error:', parseErr.message);
            console.error('   Response:', await res.text());
            throw new Error(`Failed to parse response: ${parseErr.message}`);
        }
        
        if (!res.ok) {
            throw new Error(data.message || 'API error');
        }
        return data;
    } catch (error) {
        console.error('❌ API Fetch Error:', error.message);
        throw error;
    }
}

// ─── Auth ────────────────────────────────────────────────────────────────────
export const authAPI = {
    register: (body) =>
        apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(body) }),

    login: (body) =>
        apiFetch('/auth/login', { method: 'POST', body: JSON.stringify(body) }),

    logout: () => apiFetch('/auth/logout', { method: 'POST' }),

    getProfile: () => apiFetch('/auth/profile'),

    updateProfile: (body) =>
        apiFetch('/auth/profile', { method: 'PUT', body: JSON.stringify(body) }),

    changePassword: (body) =>
        apiFetch('/auth/change-password', { method: 'PUT', body: JSON.stringify(body) }),
};

// ─── Products ────────────────────────────────────────────────────────────────
export const productsAPI = {
    getAll: (params = {}) => {
        const qs = Object.keys(params).length
            ? '?' + new URLSearchParams(params).toString()
            : '';
        return apiFetch(`/products${qs}`);
    },

    getFeatured: (limit = 8) => apiFetch(`/products/featured?limit=${limit}`),

    getById: (id) => apiFetch(`/products/${id}`),

    getCategories: () => apiFetch('/products/categories/list'),
    getCategorySpec: (id) => apiFetch(`/products/categories/${id}/spec`),

    // Reviews
    getReviews: (productId, page = 1, limit = 10) =>
        apiFetch(`/products/${productId}/reviews?page=${page}&limit=${limit}`),

    addReview: (productId, body) =>
        apiFetch(`/products/${productId}/reviews`, {
            method: 'POST',
            body: JSON.stringify(body),
        }),

    updateReview: (productId, reviewId, body) =>
        apiFetch(`/products/${productId}/reviews/${reviewId}`, {
            method: 'PUT',
            body: JSON.stringify(body),
        }),

    deleteReview: (productId, reviewId) =>
        apiFetch(`/products/${productId}/reviews/${reviewId}`, {
            method: 'DELETE',
        }),
};

// ─── Cart ────────────────────────────────────────────────────────────────────
export const cartAPI = {
    getCart: () => apiFetch('/cart'),

    addItem: (productId, quantity) =>
        apiFetch('/cart/add', {
            method: 'POST',
            body: JSON.stringify({ productId, quantity }),
        }),

    updateItem: (cartItemId, quantity) =>
        apiFetch('/cart/update', {
            method: 'PUT',
            body: JSON.stringify({ cartItemId, quantity }),
        }),

    removeItem: (cartItemId) =>
        apiFetch(`/cart/remove/${cartItemId}`, { method: 'DELETE' }),

    clearCart: () => apiFetch('/cart/clear', { method: 'DELETE' }),
};

// ─── Orders ──────────────────────────────────────────────────────────────────
export const ordersAPI = {
    getAll: (params = {}) => {
        const qs = Object.keys(params).length
            ? '?' + new URLSearchParams(params).toString()
            : '';
        return apiFetch(`/orders${qs}`);
    },

    getById: (id) => apiFetch(`/orders/${id}`),

    create: (body) =>
        apiFetch('/orders', { method: 'POST', body: JSON.stringify(body) }),
};

// ─── Payments ────────────────────────────────────────────────────────────────
export const paymentsAPI = {
    createIntent: (orderId) =>
        apiFetch('/payments/create-payment-intent', {
            method: 'POST',
            body: JSON.stringify({ orderId }),
        }),

    confirm: (paymentIntentId) =>
        apiFetch('/payments/confirm', {
            method: 'POST',
            body: JSON.stringify({ paymentIntentId }),
        }),
};

// ─── Wishlist ────────────────────────────────────────────────────────────────
export const wishlistAPI = {
    getAll: () => apiFetch('/wishlist'),
    add: (productId) => apiFetch('/wishlist/add', { method: 'POST', body: JSON.stringify({ productId }) }),
    remove: (productId) => apiFetch(`/wishlist/${productId}`, { method: 'DELETE' }),
    check: (productId) => apiFetch(`/wishlist/check/${productId}`),
};

// ─── Seller ───────────────────────────────────────────────────────────────────
export const sellerAPI = {
    getStats: () => apiFetch('/seller/stats'),

    // Products
    getProducts: (params = {}) => {
        const qs = Object.keys(params).length ? '?' + new URLSearchParams(params).toString() : '';
        return apiFetch(`/seller/products${qs}`);
    },
    createProduct: (body) => apiFetch('/seller/products', { method: 'POST', body: JSON.stringify(body) }),
    updateProduct: (id, body) => apiFetch(`/seller/products/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    deleteProduct: (id) => apiFetch(`/seller/products/${id}`, { method: 'DELETE' }),

    // Orders
    getOrders: (params = {}) => {
        const qs = Object.keys(params).length ? '?' + new URLSearchParams(params).toString() : '';
        return apiFetch(`/seller/orders${qs}`);
    },
    getOrderById: (id) => apiFetch(`/seller/orders/${id}`),
    updateOrderStatus: (id, status, trackingNumber) =>
        apiFetch(`/seller/orders/${id}/status`, { 
            method: 'PUT', 
            body: JSON.stringify({ status, trackingNumber }) 
        }),
};

// ─── Search ───────────────────────────────────────────────────────────────────
export const searchAPI = {
    search: (params = {}) => {
        const qs = Object.keys(params).length ? '?' + new URLSearchParams(params).toString() : '';
        return apiFetch(`/search/search${qs}`);
    },
    getCategories: () => apiFetch('/search/categories'),
};

// ─── Store Profile ─────────────────────────────────────────────────────────────
export const storeAPI = {
    getMyProfile: () => apiFetch('/stores/my-profile'),
    create: (body) => apiFetch('/stores/create', { method: 'POST', body: JSON.stringify(body) }),
    update: (body) => apiFetch('/stores/update', { method: 'PUT', body: JSON.stringify(body) }),
};

// ─── Seller Products ────────────────────────────────────────────────────────
export const sellerProductsAPI = {
    getMyProducts: (params = {}) => {
        const qs = Object.keys(params).length
            ? '?' + new URLSearchParams(params).toString()
            : '';
        return apiFetch(`/products/seller/products${qs}`);
    },

    create: (body) =>
        apiFetch('/products/seller/create', {
            method: 'POST',
            body: JSON.stringify(body),
        }),

    update: (id, body) =>
        apiFetch(`/products/seller/${id}`, {
            method: 'PUT',
            body: JSON.stringify(body),
        }),

    delete: (id) =>
        apiFetch(`/products/seller/${id}`, { method: 'DELETE' }),
};

// ─── Uploads (multipart/form-data)
export const uploadsAPI = {
    uploadImages: async (fileList = []) => {
        const token = getToken();
        const form = new FormData();
        (fileList || []).forEach(file => form.append('images', file));

        const headers = {
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        };

        const res = await fetch(`${API_URL.replace(/\/?$/, '').replace(/\/api$/,'')}/api/uploads`, {
            method: 'POST',
            body: form,
            headers,
            credentials: 'include'
        });

        let data;
        try {
            data = await res.json();
        } catch (err) {
            throw new Error('Failed to parse upload response');
        }

        if (!res.ok) throw new Error(data.message || 'Upload failed');
        return data;
    }
};
