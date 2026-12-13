const test = require('node:test');
const assert = require('node:assert');
const { subtotal, applyDiscount, formatMoney } = require('../src/cart');

test('subtotal sums price times quantity', () => {
  assert.strictEqual(subtotal([{ price: 250, qty: 2 }, { price: 100, qty: 1 }]), 600);
});

test('SAVE10 takes 10% off', () => {
  assert.strictEqual(applyDiscount(1000, 'SAVE10'), 900);
});

test('unknown codes leave the total unchanged', () => {
  assert.strictEqual(applyDiscount(1000, 'NOPE'), 1000);
});

test('formatMoney prints dollars with two decimals', () => {
  assert.strictEqual(formatMoney(1234), '$12.34');
});
