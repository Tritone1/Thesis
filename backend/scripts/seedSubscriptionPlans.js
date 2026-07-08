const { query } = require('../config/database');

async function seedSubscriptionPlans() {
  try {
    console.log('🌱 Starting subscription plans seeding...');

    const plans = [
      {
        name: 'Starter',
        description: 'Perfect for beginners',
        price: 9.99,
        billing_cycle: 'monthly',
        trial_days: 7,
        features: JSON.stringify(['Free shipping on orders', '5% discount', 'Email support']),
        max_orders: 20,
        discount_percentage: 5,
        is_active: true
      },
      {
        name: 'Professional',
        description: 'Best for regular customers',
        price: 24.99,
        billing_cycle: 'monthly',
        trial_days: 14,
        features: JSON.stringify(['Free shipping on all orders', '15% discount', 'Priority email support', 'Exclusive deals', 'Early access to sales']),
        max_orders: 100,
        discount_percentage: 15,
        is_active: true
      },
      {
        name: 'Elite',
        description: 'Premium experience',
        price: 49.99,
        billing_cycle: 'monthly',
        trial_days: 30,
        features: JSON.stringify(['Free shipping on all orders', '25% discount', '24/7 phone support', 'VIP customer service', 'Early access to new products', 'Free returns']),
        max_orders: 500,
        discount_percentage: 25,
        is_active: true
      }
    ];

    for (const plan of plans) {
      const result = await query(
        `INSERT INTO subscription_plans 
         (name, description, price, billing_cycle, trial_days, features, max_orders, discount_percentage, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [plan.name, plan.description, plan.price, plan.billing_cycle, plan.trial_days, 
         plan.features, plan.max_orders, plan.discount_percentage, plan.is_active]
      );

      console.log(`✅ Created plan: ${plan.name}`);
    }

    console.log('✨ Subscription plans seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding subscription plans:', error);
    process.exit(1);
  }
}

seedSubscriptionPlans();
