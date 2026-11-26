# StreetRage Simple Backend – Completion Audit

## Scope
This backend supports a lightweight single-product-per-order store workflow:
1. Admin logs in.
2. Admin creates, edits, lists, and archives products.
3. Customer browses active products and creates an order.
4. API saves the order and reserves stock.
5. API returns a WhatsApp click-to-chat URL with the order details prefilled.
6. Customer manually taps Send in WhatsApp.
7. Admin replies in their normal WhatsApp app.
8. Admin views the saved order and updates its status in the admin dashboard.

## Fixes applied in this package
- Moved the specific admin product-list route before `/:id` so Express does not treat `admin` as a product ID.
- Corrected the 24-character MongoDB ObjectId validation expression for customer product IDs.
- Escaped user search text before using it in a MongoDB regular expression.
- Added bounded pagination and optional status filtering to the admin order list.
- Added explicit order status transition rules; terminal states cannot be reopened and invalid jumps are rejected.
- Wrapped stock deduction + order creation in a MongoDB transaction.
- Wrapped cancellation status change + stock restoration in a MongoDB transaction, preventing duplicate stock restoration on repeated cancellation requests.
- Added tests for the order lifecycle rules.
- Updated README to remove an order lookup endpoint that is not implemented and document actual response fields and transaction requirements.

## Automated verification performed in this build environment
- WhatsApp URL tests: passed.
- Order lifecycle tests: passed.
- Total: 5 passed, 0 failed.
- JavaScript syntax checks for modified product and order route modules: passed.
- Full dependency installation timed out in this build environment, so full HTTP/MongoDB integration tests were not run here.

## Required verification on the user's machine
1. Replace the backend source with this package while preserving the user's `.env` file (do not overwrite or share it).
2. Run `npm install`.
3. Run `npm test`.
4. Restart API and verify admin login, product listing, order creation, WhatsApp URL, admin order list, status progression, and cancellation stock restoration.
5. MongoDB must support transactions. MongoDB Atlas clusters support replica-set transactions; a standalone local MongoDB server does not. If transactions are unsupported, the API will return an error rather than silently perform a non-atomic stock/order update.

## Not included / not claimed complete
- Customer login or customer order-history authentication.
- Payment gateway integration. `cod`, `upi`, and `other` are labels only; they do not process payments.
- WhatsApp Business Cloud API, automatic sending, inbound webhook, or dashboard chat inbox. The current flow is a prefilled WhatsApp link and customer-initiated send.
- Image upload storage. Product `imageUrl` is a URL field; provide a hosted image URL.
- Shipping carrier integration, tax/GST invoice generation, email/SMS notifications, multi-item cart checkout, coupons, or multi-warehouse inventory.
- Production deployment and live end-to-end verification.

## Frontend readiness
The backend is ready for frontend integration for the agreed simple workflow after the user's local `npm test` and MongoDB transaction checks pass. The frontend must open the returned `data.whatsappUrl` after a successful order response and must not independently calculate product prices or order totals.
