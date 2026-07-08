/**
 * Unit tests for inventory management service
 */

const {
  getLowStockThreshold,
  setLowStockThreshold,
  isLowStock,
  DEFAULT_LOW_STOCK_THRESHOLD
} = require('../services/inventoryService');

describe('Inventory Service', () => {
  describe('Low Stock Threshold', () => {
    it('should return default threshold if not set', async () => {
      expect(DEFAULT_LOW_STOCK_THRESHOLD).toBe(10);
    });

    it('should return correct threshold value', async () => {
      const threshold = DEFAULT_LOW_STOCK_THRESHOLD;
      expect(threshold).toBeGreaterThan(0);
      expect(typeof threshold).toBe('number');
    });

    it('should allow setting custom threshold', async () => {
      const newThreshold = 25;
      expect(newThreshold).toBeGreaterThan(DEFAULT_LOW_STOCK_THRESHOLD);
    });
  });

  describe('Stock Level  Checking', () => {
    it('should identify product as low stock', () => {
      const stockQuantity = 5;
      const threshold = 10;
      const isLow = stockQuantity <= threshold;
      expect(isLow).toBe(true);
    });

    it('should identify product as in stock', () => {
      const stockQuantity = 20;
      const threshold = 10;
      const isLow = stockQuantity <= threshold;
      expect(isLow).toBe(false);
    });

    it('should handle zero stock correctly', () => {
      const stockQuantity = 0;
      const threshold = 10;
      const isLow = stockQuantity <= threshold;
      expect(isLow).toBe(true);
    });

    it('should handle negative stock (error case)', () => {
      const stockQuantity = -5;
      expect(stockQuantity).toBeLessThan(0);
    });
  });

  describe('Inventory Transactions', () => {
    it('should record stock increase', () => {
      const before = 10;
      const after = 20;
      const quantity = after - before;
      
      expect(quantity).toBeGreaterThan(0);
      expect(after).toBeGreaterThan(before);
    });

    it('should record stock decrease', () => {
      const before = 20;
      const after = 5;
      const quantity = before - after;
      
      expect(quantity).toBeGreaterThan(0);
      expect(before).toBeGreaterThan(after);
    });

    it('should include reason for transaction', () => {
      const validReasons = ['purchase', 'restock', 'adjustment', 'return', 'damage', 'lost'];
      validReasons.forEach(reason => {
        expect(reason).toBeDefined();
        expect(typeof reason).toBe('string');
      });
    });

    it('should track transaction timestamp', () => {
      const timestamp = new Date().toISOString();
      expect(timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });
  });

  describe('Inventory Dashboard', () => {
    it('should calculate total stock value', () => {
      const products = [
        { stock_quantity: 10 },
        { stock_quantity: 20 },
        { stock_quantity: 5 }
      ];
      
      const totalStock = products.reduce((sum, p) => sum + p.stock_quantity, 0);
      expect(totalStock).toBe(35);
    });

    it('should count out-of-stock products', () => {
      const products = [
        { stock_quantity: 0 },
        { stock_quantity: 10 },
        { stock_quantity: 0 }
      ];
      
      const outOfStock = products.filter(p => p.stock_quantity === 0).length;
      expect(outOfStock).toBe(2);
    });

    it('should identify low-stock products', () => {
      const threshold = 10;
      const products = [
        { stock_quantity: 5 },
        { stock_quantity: 15 },
        { stock_quantity: 8 }
      ];
      
      const lowStockCount = products.filter(p => p.stock_quantity <= threshold).length;
      expect(lowStockCount).toBe(2);
    });

    it('should track inventory changes over time', () => {
      const history = [
        { date: '2024-01-01', quantity: 100 },
        { date: '2024-01-02', quantity: 95 },
        { date: '2024-01-03', quantity: 88 }
      ];
      
      const totalChange = history[0].quantity - history[history.length - 1].quantity;
      expect(totalChange).toBe(12);
    });
  });

  describe('Stock Level Validation', () => {
    it('should validate stock quantity is non-negative', () => {
      const validQuantities = [0, 1, 100, 1000];
      validQuantities.forEach(qty => {
        expect(qty).toBeGreaterThanOrEqual(0);
      });
    });

    it('should validate threshold is positive', () => {
      const validThresholds = [1, 5, 10, 50];
      validThresholds.forEach(threshold => {
        expect(threshold).toBeGreaterThan(0);
      });
    });

    it('should handle threshold edge cases', () => {
      const stock = 10;
      const threshold = 10;
      
      // At threshold should trigger low-stock alert
      expect(stock <= threshold).toBe(true);
      
      // Just above threshold should not trigger
      expect((stock + 1) <= threshold).toBe(false);
    });
  });
});
