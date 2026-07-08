'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { cartAPI, ordersAPI } from '../../lib/api';
import Link from 'next/link';
import { GiftCardRedemption } from '../../components/GiftCardRedemption';
import PickupLocationSelector from '../../components/PickupLocationSelector';

export default function CheckoutPage() {
    const { items, subtotal, clearCart } = useCart();
    const { user } = useAuth();
    const router = useRouter();
    const [step, setStep] = useState(0); // 0=shipping, 1=payment, 2=confirm
    const [loading, setLoading] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [deliveryMethod, setDeliveryMethod] = useState('shipping'); // 'shipping' or 'pickup'
    const [selectedPickupLocation, setSelectedPickupLocation] = useState(null);
    const [couponCode, setCouponCode] = useState('');
    const [couponApplied, setCouponApplied] = useState(null);
    const [discountAmount, setDiscountAmount] = useState(0);
    const [couponError, setCouponError] = useState('');
    const [validatingCoupon, setValidatingCoupon] = useState(false);
    const [appliedGiftCard, setAppliedGiftCard] = useState(null);
    const [giftCardDiscount, setGiftCardDiscount] = useState(0);
    const [volumeDiscount, setVolumeDiscount] = useState(0);
    const [categoryDiscounts, setCategoryDiscounts] = useState([]);
    const [subscriptionDiscount, setSubscriptionDiscount] = useState(0);
    const [activeSubscription, setActiveSubscription] = useState(null);

    useEffect(() => { setMounted(true); }, []);

    const [shipping, setShipping] = useState({
        firstName: '', lastName: '', email: '', phone: '',
        address: '', city: '', state: '', postal: '', country: 'Hungary',
    });

    const [payment, setPayment] = useState({
        cardName: '', cardNumber: '', expiry: '', cvv: '',
    });

    const totalAutoPromotionDiscount = volumeDiscount + categoryDiscounts.reduce((sum, d) => sum + d.discount, 0);
    const totalDiscounts = discountAmount + giftCardDiscount + totalAutoPromotionDiscount + subscriptionDiscount;
    const tax = (subtotal - totalDiscounts) * 0.08;
    const shippingCost = deliveryMethod === 'pickup' ? 0 : (activeSubscription ? 0 : ((subtotal - totalDiscounts) > 50 ? 0 : subtotal > 0 ? 9.99 : 0));
    const total = subtotal - totalDiscounts + tax + shippingCost;

    // Prefill from user
    useEffect(() => {
        if (user) {
            setShipping(s => ({
                ...s,
                firstName: user.firstName || '',
                lastName: user.lastName || '',
                email: user.email || '',
            }));
        }
    }, [user]);

    // Fetch active subscription and apply discount
    useEffect(() => {
        const token = localStorage.getItem('auth_token');
        if (!token) return;
        fetch('/api/subscriptions/my/active', {
            headers: { Authorization: `Bearer ${token}` },
        })
            .then(r => r.json())
            .then(data => {
                if (data.data) {
                    setActiveSubscription(data.data);
                    const pct = Number(data.data.discount_percentage) || 0;
                    if (pct > 0) {
                        setSubscriptionDiscount(parseFloat(((subtotal * pct) / 100).toFixed(2)));
                    }
                }
            })
            .catch(() => {});
    }, [subtotal]);

    // Fetch automatic promotions when cart changes
    useEffect(() => {
        if (items.length > 0) {
            fetchAutomaticPromotions();
        }
    }, [items]);

    const fetchAutomaticPromotions = async () => {
        try {
            // Fetch volume discounts
            const volumeRes = await fetch('/api/promotions/volume-discounts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    cartItems: items,
                    cartTotal: subtotal,
                    cartQuantity: items.reduce((sum, item) => sum + item.quantity, 0)
                })
            });

            if (volumeRes.ok) {
                const volumeData = await volumeRes.json();
                setVolumeDiscount(volumeData.data?.discountAmount || 0);
            }

            // Fetch category discounts
            const categoryRes = await fetch('/api/promotions/category-discounts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ cartItems: items })
            });

            if (categoryRes.ok) {
                const categoryData = await categoryRes.json();
                setCategoryDiscounts(categoryData.data?.discounts || []);
            }
        } catch (err) {
            console.error('Error fetching promotions:', err);
        }
    };

    const applyCoupon = async () => {
        if (!couponCode.trim()) {
            setCouponError('Please enter a coupon code');
            return;
        }
        
        setValidatingCoupon(true);
        setCouponError('');
        
        try {
            const response = await fetch('/api/coupons/apply', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    code: couponCode.trim().toUpperCase(),
                    cartTotal: subtotal
                })
            });

            const data = await response.json();
            
            if (data.success) {
                setCouponApplied(couponCode);
                setDiscountAmount(data.data.discountAmount);
                setCouponError('');
            } else {
                setCouponError(data.message || 'Invalid coupon code');
            }
        } catch (err) {
            setCouponError('Failed to validate coupon');
        } finally {
            setValidatingCoupon(false);
        }
    };

    const removeCoupon = () => {
        setCouponCode('');
        setCouponApplied(null);
        setDiscountAmount(0);
        setCouponError('');
    };

    const handleApplyGiftCard = (card) => {
        setAppliedGiftCard(card);
        setGiftCardDiscount(Number(card.balance));
    };

    const handleRemoveGiftCard = () => {
        setAppliedGiftCard(null);
        setGiftCardDiscount(0);
    };

    const COUNTRY_CODES = {
        'Afghanistan': 'AF', 'Åland Islands': 'AX', 'Albania': 'AL', 'Algeria': 'DZ', 'American Samoa': 'AS',
        'Andorra': 'AD', 'Angola': 'AO', 'Anguilla': 'AI', 'Antarctica': 'AQ', 'Antigua and Barbuda': 'AG',
        'Argentina': 'AR', 'Armenia': 'AM', 'Aruba': 'AW', 'Australia': 'AU', 'Austria': 'AT',
        'Azerbaijan': 'AZ', 'Bahamas': 'BS', 'Bahrain': 'BH', 'Bangladesh': 'BD', 'Barbados': 'BB',
        'Belarus': 'BY', 'Belgium': 'BE', 'Belize': 'BZ', 'Benin': 'BJ', 'Bermuda': 'BM',
        'Bhutan': 'BT', 'Bolivia': 'BO', 'Bosnia and Herzegovina': 'BA', 'Botswana': 'BW', 'Bouvet Island': 'BV',
        'Brazil': 'BR', 'British Indian Ocean Territory': 'IO', 'Brunei': 'BN', 'Bulgaria': 'BG', 'Burkina Faso': 'BF',
        'Burundi': 'BI', 'Cambodia': 'KH', 'Cameroon': 'CM', 'Canada': 'CA', 'Cape Verde': 'CV',
        'Cayman Islands': 'KY', 'Central African Republic': 'CF', 'Chad': 'TD', 'Chile': 'CL', 'China': 'CN',
        'Christmas Island': 'CX', 'Cocos Islands': 'CC', 'Colombia': 'CO', 'Comoros': 'KM', 'Congo': 'CG',
        'Congo (Democratic Republic)': 'CD', 'Cook Islands': 'CK', 'Costa Rica': 'CR', 'Croatia': 'HR', 'Cuba': 'CU',
        'Cyprus': 'CY', 'Czech Republic': 'CZ', 'Denmark': 'DK', 'Djibouti': 'DJ', 'Dominica': 'DM',
        'Dominican Republic': 'DO', 'Ecuador': 'EC', 'Egypt': 'EG', 'El Salvador': 'SV', 'Equatorial Guinea': 'GQ',
        'Eritrea': 'ER', 'Estonia': 'EE', 'Eswatini': 'SZ', 'Ethiopia': 'ET', 'Falkland Islands': 'FK',
        'Faroe Islands': 'FO', 'Fiji': 'FJ', 'Finland': 'FI', 'France': 'FR', 'French Guiana': 'GF',
        'French Polynesia': 'PF', 'French Southern Territories': 'TF', 'Gabon': 'GA', 'Gambia': 'GM', 'Georgia': 'GE',
        'Germany': 'DE', 'Ghana': 'GH', 'Gibraltar': 'GI', 'Greece': 'GR', 'Greenland': 'GL',
        'Grenada': 'GD', 'Guadeloupe': 'GP', 'Guam': 'GU', 'Guatemala': 'GT', 'Guernsey': 'GG',
        'Guinea': 'GN', 'Guinea-Bissau': 'GW', 'Guyana': 'GY', 'Haiti': 'HT', 'Honduras': 'HN',
        'Hong Kong': 'HK', 'Hungary': 'HU', 'Iceland': 'IS', 'India': 'IN', 'Indonesia': 'ID',
        'Iran': 'IR', 'Iraq': 'IQ', 'Ireland': 'IE', 'Isle of Man': 'IM', 'Israel': 'IL',
        'Italy': 'IT', 'Jamaica': 'JM', 'Japan': 'JP', 'Jersey': 'JE', 'Jordan': 'JO',
        'Kazakhstan': 'KZ', 'Kenya': 'KE', 'Kiribati': 'KI', 'Korea (North)': 'KP', 'Korea (South)': 'KR',
        'Kuwait': 'KW', 'Kyrgyzstan': 'KG', 'Laos': 'LA', 'Latvia': 'LV', 'Lebanon': 'LB',
        'Lesotho': 'LS', 'Liberia': 'LR', 'Libya': 'LY', 'Liechtenstein': 'LI', 'Lithuania': 'LT',
        'Luxembourg': 'LU', 'Macao': 'MO', 'Madagascar': 'MG', 'Malawi': 'MW', 'Malaysia': 'MY',
        'Maldives': 'MV', 'Mali': 'ML', 'Malta': 'MT', 'Marshall Islands': 'MH', 'Martinique': 'MQ',
        'Mauritania': 'MR', 'Mauritius': 'MU', 'Mayotte': 'YT', 'Mexico': 'MX', 'Micronesia': 'FM',
        'Moldova': 'MD', 'Monaco': 'MC', 'Mongolia': 'MN', 'Montenegro': 'ME', 'Montserrat': 'MS',
        'Morocco': 'MA', 'Mozambique': 'MZ', 'Myanmar': 'MM', 'Namibia': 'NA', 'Nauru': 'NR',
        'Nepal': 'NP', 'Netherlands': 'NL', 'New Caledonia': 'NC', 'New Zealand': 'NZ', 'Nicaragua': 'NI',
        'Niger': 'NE', 'Nigeria': 'NG', 'Niue': 'NU', 'Norfolk Island': 'NF', 'Northern Mariana Islands': 'MP',
        'Norway': 'NO', 'Oman': 'OM', 'Pakistan': 'PK', 'Palau': 'PW', 'Palestine': 'PS',
        'Panama': 'PA', 'Papua New Guinea': 'PG', 'Paraguay': 'PY', 'Peru': 'PE', 'Philippines': 'PH',
        'Pitcairn': 'PN', 'Poland': 'PL', 'Portugal': 'PT', 'Puerto Rico': 'PR', 'Qatar': 'QA',
        'Réunion': 'RE', 'Romania': 'RO', 'Russia': 'RU', 'Rwanda': 'RW', 'Saint Barthélemy': 'BL',
        'Saint Helena': 'SH', 'Saint Kitts and Nevis': 'KN', 'Saint Lucia': 'LC', 'Saint Martin': 'MF',
        'Saint Pierre and Miquelon': 'PM', 'Saint Vincent and the Grenadines': 'VC', 'Samoa': 'WS', 'San Marino': 'SM',
        'São Tomé and Príncipe': 'ST', 'Saudi Arabia': 'SA', 'Senegal': 'SN', 'Serbia': 'RS', 'Seychelles': 'SC',
        'Sierra Leone': 'SL', 'Singapore': 'SG', 'Sint Maarten': 'SX', 'Slovakia': 'SK', 'Slovenia': 'SI',
        'Solomon Islands': 'SB', 'Somalia': 'SO', 'South Africa': 'ZA', 'South Georgia': 'GS', 'Spain': 'ES',
        'Sri Lanka': 'LK', 'Sudan': 'SD', 'Suriname': 'SR', 'Svalbard and Jan Mayen': 'SJ', 'Sweden': 'SE',
        'Switzerland': 'CH', 'Syria': 'SY', 'Taiwan': 'TW', 'Tajikistan': 'TJ', 'Tanzania': 'TZ',
        'Thailand': 'TH', 'Timor-Leste': 'TL', 'Togo': 'TG', 'Tokelau': 'TK', 'Tonga': 'TO',
        'Trinidad and Tobago': 'TT', 'Tunisia': 'TN', 'Turkey': 'TR', 'Turkmenistan': 'TM', 'Turks and Caicos Islands': 'TC',
        'Tuvalu': 'TV', 'Uganda': 'UG', 'Ukraine': 'UA', 'United Arab Emirates': 'AE', 'United Kingdom': 'GB',
        'United States': 'US', 'Uruguay': 'UY', 'Uzbekistan': 'UZ', 'Vanuatu': 'VU', 'Vatican City': 'VA',
        'Venezuela': 'VE', 'Vietnam': 'VN', 'Virgin Islands (British)': 'VG', 'Virgin Islands (U.S.)': 'VI',
        'Wallis and Futuna': 'WF', 'Western Sahara': 'EH', 'Yemen': 'YE', 'Zambia': 'ZM', 'Zimbabwe': 'ZW'
    };

    const placeOrder = async () => {
        setLoading(true);
        try {
            // 1. Sync localStorage cart → DB cart
            await cartAPI.clearCart().catch(() => {});
            for (const item of items) {
                await cartAPI.addItem(item.id, item.quantity);
            }

            // 2. Create the real order
            const billingAddress = {
                firstName: shipping.firstName,
                lastName: shipping.lastName,
                email: shipping.email,
                address: shipping.address,
                city: shipping.city,
                state: shipping.state,
                postalCode: shipping.postal,
                country: COUNTRY_CODES[shipping.country] || 'DE',
            };
            if (shipping.phone) billingAddress.phone = shipping.phone;

            const orderPayload = {
                billingAddress,
                paymentMethod: 'card',
                couponCode: couponApplied || null
            };
            
            console.log('📤 Sending order payload:', JSON.stringify(orderPayload, null, 2));
            
            const orderRes = await ordersAPI.create(orderPayload);
            console.log('✅ Order response:', orderRes);

            const realOrderId = orderRes.data?.orderNumber || orderRes.data?.order?.order_number;
            const realTotal = orderRes.data?.totalAmount || total;

            // 3. If pickup, assign to location
            if (deliveryMethod === 'pickup' && selectedPickupLocation) {
                try {
                    const token = localStorage.getItem('token');
                    const pickupRes = await fetch(`/api/pickup-locations/orders/${realOrderId}`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            locationId: selectedPickupLocation.id,
                            pickupDate: new Date(Date.now() + 24*60*60*1000).toISOString(),
                            notes: 'Order scheduled for local pickup'
                        })
                    });

                    if (!pickupRes.ok) {
                        console.warn('⚠️ Failed to assign pickup location');
                    } else {
                        console.log('✅ Pickup location assigned');
                    }
                } catch (err) {
                    console.warn('⚠️ Pickup assignment error:', err);
                }
            }

            clearCart();
            router.push(`/checkout/confirmation?orderId=${realOrderId}&total=${Number(realTotal).toFixed(2)}&discount=${discountAmount.toFixed(2)}`);
        } catch (err) {
            console.error('❌ Order error:', err);
            alert('Failed to place order: ' + err.message);
            setLoading(false);
        }
    };

    if (!mounted) return null;

    if (items.length === 0 && step === 0) {
        return (
            <div className="max-w-lg mx-auto px-4 py-24 text-center">
                <p className="text-6xl mb-4">🛒</p>
                <h2 className="text-2xl font-bold text-slate-900 mb-4">Your cart is empty</h2>
                <Link href="/products" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-8 py-3 rounded-xl inline-block transition-colors">
                    Browse Products
                </Link>
            </div>
        );
    }

    const inp = "w-full border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";
    const lbl = "block text-sm font-semibold text-slate-700 mb-1.5";

    const steps = ['Shipping', 'Payment', 'Review'];

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <h1 className="text-3xl font-extrabold text-slate-900 mb-10">Checkout</h1>

            {/* Step indicator */}
            <div className="flex items-center mb-10">
                {steps.map((s, i) => (
                    <div key={s} className="flex items-center flex-1 last:flex-none">
                        <div className={'flex items-center justify-center w-9 h-9 rounded-full text-sm font-bold ' + (i <= step ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500')}>
                            {i < step ? '✓' : i + 1}
                        </div>
                        <span className={'ml-2 text-sm font-medium ' + (i === step ? 'text-blue-600' : 'text-slate-400')}>{s}</span>
                        {i < steps.length - 1 && <div className={'flex-1 h-0.5 mx-4 ' + (i < step ? 'bg-blue-600' : 'bg-slate-200')} />}
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2">

                    {/* Step 0 — Shipping */}
                    {step === 0 && (
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8">
                            <h2 className="text-xl font-bold text-slate-900 mb-6">📦 Delivery Method</h2>
                            
                            {/* Delivery Method Toggle */}
                            <div className="mb-8 flex gap-4">
                                <label className="flex items-center p-4 border-2 rounded-lg cursor-pointer transition-all" style={{borderColor: deliveryMethod === 'shipping' ? '#2563eb' : '#e2e8f0', backgroundColor: deliveryMethod === 'shipping' ? '#eff6ff' : 'white'}}>
                                    <input
                                        type="radio"
                                        name="delivery"
                                        value="shipping"
                                        checked={deliveryMethod === 'shipping'}
                                        onChange={(e) => setDeliveryMethod(e.target.value)}
                                        className="w-4 h-4"
                                    />
                                    <span className="ml-3 font-medium">Shipping to Address</span>
                                </label>
                                <label className="flex items-center p-4 border-2 rounded-lg cursor-pointer transition-all" style={{borderColor: deliveryMethod === 'pickup' ? '#2563eb' : '#e2e8f0', backgroundColor: deliveryMethod === 'pickup' ? '#eff6ff' : 'white'}}>
                                    <input
                                        type="radio"
                                        name="delivery"
                                        value="pickup"
                                        checked={deliveryMethod === 'pickup'}
                                        onChange={(e) => setDeliveryMethod(e.target.value)}
                                        className="w-4 h-4"
                                    />
                                    <span className="ml-3 font-medium">Local Pickup</span>
                                </label>
                            </div>

                            {deliveryMethod === 'shipping' && (
                                <>
                                    <h3 className="text-lg font-semibold text-slate-900 mb-6">Shipping Address</h3>
                                    <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className={lbl}>First Name *</label>
                                    <input className={inp} value={shipping.firstName} placeholder="John"
                                        onChange={e => setShipping(p => ({ ...p, firstName: e.target.value }))} />
                                </div>
                                <div>
                                    <label className={lbl}>Last Name *</label>
                                    <input className={inp} value={shipping.lastName} placeholder="Doe"
                                        onChange={e => setShipping(p => ({ ...p, lastName: e.target.value }))} />
                                </div>
                                <div className="col-span-2">
                                    <label className={lbl}>Email *</label>
                                    <input className={inp} type="email" value={shipping.email} placeholder="john@example.com"
                                        onChange={e => setShipping(p => ({ ...p, email: e.target.value }))} />
                                </div>
                                <div className="col-span-2">
                                    <label className={lbl}>Street Address *</label>
                                    <input className={inp} value={shipping.address} placeholder="123 Main Street"
                                        onChange={e => setShipping(p => ({ ...p, address: e.target.value }))} />
                                </div>
                                <div>
                                    <label className={lbl}>City *</label>
                                    <input className={inp} value={shipping.city} placeholder="Budapest"
                                        onChange={e => setShipping(p => ({ ...p, city: e.target.value }))} />
                                </div>
                                <div>
                                    <label className={lbl}>Postal Code *</label>
                                    <input className={inp} value={shipping.postal} placeholder="1051"
                                        onChange={e => setShipping(p => ({ ...p, postal: e.target.value }))} />
                                </div>
                                <div className="col-span-2">
                                    <label className={lbl}>Country</label>
                                    <select className={inp} value={shipping.country}
                                        onChange={e => setShipping(p => ({ ...p, country: e.target.value }))}>
                                        {Object.keys(COUNTRY_CODES).sort((a, b) => a.localeCompare(b)).map((country) => (
                                            <option key={country} value={country}>{country}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <button
                                onClick={() => {
                                    if (!shipping.firstName || !shipping.email || !shipping.address || !shipping.city) {
                                        alert('Please fill in all required fields.');
                                        return;
                                    }
                                    setStep(1);
                                }}
                                className="w-full mt-8 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl transition-colors"
                            >
                                Continue to Payment →
                            </button>
                            </>
                            )}

                            {deliveryMethod === 'pickup' && (
                                <>
                                    <h3 className="text-lg font-semibold text-slate-900 mb-6">Select Pickup Location</h3>
                                    <PickupLocationSelector 
                                        onSelect={setSelectedPickupLocation}
                                        currentSelection={selectedPickupLocation}
                                        shippingCountry={shipping.country}
                                        shippingCity={shipping.city}
                                    />
                                    <button
                                        onClick={() => {
                                            if (!selectedPickupLocation) {
                                                alert('Please select a pickup location.');
                                                return;
                                            }
                                            setStep(1);
                                        }}
                                        className="w-full mt-8 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl transition-colors"
                                    >
                                        Continue to Payment →
                                    </button>
                                </>
                            )}
                        </div>
                    )}

                    {/* Step 1 — Payment */}
                    {step === 1 && (
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8">
                            <h2 className="text-xl font-bold text-slate-900 mb-2">💳 Payment Details</h2>
                            <p className="text-sm text-slate-400 mb-6">Demo mode — no real charge will be made.</p>

                            <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-6 mb-8 text-white">
                                <p className="text-xs text-slate-400 mb-4">VIRTUAL CARD</p>
                                <p className="text-xl font-mono tracking-widest mb-4">
                                    {payment.cardNumber
                                        ? payment.cardNumber.replace(/(\d{4})/g, '$1 ').trim()
                                        : '•••• •••• •••• ••••'}
                                </p>
                                <div className="flex justify-between text-sm">
                                    <span>{payment.cardName || 'YOUR NAME'}</span>
                                    <span>{payment.expiry || 'MM/YY'}</span>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className={lbl}>Cardholder Name *</label>
                                    <input className={inp} value={payment.cardName} placeholder="John Doe"
                                        onChange={e => setPayment(p => ({ ...p, cardName: e.target.value }))} />
                                </div>
                                <div>
                                    <label className={lbl}>Card Number *</label>
                                    <input className={inp} value={payment.cardNumber} placeholder="1234 5678 9012 3456" maxLength={16}
                                        onChange={e => setPayment(p => ({ ...p, cardNumber: e.target.value.replace(/\D/g, '').slice(0, 16) }))} />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className={lbl}>Expiry *</label>
                                        <input className={inp} value={payment.expiry} placeholder="MM/YY" maxLength={5}
                                            onChange={e => {
                                                let v = e.target.value.replace(/\D/g, '').slice(0, 4);
                                                if (v.length >= 3) v = v.slice(0, 2) + '/' + v.slice(2);
                                                setPayment(p => ({ ...p, expiry: v }));
                                            }} />
                                    </div>
                                    <div>
                                        <label className={lbl}>CVV *</label>
                                        <input className={inp} value={payment.cvv} placeholder="•••" maxLength={3}
                                            onChange={e => setPayment(p => ({ ...p, cvv: e.target.value.replace(/\D/g, '').slice(0, 3) }))} />
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-3 mt-8">
                                <button onClick={() => setStep(0)} className="flex-1 border border-slate-200 text-slate-700 font-semibold py-3.5 rounded-xl hover:bg-slate-50">
                                    ← Back
                                </button>
                                <button
                                    onClick={() => {
                                        if (!payment.cardName || payment.cardNumber.length < 12 || !payment.expiry || !payment.cvv) {
                                            alert('Please fill in all payment details.');
                                            return;
                                        }
                                        setStep(2);
                                    }}
                                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3.5 rounded-xl"
                                >
                                    Review Order →
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Step 2 — Review */}
                    {step === 2 && (
                        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8">
                            <h2 className="text-xl font-bold text-slate-900 mb-6">✅ Review Your Order</h2>

                            <div className="space-y-3 mb-6">
                                {items.map(item => (
                                    <div key={item.id} className="flex gap-3 items-center p-3 bg-slate-50 rounded-xl">
                                        <div className="w-14 h-14 bg-white rounded-lg overflow-hidden flex items-center justify-center text-2xl">
                                            {item.image
                                                ? <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                                                : '📦'}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-semibold text-slate-800 truncate">{item.name}</p>
                                            <p className="text-xs text-slate-500">Qty: {item.quantity}</p>
                                        </div>
                                        <p className="font-bold text-slate-900">${(item.price * item.quantity).toFixed(2)}</p>
                                    </div>
                                ))}
                            </div>

                            <div className="bg-slate-50 rounded-xl p-4 mb-6 text-sm">
                                {deliveryMethod === 'shipping' ? (
                                    <>
                                        <p className="font-semibold text-slate-700 mb-2">Shipping to:</p>
                                        <p className="text-slate-600">{shipping.firstName} {shipping.lastName} · {shipping.email}</p>
                                        <p className="text-slate-600">{shipping.address}, {shipping.city} {shipping.postal}, {shipping.country}</p>
                                    </>
                                ) : (
                                    <>
                                        <p className="font-semibold text-slate-700 mb-2">Pickup Location:</p>
                                        <p className="text-slate-600 font-medium">{selectedPickupLocation?.name}</p>
                                        <p className="text-slate-600">{selectedPickupLocation?.address_line_1}</p>
                                        <p className="text-slate-600">{selectedPickupLocation?.city}, {selectedPickupLocation?.postal_code}</p>
                                        {selectedPickupLocation?.phone && (
                                            <p className="text-slate-600">📞 {selectedPickupLocation.phone}</p>
                                        )}
                                    </>
                                )}
                            </div>

                            <div className="flex gap-3">
                                <button onClick={() => setStep(1)} className="flex-1 border border-slate-200 text-slate-700 font-semibold py-3.5 rounded-xl hover:bg-slate-50">
                                    ← Back
                                </button>
                                <button
                                    onClick={placeOrder}
                                    disabled={loading}
                                    className="flex-1 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white font-bold py-3.5 rounded-xl transition-colors"
                                >
                                    {loading ? '⏳ Processing...' : '🎉 Place Order'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Sidebar summary */}
                <div>
                    {/* Coupon section */}
                    <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl border border-purple-200 shadow-sm p-6 mb-6">
                        <h3 className="font-bold text-slate-900 mb-3">🎟️ Coupon Code</h3>
                        {couponApplied ? (
                            <div className="bg-green-100 border border-green-300 rounded-lg p-3 mb-3">
                                <p className="text-sm text-green-700"><strong>✓ Applied:</strong> {couponApplied}</p>
                                <p className="text-sm text-green-600 mt-1">Saves: ${discountAmount.toFixed(2)}</p>
                                <button 
                                    onClick={removeCoupon}
                                    className="text-xs text-green-700 hover:text-green-800 mt-2 underline"
                                >
                                    Remove coupon
                                </button>
                            </div>
                        ) : (
                            <>
                                <div className="flex gap-2 mb-2">
                                    <input 
                                        type="text"
                                        value={couponCode}
                                        onChange={(e) => setCouponCode(e.target.value)}
                                        placeholder="Enter code"
                                        className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                                        disabled={validatingCoupon}
                                    />
                                    <button 
                                        onClick={applyCoupon}
                                        disabled={validatingCoupon || !couponCode.trim()}
                                        className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-400 text-white text-sm font-semibold rounded-lg transition-colors"
                                    >
                                        {validatingCoupon ? '...' : 'Apply'}
                                    </button>
                                </div>
                                {couponError && (
                                    <p className="text-xs text-red-600 mb-2">{couponError}</p>
                                )}
                                <p className="text-xs text-slate-500">Have a promo code? Enter it here to save on your order.</p>
                            </>
                        )}
                    </div>

                    <div className="mb-6">
                        <GiftCardRedemption 
                            onApply={handleApplyGiftCard}
                            onRemove={handleRemoveGiftCard}
                            appliedCard={appliedGiftCard}
                        />
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 sticky top-24">
                        <h3 className="font-bold text-slate-900 mb-4">Order Summary</h3>
                        <div className="space-y-2 mb-4 max-h-48 overflow-y-auto">
                            {items.map(item => (
                                <div key={item.id} className="flex justify-between text-sm">
                                    <span className="text-slate-600 truncate pr-2">{item.name} ×{item.quantity}</span>
                                    <span className="font-medium whitespace-nowrap">${(item.price * item.quantity).toFixed(2)}</span>
                                </div>
                            ))}
                        </div>
                        <div className="border-t pt-3 space-y-2 text-sm text-slate-600">
                            <div className="flex justify-between"><span>Subtotal</span><span>${subtotal.toFixed(2)}</span></div>
                            {subscriptionDiscount > 0 && (
                                <div className="flex justify-between text-indigo-600 font-semibold">
                                    <span>⭐ Subscription ({activeSubscription?.discount_percentage}% off)</span>
                                    <span>-${subscriptionDiscount.toFixed(2)}</span>
                                </div>
                            )}
                            {discountAmount > 0 && (
                                <div className="flex justify-between text-green-600 font-semibold">
                                    <span>Coupon Discount</span>
                                    <span>-${discountAmount.toFixed(2)}</span>
                                </div>
                            )}
                            {giftCardDiscount > 0 && (
                                <div className="flex justify-between text-green-600 font-semibold">
                                    <span>Gift Card</span>
                                    <span>-${giftCardDiscount.toFixed(2)}</span>
                                </div>
                            )}
                            {volumeDiscount > 0 && (
                                <div className="flex justify-between text-green-600 font-semibold">
                                    <span>Volume Discount</span>
                                    <span>-${volumeDiscount.toFixed(2)}</span>
                                </div>
                            )}
                            {categoryDiscounts.length > 0 && categoryDiscounts.map((cd) => (
                                <div key={cd.promotion.id} className="flex justify-between text-green-600 font-semibold text-sm">
                                    <span>{cd.promotion.name}</span>
                                    <span>-${cd.discount.toFixed(2)}</span>
                                </div>
                            ))}
                            <div className="flex justify-between"><span>Tax (8%)</span><span>${tax.toFixed(2)}</span></div>
                            <div className="flex justify-between">
                                <span>Shipping</span>
                                <span>{shippingCost === 0 ? <span className="text-green-600 font-semibold">{activeSubscription ? '⭐ Free (Member)' : 'Free'}</span> : '$' + shippingCost.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between font-bold text-base text-slate-900 border-t pt-3 mt-1">
                                <span>Total</span>
                                <span>${total.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
