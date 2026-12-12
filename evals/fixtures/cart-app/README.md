# cart-app

Small shopping-cart library. Amounts are integer cents.

- `subtotal(items)` sums `price * qty`.
- `applyDiscount(totalCents, code)` applies a discount code. Codes are case-insensitive.
- `formatMoney(cents)` renders `$12.34`.

Run the tests with `npm test`.
