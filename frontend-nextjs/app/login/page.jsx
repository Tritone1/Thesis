'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';

export default function LoginPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();
    const router = useRouter();

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // Validation
        if (!email.trim()) {
            toast.error('Email is required');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            toast.error('Please enter a valid email address');
            return;
        }
        if (!password) {
            toast.error('Password is required');
            return;
        }
        if (password.length < 6) {
            toast.error('Password must be at least 6 characters');
            return;
        }
        
        setLoading(true);
        const result = await login(email, password);
        setLoading(false);
        if (result.success) {
            toast.success('Login successful! ✓');
            router.push('/');
        } else {
            toast.error(result.message || 'Login failed');
        }
    };

    return (
        <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
            <div className="w-full max-w-md">
                <div className="bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden">
                    <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-8 py-8 text-center text-white">
                        <h1 className="text-2xl font-extrabold">Welcome Back</h1>
                        <p className="text-blue-100 text-sm mt-1">Sign in to your account</p>
                    </div>
                    <div className="px-8 py-8">
                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div><label className="block text-sm font-semibold mb-1.5">Email</label><input type="email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full border rounded-xl px-4 py-3" /></div>
                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label className="block text-sm font-semibold">Password</label>
                                    <Link href="/forgot-password" className="text-xs text-blue-600 hover:text-blue-700 font-semibold">
                                        Forgot?
                                    </Link>
                                </div>
                                <input type="password" required value={password} onChange={e => setPassword(e.target.value)} className="w-full border rounded-xl px-4 py-3" />
                            </div>
                            <button disabled={loading} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-colors">{loading ? 'Signing in...' : 'Sign In'}</button>
                        </form>
                        <div className="mt-6 text-center text-sm text-slate-500">Don't have an account? <Link href="/register" className="text-blue-600 font-semibold">Create one</Link></div>
                    </div>
                </div>
            </div>
        </div>
    );
}
