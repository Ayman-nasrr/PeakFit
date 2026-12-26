# Section 6 — D4 Mini Cart (UI State)

## Official requirement
- Header cart icon with item count and subtotal.
- Cart state kept in local state or localStorage.

## Implemented
- Header cart trigger shows total quantities and subtotal.
- Mini-cart panel shows product image, name, selected variant, unit price, quantity controls and line total.
- Same product + same variant merges into a single line; different variants remain separate.
- Increase/decrease, remove and clear actions update totals immediately.
- Empty-cart state appears after the final line is removed.
- In the standalone Section 6 demo, guest cart state persists under `peakfit-mini-cart-v1` in localStorage across refresh and navigation. In the integrated Sections 7–8 edition, authenticated customer carts are loaded from and persisted to SQL Server; any pre-login guest cart is merged into the account cart after sign-in.
- Storage events synchronize other tabs.
- Cart consumes D2's `pf:add-to-cart` CustomEvent.
- Available stock is included in the event and enforced when merging or changing cart quantities.
- Cart toggle, close, Escape handling and controls have accessible labels.
- Subtotal is the sum of unit price × quantity. Shipping/payment is not calculated in this preview.

## Files
- `js/cart/cart-store.js`: guest localStorage and signed-in SQL Server cart state, item merge/update/remove/clear, count and subtotal.
- `js/cart/cart-ui.js`: D2 event integration and mini-cart rendering.
- `js/components/site-header.js`: Header cart and panel markup; authenticated navigation also displays a Log out button that calls the existing logout API.
- `css/section6.css`: mini-cart appearance and responsive styles.
- `js/pages/product-details.js`: dispatches product data, variant, quantity and available stock.
- `evidence/test_d4_mini_cart.py`: Chromium tests.

## Automated verification — PASS
Latest successful workflow:
https://github.com/Ayman-nasrr/PeakFit-Sports-Ecommerce/actions/runs/47418285692

The browser tests passed:
- D2 Add to Cart event updates header count and subtotal.
- Mini-cart panel displays products, variants and line totals.
- Increase/decrease updates totals.
- Same product + same variant merges; different variants remain separate.
- Remove item recalculates the summary.
- localStorage survives refresh and page navigation.
- Clear cart resets the state and empty-cart view.
- Storage event synchronizes other tabs.
- No uncaught JavaScript page errors.

## Scope boundary
The Section 6 deliverable is a front-end mini-cart preview and remains usable without a backend through guest localStorage. In the integrated Sections 7–8 SQL Server edition, signed-in customer cart lines (including the selected product variant) are persisted server-side. The original Section 6 mini-cart deliverable does not reserve inventory, create orders, calculate shipping or process payments. The integrated Sections 7–8 SQL Server edition adds these operations in the customer checkout workflow; see `../../CHECKOUT_SETUP_GUIDE.md`.
