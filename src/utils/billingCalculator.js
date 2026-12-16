/**
 * Core business logic calculators for the NoQs Billing Platform.
 * Handles item subtotals, percentage/fixed discounts, tax additions,
 * and cent-accurate split-billing totals.
 */

function roundCurrency(value) {
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
    throw new TypeError('Currency value must be a finite number');
  }
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates the subtotal for an array of line items.
 * @param {Array<{name?: string, price: number, quantity: number}>} items
 * @returns {number}
 */
function calculateSubtotal(items) {
  if (!Array.isArray(items)) {
    throw new TypeError('Items must be an array');
  }
  if (items.length === 0) {
    return 0;
  }

  let subtotal = 0;
  for (const item of items) {
    if (!item || typeof item.price !== 'number' || typeof item.quantity !== 'number') {
      throw new TypeError('Each item must have numeric price and quantity');
    }
    if (item.price < 0 || item.quantity < 0) {
      throw new RangeError('Item price and quantity cannot be negative');
    }
    subtotal += item.price * item.quantity;
  }

  return roundCurrency(subtotal);
}

/**
 * Applies a percentage or fixed discount to an amount.
 * @param {number} amount
 * @param {{type: 'percentage' | 'fixed', value: number} | null | undefined} discount
 * @returns {{discountAmount: number, discountedTotal: number}}
 */
function applyDiscount(amount, discount) {
  if (typeof amount !== 'number' || amount < 0) {
    throw new RangeError('Amount must be a non-negative number');
  }

  if (!discount) {
    return {
      discountAmount: 0,
      discountedTotal: roundCurrency(amount),
    };
  }

  const { type, value } = discount;
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0) {
    throw new RangeError('Discount value must be a non-negative number');
  }

  let discountAmount = 0;
  if (type === 'percentage') {
    if (value > 100) {
      throw new RangeError('Percentage discount cannot exceed 100');
    }
    discountAmount = roundCurrency((amount * value) / 100);
  } else if (type === 'fixed') {
    discountAmount = roundCurrency(Math.min(value, amount));
  } else {
    throw new TypeError("Discount type must be 'percentage' or 'fixed'");
  }

  const discountedTotal = roundCurrency(Math.max(0, amount - discountAmount));
  return { discountAmount, discountedTotal };
}

/**
 * Calculates tax amount and post-tax total.
 * @param {number} amount
 * @param {number} taxRate Percentage (e.g., 18 for 18%)
 * @returns {{taxAmount: number, totalWithTax: number}}
 */
function calculateTax(amount, taxRate = 0) {
  if (typeof amount !== 'number' || amount < 0) {
    throw new RangeError('Taxable amount must be a non-negative number');
  }
  if (typeof taxRate !== 'number' || Number.isNaN(taxRate) || taxRate < 0) {
    throw new RangeError('Tax rate must be a non-negative number');
  }

  const taxAmount = roundCurrency((amount * taxRate) / 100);
  const totalWithTax = roundCurrency(amount + taxAmount);
  return { taxAmount, totalWithTax };
}

/**
 * Splits a total amount across `splitCount` participants with cent-accurate distribution.
 * @param {number} totalAmount
 * @param {number} splitCount
 * @returns {{splitCount: number, basePerPerson: number, shares: number[]}}
 */
function calculateSplitTotal(totalAmount, splitCount = 1) {
  if (typeof totalAmount !== 'number' || totalAmount < 0) {
    throw new RangeError('Total amount must be a non-negative number');
  }
  if (!Number.isInteger(splitCount) || splitCount < 1) {
    throw new RangeError('Split count must be an integer >= 1');
  }

  const totalCents = Math.round(roundCurrency(totalAmount) * 100);
  const baseCents = Math.floor(totalCents / splitCount);
  const remainderCents = totalCents % splitCount;

  const shares = Array.from({ length: splitCount }, (_, idx) => {
    const cents = baseCents + (idx < remainderCents ? 1 : 0);
    return cents / 100;
  });

  return {
    splitCount,
    basePerPerson: baseCents / 100,
    shares,
  };
}

/**
 * Full billing calculation pipeline: subtotal -> discount -> tax -> split.
 */
function calculateBill({ items = [], discount = null, taxRate = 0, splitCount = 1 }) {
  const subtotal = calculateSubtotal(items);
  const { discountAmount, discountedTotal } = applyDiscount(subtotal, discount);
  const { taxAmount, totalWithTax } = calculateTax(discountedTotal, taxRate);
  const split = calculateSplitTotal(totalWithTax, splitCount);

  return {
    subtotal,
    discountAmount,
    discountedSubtotal: discountedTotal,
    taxRate,
    taxAmount,
    total: totalWithTax,
    split,
  };
}

module.exports = {
  roundCurrency,
  calculateSubtotal,
  applyDiscount,
  calculateTax,
  calculateSplitTotal,
  calculateBill,
};
