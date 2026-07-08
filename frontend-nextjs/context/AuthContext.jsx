'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const storedToken = localStorage.getItem('auth_token');
        const storedUser = localStorage.getItem('auth_user');
        if (storedToken && storedUser) {
            setToken(storedToken);
            setUser(JSON.parse(storedUser));
        }
        setLoading(false);
    }, []);

    const login = async (email, password) => {
        try {
            const res = await authAPI.login({ email, password });
            if (res.success) {
                const { token: t, user: u } = res.data;
                setToken(t);
                setUser(u);
                localStorage.setItem('auth_token', t);
                localStorage.setItem('auth_user', JSON.stringify(u));
                return { success: true };
            }
            return { success: false, message: res.message };
        } catch (err) {
            return { success: false, message: err.message || 'Login failed' };
        }
    };

    const register = async (data) => {
        try {
            const res = await authAPI.register(data);
            if (res.success) {
                const { token: t, user: u } = res.data;
                setToken(t);
                setUser(u);
                localStorage.setItem('auth_token', t);
                localStorage.setItem('auth_user', JSON.stringify(u));
                return { success: true };
            }
            return { success: false, message: res.message };
        } catch (err) {
            return { success: false, message: err.message || 'Registration failed' };
        }
    };

    const logout = useCallback(() => {
        authAPI.logout().catch(() => { });
        setUser(null);
        setToken(null);
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
    }, []);

    // Handle token expiration globally
    const handleTokenExpired = useCallback(() => {
        console.warn('🔐 Token expired. Logging out.');
        logout();
    }, [logout]);

    return (
        <AuthContext.Provider value={{ user, token, loading, login, register, logout, handleTokenExpired, isAuthenticated: !!user }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
    return ctx;
}
