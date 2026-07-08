'use client';

import { useCart } from '../../context/CartContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function CartPage() {
    const { items, subtotal, updateItem, removeItem, clearCart } = useCart();
    const router = useRouter();

    const tax = subtotal * 0.08;
    const shipping = subtotal > 50 ? 0 : subtotal > 0 ? 9.99 : 0;
    const total = subtotal + tax + shipping;

    if (items.length === 0) {
        return (
            <div className="max-w-lg mx-auto px-4 py-24 text-center">
                <p className="text-6xl mb-4">🛒</p>
                <h2 className="text-2xl font-bold text-slate-900 mb-3">Your cart is empty</h2>
                <p className="text-slate-500 mb-8">Add some products to get started!</p>
                <Link href="/products" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-8 py-3 rounded-xl transition-colors">
                    Browse Products
                </Link>
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <h1 className="text-3xl font-extrabold text-slate-900 mb-8">My Cart</h1>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Items */}
                <div className="lg:col-span-2 space-y-4">
                    {items.map(item => (
                        <div key={item.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex gap-4">
                            <div className="w-20 h-20 bg-slate-100 rounded-xl flex items-center justify-center text-3xl overflow-hidden">
                                {item.image
                                    ? <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                    : '📦'}
                            </div>
                            <div className="flex-1 min-w-0">
                                <Link href={`/products/${item.id}`} className="font-semibold text-slate-800 hover:text-blue-600 text-sm line-clamp-2">
                                    {item.name}
                                </Link>
                                {item.size && <div className="text-xs text-slate-500 mt-1">Size: <span className="font-medium text-slate-700">{item.size}</span></div>}
                                {item.color && <div className="text-xs text-slate-500">Color: <span className="inline-block w-3 h-3 rounded-full align-middle mr-1" style={{ background: item.color }}></span><span className="font-medium text-slate-700">{item.color}</span></div>}
                                <p className="text-blue-600 font-bold mt-1">${(item.price * item.quantity).toFixed(2)}</p>
                                <p className="text-xs text-slate-400">${Number(item.price).toFixed(2)} each</p>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                                <div className="flex items-center border border-slate-200 rounded-lg text-sm">
                                    <button
                                        onClick={() => updateItem(item.id, item.quantity - 1, { size: item.size, color: item.color })}
                                        className="px-3 py-1 hover:bg-slate-50 rounded-l-lg"
                                    >−</button>
                                    <span className="px-3 py-1 font-medium">{item.quantity}</span>
                                    <button
                                        onClick={() => updateItem(item.id, item.quantity + 1, { size: item.size, color: item.color })}
                                        className="px-3 py-1 hover:bg-slate-50 rounded-r-lg"
                                    >+</button>
                                </div>
                                <button
                                    onClick={() => removeItem(item.id, { size: item.size, color: item.color })}
                                    className="text-xs text-red-500 hover:text-red-700"
                                >Remove</button>
                            </div>
                        </div>
                    ))}
                    <button
                        onClick={() => clearCart()}
                        className="text-sm text-slate-400 hover:text-red-500 transition-colors mt-2"
                    >Clear cart</button>
                </div>

                {/* Order Summary */}
                <div>
                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 sticky top-24">
                        <h2 className="font-bold text-slate-900 text-lg mb-4">Order Summary</h2>
                        <div className="space-y-3 text-sm text-slate-700">
                            <div className="flex justify-between">
                                <span>Subtotal</span>
                                <span>${subtotal.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Tax (8%)</span>
                                <span>${tax.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Shipping</span>
                                <span>{shipping === 0 ? <span className="text-green-600 font-medium">Free 🎉</span> : `$${shipping.toFixed(2)}`}</span>
                            </div>
                            {shipping > 0 && (
                                <p className="text-xs text-slate-400">Add ${(50 - subtotal).toFixed(2)} more for free shipping!</p>
                            )}
                            <div className="border-t pt-3 mt-3 flex justify-between font-bold text-lg text-slate-900">
                                <span>Total</span>
                                <span>${total.toFixed(2)}</span>
                            </div>
                        </div>
                        <button
                            onClick={() => router.push('/checkout')}
                            className="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-colors"
                        >
                            Proceed to Checkout →
                        </button>
                        <Link href="/products" className="block text-center text-sm text-blue-600 hover:text-blue-500 mt-3">
                            ← Continue Shopping
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
