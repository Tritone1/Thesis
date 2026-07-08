const { query } = require('../config/database');

/**
 * Initialize local pickup schema
 */
async function initializeLocalPickupSchema() {
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS pickup_locations (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(200) NOT NULL,
        description TEXT,
        address_line_1 VARCHAR(255) NOT NULL,
        address_line_2 VARCHAR(255),
        city VARCHAR(100) NOT NULL,
        state VARCHAR(100),
        postal_code VARCHAR(20) NOT NULL,
        country VARCHAR(2) NOT NULL,
        phone VARCHAR(20),
        email VARCHAR(100),
        opening_hours JSONB,
        location_coordinates POINT,
        is_active BOOLEAN DEFAULT true,
        max_daily_pickups INTEGER,
        current_daily_pickups INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await query(`
      CREATE TABLE IF NOT EXISTS order_pickups (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        order_id UUID UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
        location_id UUID REFERENCES pickup_locations(id) ON DELETE SET NULL,
        pickup_date TIMESTAMP WITH TIME ZONE,
        status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'ready', 'picked_up', 'cancelled')),
        pickup_notes TEXT,
        picked_up_by_name VARCHAR(100),
        picked_up_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create indexes
    await query(`CREATE INDEX IF NOT EXISTS idx_pickup_locations_city ON pickup_locations(city);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_pickup_locations_active ON pickup_locations(is_active);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_order_pickups_order ON order_pickups(order_id);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_order_pickups_location ON order_pickups(location_id);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_order_pickups_status ON order_pickups(status);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_order_pickups_date ON order_pickups(pickup_date);`);

    console.log('✅ Local pickup schema initialized');
  } catch (error) {
    console.error('❌ Failed to initialize local pickup schema:', error.message);
  }
}

/**
 * Get all active pickup locations
 */
async function getActivePickupLocations(city = null) {
  try {
    let query_text = `
      SELECT * FROM pickup_locations 
      WHERE is_active = true
      AND current_daily_pickups < COALESCE(max_daily_pickups, 999999)
    `;
    const params = [];

    if (city) {
      query_text += ` AND city = $1`;
      params.push(city);
    }

    query_text += ` ORDER BY name ASC`;

    const result = await query(query_text, params);
    return result.rows;
  } catch (error) {
    console.error('Error fetching pickup locations:', error);
    throw error;
  }
}

/**
 * Get pickup location by ID
 */
async function getPickupLocationById(locationId) {
  try {
    const result = await query(
      `SELECT * FROM pickup_locations WHERE id = $1`,
      [locationId]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching pickup location:', error);
    throw error;
  }
}

/**
 * Create a new pickup location (admin)
 */
async function createPickupLocation(locationData) {
  try {
    const {
      name,
      description,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      country,
      phone,
      email,
      openingHours,
      maxDailyPickups
    } = locationData;

    const result = await query(
      `INSERT INTO pickup_locations (
        name, description, address_line_1, address_line_2, city, state,
        postal_code, country, phone, email, opening_hours, max_daily_pickups
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        name, description, addressLine1, addressLine2, city, state,
        postalCode, country, phone, email,
        openingHours ? JSON.stringify(openingHours) : null,
        maxDailyPickups || 50
      ]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Pickup location created successfully'
    };
  } catch (error) {
    console.error('Error creating pickup location:', error);
    throw error;
  }
}

/**
 * Set order for local pickup
 */
async function setOrderPickup(orderId, locationId, pickupDate = null, notes = null) {
  try {
    // Verify location exists and has capacity
    const location = await getPickupLocationById(locationId);
    if (!location) {
      return {
        success: false,
        message: 'Pickup location not found'
      };
    }

    if (location.current_daily_pickups >= (location.max_daily_pickups || 50)) {
      return {
        success: false,
        message: 'This pickup location is at capacity for today'
      };
    }

    // Create or update order pickup
    const result = await query(
      `INSERT INTO order_pickups (order_id, location_id, pickup_date, pickup_notes, status)
       VALUES ($1, $2, $3, $4, 'pending')
       ON CONFLICT (order_id) DO UPDATE SET
         location_id = $2, pickup_date = $3, pickup_notes = $4
       RETURNING *`,
      [orderId, locationId, pickupDate, notes]
    );

    // Increment daily pickup count
    await query(
      `UPDATE pickup_locations 
       SET current_daily_pickups = current_daily_pickups + 1
       WHERE id = $1`,
      [locationId]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Order pickup scheduled successfully'
    };
  } catch (error) {
    console.error('Error setting order pickup:', error);
    throw error;
  }
}

/**
 * Get order pickup details
 */
async function getOrderPickup(orderId) {
  try {
    const result = await query(
      `SELECT op.*, pl.name as location_name, pl.address_line_1, pl.city, pl.phone
       FROM order_pickups op
       LEFT JOIN pickup_locations pl ON op.location_id = pl.id
       WHERE op.order_id = $1`,
      [orderId]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching order pickup:', error);
    throw error;
  }
}

/**
 * Update pickup status (ready, picked_up, cancelled)
 */
async function updatePickupStatus(orderId, newStatus) {
  try {
    const validStatuses = ['pending', 'ready', 'picked_up', 'cancelled'];
    if (!validStatuses.includes(newStatus)) {
      return {
        success: false,
        message: 'Invalid pickup status'
      };
    }

    const result = await query(
      `UPDATE order_pickups 
       SET status = $2,
           picked_up_at = CASE WHEN $2 = 'picked_up' THEN NOW() ELSE picked_up_at END,
           updated_at = NOW()
       WHERE order_id = $1
       RETURNING *`,
      [orderId, newStatus]
    );

    if (result.rows.length === 0) {
      return {
        success: false,
        message: 'Order pickup not found'
      };
    }

    return {
      success: true,
      data: result.rows[0],
      message: `Pickup status updated to ${newStatus}`
    };
  } catch (error) {
    console.error('Error updating pickup status:', error);
    throw error;
  }
}

/**
 * Cancel order pickup
 */
async function cancelOrderPickup(orderId) {
  try {
    // Get pickup details to decrement location count
    const pickup = await query(
      `SELECT location_id FROM order_pickups WHERE order_id = $1`,
      [orderId]
    );

    if (pickup.rows.length === 0) {
      return {
        success: false,
        message: 'Order pickup not found'
      };
    }

    const locationId = pickup.rows[0].location_id;

    // Update status to cancelled
    await query(
      `UPDATE order_pickups 
       SET status = 'cancelled', updated_at = NOW()
       WHERE order_id = $1`,
      [orderId]
    );

    // Decrement location count
    if (locationId) {
      await query(
        `UPDATE pickup_locations 
         SET current_daily_pickups = GREATEST(0, current_daily_pickups - 1)
         WHERE id = $1`,
        [locationId]
      );
    }

    return {
      success: true,
      message: 'Order pickup cancelled'
    };
  } catch (error) {
    console.error('Error cancelling order pickup:', error);
    throw error;
  }
}

/**
 * Reset daily pickup counts (run daily via cron)
 */
async function resetDailyPickupCounts() {
  try {
    await query(
      `UPDATE pickup_locations SET current_daily_pickups = 0`
    );
    console.log('✅ Daily pickup counts reset');
  } catch (error) {
    console.error('Error resetting daily pickup counts:', error);
  }
}

module.exports = {
  initializeLocalPickupSchema,
  getActivePickupLocations,
  getPickupLocationById,
  createPickupLocation,
  setOrderPickup,
  getOrderPickup,
  updatePickupStatus,
  cancelOrderPickup,
  resetDailyPickupCounts
};
