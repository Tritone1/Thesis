'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';

export default function RegisterPage() {
    const [form, setForm] = useState({ 
        firstName: '', 
        lastName: '', 
        email: '', 
        password: '', 
        confirmPassword: '', 
        phone: '',
        userType: 'buyer' // buyer or seller
    });
    const [loading, setLoading] = useState(false);
    const { register } = useAuth();
    const router = useRouter();

    const handleChange = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // Validation
        if (!form.firstName.trim()) {
            toast.error('First name is required');
            return;
        }
        if (!form.lastName.trim()) {
            toast.error('Last name is required');
            return;
        }
        if (!form.email.trim()) {
            toast.error('Email is required');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
            toast.error('Please enter a valid email address');
            return;
        }
        if (!form.password) {
            toast.error('Password is required');
            return;
        }
        if (form.password.length < 6) {
            toast.error('Password must be at least 6 characters');
            return;
        }
        if (form.password !== form.confirmPassword) { 
            toast.error('Passwords do not match'); 
            return; 
        }
        
        setLoading(true);
        const result = await register({ 
            firstName: form.firstName, 
            lastName: form.lastName, 
            email: form.email, 
            password: form.password, 
            phone: form.phone || undefined,
            userType: form.userType
        });
        setLoading(false);
        if (result.success) {
            toast.success('Registration successful! ✓');
            if (form.userType === 'seller') router.push('/seller/setup');
            else router.push('/');
        } else {
            toast.error(result.message || 'Registration failed');
        }
    };

    return (
        <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
            <div className="w-full max-w-lg bg-white rounded-3xl shadow-xl border overflow-hidden">
                <div className="bg-slate-900 px-8 py-8 text-center text-white"><h1 className="text-2xl font-bold">Create Account</h1></div>
                <div className="px-8 py-8">
                    <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
                        {/* User Type Selection */}
                        <div className="col-span-2 mb-4">
                            <p className="text-sm font-semibold text-gray-700 mb-3">I want to register as:</p>
                            <div className="flex gap-4">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input 
                                        type="radio" 
                                        name="userType" 
                                        value="buyer" 
                                        checked={form.userType === 'buyer'}
                                        onChange={handleChange}
                                        className="w-4 h-4"
                                    />
                                    <span className="text-sm text-gray-700">🛍️ Buyer</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input 
                                        type="radio" 
                                        name="userType" 
                                        value="seller" 
                                        checked={form.userType === 'seller'}
                                        onChange={handleChange}
                                        className="w-4 h-4"
                                    />
                                    <span className="text-sm text-gray-700">🏪 Seller</span>
                                </label>
                            </div>
                        </div>

                        <input name="firstName" placeholder="First Name" required value={form.firstName} onChange={handleChange} className="border rounded-xl px-4 py-3" />
                        <input name="lastName" placeholder="Last Name" required value={form.lastName} onChange={handleChange} className="border rounded-xl px-4 py-3" />
                        <input name="email" type="email" placeholder="Email" required value={form.email} onChange={handleChange} className="col-span-2 border rounded-xl px-4 py-3" />
                        <input name="phone" type="tel" placeholder="Phone (optional)" value={form.phone} onChange={handleChange} className="col-span-2 border rounded-xl px-4 py-3" />
                        <input name="password" type="password" placeholder="Password" required value={form.password} onChange={handleChange} className="border rounded-xl px-4 py-3" />
                        <input name="confirmPassword" type="password" placeholder="Confirm" required value={form.confirmPassword} onChange={handleChange} className="border rounded-xl px-4 py-3" />
                        <button className="col-span-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl mt-4 transition">{loading ? 'Loading...' : 'Register'}</button>
                    </form>

                    {/* Info Section */}
                    <div className="mt-6 pt-4 border-t text-sm text-gray-600 space-y-2">
                        {form.userType === 'buyer' && (
                            <>
                                <p className="font-semibold text-gray-700">👤 As a Buyer, you can:</p>
                                <ul className="list-disc list-inside space-y-1 text-xs">
                                    <li>Browse all sellers' products</li>
                                    <li>Add items to cart and checkout</li>
                                    <li>Track your orders</li>
                                    <li>View product reviews</li>
                                </ul>
                            </>
                        )}
                        {form.userType === 'seller' && (
                            <>
                                <p className="font-semibold text-gray-700">🏪 As a Seller, you can:</p>
                                <ul className="list-disc list-inside space-y-1 text-xs">
                                    <li>Create and manage your products</li>
                                    <li>View orders for your products</li>
                                    <li>Track inventory and sales</li>
                                    <li>Access seller dashboard</li>
                                </ul>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
