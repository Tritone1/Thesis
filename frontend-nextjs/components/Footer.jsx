import Link from 'next/link';

export default function Footer() {
    return (
        <footer className="bg-gray-900 text-gray-600 mt-auto border-t border-gray-300">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
                    <div className="col-span-1 md:col-span-2">
                        <Link href="/" className="text-gray-900 font-bold text-2xl mb-3 inline-block">E-Shop</Link>
                        <p className="text-sm leading-relaxed mb-4 text-gray-700">Your trusted online shopping destination for quality products at great prices. Fast shipping, secure payment, easy returns.</p>
                        <div className="flex gap-4 text-sm text-gray-700">
                            <a href="#" className="hover:text-gray-900 transition-colors">Facebook</a>
                            <a href="#" className="hover:text-gray-900 transition-colors">Twitter</a>
                            <a href="#" className="hover:text-gray-900 transition-colors">Instagram</a>
                        </div>
                    </div>
                    <div>
                        <h4 className="text-gray-900 font-bold mb-4 text-sm uppercase tracking-wider">Shop</h4>
                        <ul className="space-y-2 text-sm">
                            <li><Link href="/products" className="text-gray-700 hover:text-gray-900 transition-colors">All Products</Link></li>
                            <li><Link href="/products?featured=true" className="text-gray-700 hover:text-gray-900 transition-colors">Featured Items</Link></li>
                            <li><Link href="/cart" className="text-gray-700 hover:text-gray-900 transition-colors">My Cart</Link></li>
                            <li><Link href="/orders" className="text-gray-700 hover:text-gray-900 transition-colors">My Orders</Link></li>
                        </ul>
                    </div>
                    <div>
                        <h4 className="text-gray-900 font-bold mb-4 text-sm uppercase tracking-wider">Support</h4>
                        <ul className="space-y-2 text-sm">
                            <li><span className="text-gray-700">Phone: +36 20 2328 296</span></li>
                            <li><span className="text-gray-700">Email: kanan.hli0@gmail.com</span></li>
                            <li><span className="text-gray-700">Hours: Mon–Fri 9AM–6PM</span></li>
                            <li><span className="text-gray-700">Location: Budapest, Hungary</span></li>
                        </ul>
                    </div>
                </div>
                <div className="border-t border-gray-800 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-gray-700">
                    <p>© 2026 E-Shop. All rights reserved.</p>
                    <p>Thesis Project — Modern E-Commerce Application</p>
                </div>
            </div>
        </footer>
    );
}
