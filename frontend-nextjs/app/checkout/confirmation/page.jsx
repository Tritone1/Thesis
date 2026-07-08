'use client';

import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Suspense } from 'react';

function ConfirmationContent() {
    const params = useSearchParams();
    const orderId = params.get('orderId') || 'ORD-000000';
    const total = params.get('total') || '0.00';

    return (
        <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
            <div className="max-w-lg w-full text-center">
                {/* Success Animation */}
                <div className="relative inline-block mb-8">
                    <div className="w-28 h-28 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                        <span className="text-6xl">🎉</span>
                    </div>
                </div>

                <h1 className="text-4xl font-extrabold text-slate-900 mb-3">Order Placed!</h1>
                <p className="text-lg text-slate-500 mb-8">
                    Thank you for your purchase. We've received your order and will process it shortly.
                </p>

                {/* Order Summary Card */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 text-left mb-8 space-y-4">
                    <div className="flex justify-between items-center pb-4 border-b border-slate-100">
                        <span className="text-sm text-slate-500">Order ID</span>
                        <span className="font-bold text-blue-600 font-mono">{orderId}</span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-sm text-slate-500">Order Total</span>
                        <span className="font-bold text-slate-900 text-xl">${Number(total).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-sm text-slate-500">Payment Status</span>
                        <span className="inline-flex items-center gap-1.5 bg-green-100 text-green-700 text-xs font-semibold px-3 py-1.5 rounded-full">
                            <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                            Paid
                        </span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-sm text-slate-500">Order Status</span>
                        <span className="inline-flex items-center gap-1.5 bg-blue-100 text-blue-700 text-xs font-semibold px-3 py-1.5 rounded-full">
                            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                            Processing
                        </span>
                    </div>
                    <div className="flex justify-between items-center">
                        <span className="text-sm text-slate-500">Estimated Delivery</span>
                        <span className="text-sm font-semibold text-slate-700">
                            {new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', {
                                weekday: 'long', month: 'long', day: 'numeric'
                            })}
                        </span>
                    </div>
                </div>

                {/* What's next */}
                <div className="bg-blue-50 rounded-2xl p-6 text-left mb-8">
                    <h3 className="font-bold text-slate-800 mb-3">📬 What happens next?</h3>
                    <ul className="text-sm text-slate-600 space-y-2">
                        <li className="flex items-start gap-2"><span className="text-green-500 mt-0.5">✓</span> Your order is being prepared in our warehouse.</li>
                        <li className="flex items-start gap-2"><span className="text-blue-500 mt-0.5">→</span> You'll receive a shipping notification once dispatched.</li>
                        <li className="flex items-start gap-2"><span className="text-blue-500 mt-0.5">→</span> Estimated delivery in 3–5 business days.</li>
                    </ul>
                </div>

                <div className="flex gap-3">
                    <Link
                        href="/products"
                        className="flex-1 border-2 border-blue-600 text-blue-600 font-semibold py-3 rounded-xl hover:bg-blue-50 transition-colors"
                    >
                        Continue Shopping
                    </Link>
                    <Link
                        href="/"
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl transition-colors"
                    >
                        Back to Home
                    </Link>
                </div>
            </div>
        </div>
    );
}

export default function ConfirmationPage() {
    return (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-slate-500">Loading...</div>}>
            <ConfirmationContent />
        </Suspense>
    );
}
