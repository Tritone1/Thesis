// Test script: register a seller, create profile, create a product via seller endpoint
const base = process.env.API_BASE || 'http://localhost:4000';

(async () => {
  try {
    const email = `api.seller.${Date.now()}@example.com`;
    const password = 'Password123!';
    console.log('Registering user:', email);

    let res = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: 'API', lastName: 'Seller', email, password, phone: null, userType: 'seller' })
    });
    const reg = await res.json();
    console.log('Register response:', res.status, reg);
    if (!res.ok) process.exit(1);

    const token = reg.data?.token;
    if (!token) {
      console.error('No token returned from register');
      process.exit(1);
    }

    // Create seller profile
    const storeSlug = `api-store-${Date.now()}`;
    res = await fetch(`${base}/api/stores/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ storeName: 'API Store', storeSlug, description: 'Test store created by script' })
    });
    const storeRes = await res.json();
    console.log('Create store response:', res.status, storeRes);
    if (!res.ok) process.exit(1);

    // Create product using existing uploaded images
    const images = [
      `${base}/uploads/images-1777230674175-614721164.png`,
      `${base}/uploads/images-1777230674296-471734570.png`,
      `${base}/uploads/images-1777230674340-708450474.png`
    ];

    const payload = {
      name: 'API Test Product',
      description: 'Created by automated script',
      shortDescription: 'Script product',
      price: 19.99,
      salePrice: 17.99,
      sku: `SCRIPT-SKU-${Date.now()}`,
      stockQuantity: 25,
      categoryId: null,
      featured: false,
      images,
      sizes: ['S', 'M', 'L'],
      colors: ['#000000', '#ffffff']
    };

    res = await fetch(`${base}/api/products/seller/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(payload)
    });
    const createRes = await res.json();
    console.log('Seller create response:', res.status, createRes);

    process.exit(0);
  } catch (err) {
    console.error('Test flow failed:', err);
    process.exit(1);
  }
})();
