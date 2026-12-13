// Amounts are integer cents.
const DISCOUNTS = { SAVE10: 0.1, HALF: 0.5 };

function subtotal(items) {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function applyDiscount(totalCents, code) {
  const rate = DISCOUNTS[code];
  if (!rate) return totalCents;
  return totalCents - Math.floor(totalCents * rate);
}

function formatMoney(cents) {
  return '$' + (cents / 100).toFixed(2);
}

module.exports = { subtotal, applyDiscount, formatMoney };
