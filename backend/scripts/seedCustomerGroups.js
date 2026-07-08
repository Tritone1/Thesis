const { query } = require('../config/database');

async function seedCustomerGroups() {
  try {
    console.log('🌱 Starting customer groups seeding...');

    const groups = [
      {
        name: 'Bronze',
        description: 'Entry-level loyalty group',
        discount_percentage: 5,
        min_annual_purchase: 0,
        tier_level: 1
      },
      {
        name: 'Silver',
        description: 'Mid-tier loyalty group with enhanced benefits',
        discount_percentage: 10,
        min_annual_purchase: 500,
        tier_level: 2
      },
      {
        name: 'Gold',
        description: 'Premium loyalty group with exclusive perks',
        discount_percentage: 15,
        min_annual_purchase: 2000,
        tier_level: 3
      },
      {
        name: 'Platinum',
        description: 'VIP loyalty group with maximum benefits',
        discount_percentage: 20,
        min_annual_purchase: 5000,
        tier_level: 4
      }
    ];

    for (const group of groups) {
      const result = await query(
        `INSERT INTO customer_groups 
         (name, description, discount_percentage, min_annual_purchase, tier_level, is_active)
         VALUES ($1, $2, $3, $4, $5, true)
         RETURNING *`,
        [group.name, group.description, group.discount_percentage, 
         group.min_annual_purchase, group.tier_level]
      );

      console.log(`✅ Created group: ${group.name} (${group.discount_percentage}% discount)`);

      // Add benefits for each group
      const benefits = [
        { type: 'free_shipping', value: 'Free shipping on all orders' },
        { type: 'priority_support', value: '24/7 priority support' }
      ];

      if (group.tier_level >= 2) {
        benefits.push({ type: 'extended_returns', value: 'Extended 90-day returns' });
      }

      if (group.tier_level >= 3) {
        benefits.push({ type: 'early_access', value: 'Early access to new products' });
      }

      for (const benefit of benefits) {
        await query(
          `INSERT INTO group_benefits 
           (group_id, benefit_type, benefit_value, description, is_active)
           VALUES ($1, $2, $3, $4, true)`,
          [result.rows[0].id, benefit.type, benefit.value, benefit.value]
        );
      }
    }

    console.log('✨ Customer groups seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding customer groups:', error);
    process.exit(1);
  }
}

seedCustomerGroups();
