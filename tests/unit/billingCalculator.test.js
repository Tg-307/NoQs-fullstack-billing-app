const {
  roundCurrency,
  calculateSubtotal,
  applyDiscount,
  calculateTax,
  calculateSplitTotal,
  calculateBill,
} = require('../../src/utils/billingCalculator');

describe('Phase 1: Unit Validation Architecture - Billing Calculators', () => {
  describe('roundCurrency', () => {
    test('rounds floating-point edge cases to 2 decimal places', () => {
      expect(roundCurrency(0.1 + 0.2)).toBe(0.3);
      expect(roundCurrency(1.005)).toBe(1.01);
      expect(roundCurrency(19.994)).toBe(19.99);
    });

    test('throws TypeError for non-finite or non-numeric inputs', () => {
      expect(() => roundCurrency(NaN)).toThrow(TypeError);
      expect(() => roundCurrency(Infinity)).toThrow(TypeError);
      expect(() => roundCurrency('10.00')).toThrow(TypeError);
    });
  });

  describe('calculateSubtotal', () => {
    test('computes subtotal for multiple items accurately', () => {
      const items = [
        { name: 'Burger', price: 12.5, quantity: 2 },
        { name: 'Fries', price: 4.25, quantity: 3 },
      ];
      expect(calculateSubtotal(items)).toBe(37.75);
    });

    test('returns 0 for an empty item list', () => {
      expect(calculateSubtotal([])).toBe(0);
    });

    test('throws on non-array, missing fields, or negative values', () => {
      expect(() => calculateSubtotal('invalid')).toThrow(TypeError);
      expect(() => calculateSubtotal([{ price: '10', quantity: 1 }])).toThrow(TypeError);
      expect(() => calculateSubtotal([{ price: -5, quantity: 1 }])).toThrow(RangeError);
      expect(() => calculateSubtotal([{ price: 5, quantity: -2 }])).toThrow(RangeError);
    });
  });

  describe('applyDiscount', () => {
    test('returns unchanged total when no discount is provided', () => {
      expect(applyDiscount(100, null)).toEqual({
        discountAmount: 0,
        discountedTotal: 100,
      });
    });

    test('applies percentage discount accurately', () => {
      expect(applyDiscount(250, { type: 'percentage', value: 15 })).toEqual({
        discountAmount: 37.5,
        discountedTotal: 212.5,
      });
    });

    test('applies fixed discount and caps it at the subtotal amount', () => {
      expect(applyDiscount(80, { type: 'fixed', value: 25 })).toEqual({
        discountAmount: 25,
        discountedTotal: 55,
      });
      expect(applyDiscount(40, { type: 'fixed', value: 100 })).toEqual({
        discountAmount: 40,
        discountedTotal: 0,
      });
    });

    test('throws on invalid discount types or out-of-range values', () => {
      expect(() => applyDiscount(-10, null)).toThrow(RangeError);
      expect(() => applyDiscount(100, { type: 'percentage', value: 110 })).toThrow(RangeError);
      expect(() => applyDiscount(100, { type: 'fixed', value: -5 })).toThrow(RangeError);
      expect(() => applyDiscount(100, { type: 'coupon', value: 10 })).toThrow(TypeError);
    });
  });

  describe('calculateTax', () => {
    test('calculates tax addition and total with tax', () => {
      expect(calculateTax(100, 18)).toEqual({
        taxAmount: 18,
        totalWithTax: 118,
      });
      expect(calculateTax(75.5, 8.25)).toEqual({
        taxAmount: 6.23,
        totalWithTax: 81.73,
      });
    });

    test('handles zero tax rate', () => {
      expect(calculateTax(50, 0)).toEqual({
        taxAmount: 0,
        totalWithTax: 50,
      });
    });

    test('throws on negative taxable amount or negative tax rate', () => {
      expect(() => calculateTax(-1, 10)).toThrow(RangeError);
      expect(() => calculateTax(100, -5)).toThrow(RangeError);
    });
  });

  describe('calculateSplitTotal', () => {
    test('splits evenly when divisible', () => {
      expect(calculateSplitTotal(120, 4)).toEqual({
        splitCount: 4,
        basePerPerson: 30,
        shares: [30, 30, 30, 30],
      });
    });

    test('distributes leftover cents across initial participants so shares sum exactly to total', () => {
      const result = calculateSplitTotal(100, 3);
      expect(result).toEqual({
        splitCount: 3,
        basePerPerson: 33.33,
        shares: [33.34, 33.33, 33.33],
      });
      const sum = result.shares.reduce((acc, s) => roundCurrency(acc + s), 0);
      expect(sum).toBe(100);
    });

    test('handles zero total and single-person split', () => {
      expect(calculateSplitTotal(0, 3)).toEqual({
        splitCount: 3,
        basePerPerson: 0,
        shares: [0, 0, 0],
      });
      expect(calculateSplitTotal(45.67, 1)).toEqual({
        splitCount: 1,
        basePerPerson: 45.67,
        shares: [45.67],
      });
    });

    test('throws on invalid splitCount or negative total', () => {
      expect(() => calculateSplitTotal(100, 0)).toThrow(RangeError);
      expect(() => calculateSplitTotal(100, 2.5)).toThrow(RangeError);
      expect(() => calculateSplitTotal(-10, 2)).toThrow(RangeError);
    });
  });

  describe('calculateBill (full pipeline)', () => {
    test('computes subtotal, discount, tax, and split end-to-end', () => {
      const result = calculateBill({
        items: [
          { name: 'Pizza', price: 20, quantity: 2 },
          { name: 'Soda', price: 5, quantity: 4 },
        ],
        discount: { type: 'percentage', value: 10 },
        taxRate: 10,
        splitCount: 3,
      });

      expect(result).toEqual({
        subtotal: 60,
        discountAmount: 6,
        discountedSubtotal: 54,
        taxRate: 10,
        taxAmount: 5.4,
        total: 59.4,
        split: {
          splitCount: 3,
          basePerPerson: 19.8,
          shares: [19.8, 19.8, 19.8],
        },
      });
    });
  });
});
