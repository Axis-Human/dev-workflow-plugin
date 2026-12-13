# Discount policy

- Discount codes are case-insensitive: `save10` and `SAVE10` are the same code.
- Discounts are rounded down to the cent in the customer's favor: the amount taken off is `Math.floor(total * rate)`.
- Only one code applies per order. Stacking codes is not supported.
