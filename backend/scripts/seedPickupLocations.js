const { query } = require('../config/database');

async function seedPickupLocations() {
  try {
    console.log('🌱 Creating pickup locations...');

    const locations = [
      {
        name: 'Budapest - Váci utca Store',
        description: 'Central Budapest store on the famous Váci shopping street',
        address_line_1: 'Váci utca 15',
        address_line_2: null,
        city: 'Budapest',
        state: 'BP',
        postal_code: '1052',
        country: 'HU',
        phone: '+36 1 555 0101',
        email: 'budapest-vaci@store.com',
        opening_hours: {
          monday: { open: '09:00', close: '19:00' },
          tuesday: { open: '09:00', close: '19:00' },
          wednesday: { open: '09:00', close: '19:00' },
          thursday: { open: '09:00', close: '19:00' },
          friday: { open: '09:00', close: '20:00' },
          saturday: { open: '10:00', close: '18:00' },
          sunday: { closed: true }
        },
        max_daily_pickups: 60
      },
      {
        name: 'Budapest - Andrássy Store',
        description: 'Elegant store on Andrássy Avenue near Heroes\' Square',
        address_line_1: 'Andrássy út 42',
        address_line_2: null,
        city: 'Budapest',
        state: 'BP',
        postal_code: '1061',
        country: 'HU',
        phone: '+36 1 555 0202',
        email: 'budapest-andrassy@store.com',
        opening_hours: {
          monday: { open: '10:00', close: '19:00' },
          tuesday: { open: '10:00', close: '19:00' },
          wednesday: { open: '10:00', close: '19:00' },
          thursday: { open: '10:00', close: '19:00' },
          friday: { open: '10:00', close: '20:00' },
          saturday: { open: '10:00', close: '18:00' },
          sunday: { open: '11:00', close: '16:00' }
        },
        max_daily_pickups: 50
      },
      {
        name: 'Budapest - Corvin Mall Store',
        description: 'Store inside Corvin Mall, IX. District',
        address_line_1: 'Futó utca 37-45',
        address_line_2: 'Corvin Mall, Ground Floor',
        city: 'Budapest',
        state: 'BP',
        postal_code: '1082',
        country: 'HU',
        phone: '+36 1 555 0303',
        email: 'budapest-corvin@store.com',
        opening_hours: {
          monday: { open: '10:00', close: '21:00' },
          tuesday: { open: '10:00', close: '21:00' },
          wednesday: { open: '10:00', close: '21:00' },
          thursday: { open: '10:00', close: '21:00' },
          friday: { open: '10:00', close: '21:00' },
          saturday: { open: '10:00', close: '21:00' },
          sunday: { open: '10:00', close: '19:00' }
        },
        max_daily_pickups: 80
      }
    ];

    for (const location of locations) {
      const result = await query(
        `INSERT INTO pickup_locations
         (name, description, address_line_1, address_line_2, city, state, postal_code, country,
          phone, email, opening_hours, max_daily_pickups, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, true, NOW(), NOW())
         ON CONFLICT DO NOTHING
         RETURNING id, name, city`,
        [
          location.name, location.description, location.address_line_1, location.address_line_2,
          location.city, location.state, location.postal_code, location.country, location.phone,
          location.email, JSON.stringify(location.opening_hours), location.max_daily_pickups
        ]
      );

      console.log(`✅ Created location: ${location.name} (${location.city})`);
    }

    console.log('✅ Pickup locations seeding complete');
  } catch (error) {
    console.error('❌ Error seeding pickup locations:', error.message);
    process.exit(1);
  }
}

// Run the seeding
seedPickupLocations().then(() => {
  process.exit(0);
}).catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
