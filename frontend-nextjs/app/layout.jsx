'use client';

import './globals.css';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { WishlistProvider } from '../context/WishlistContext';
import { ComparisonProvider } from '../context/ComparisonContext';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import ErrorBoundary from '../components/ErrorBoundary';

export default function RootLayout({ children }) {
    return (
        <html lang="en">
            <body className="bg-slate-50 min-h-screen flex flex-col">
                <Toaster position="top-right" />
                <ErrorBoundary>
                    <AuthProvider>
                        <CartProvider>
                            <WishlistProvider>
                                <ComparisonProvider>
                                    <Navbar />
                                    <main className="flex-1">{children}</main>
                                    <Footer />
                                </ComparisonProvider>
                            </WishlistProvider>
                        </CartProvider>
                    </AuthProvider>
                </ErrorBoundary>
            </body>
        </html>
    );
}
