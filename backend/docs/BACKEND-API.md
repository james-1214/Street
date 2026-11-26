# StyleLuxe Backend API (v1)

Base URL: `/api/v1`. All JSON responses use `{ success, data?, message? }`.

## Public catalogue

- `GET /home` – active homepage banners, categories, featured/best-seller/new-arrival products and featured collections.
- `GET /products?page=&limit=&search=&category=&minPrice=&maxPrice=&sort=` – active product catalogue.
- `GET /products/:idOrSlug` – product detail.
- `GET /categories` and `GET /categories/:idOrSlug` – active categories.
- `GET /collections` and `GET /collections/:idOrSlug` – active collections.
- `GET /banners` – active date-valid banners.
- `GET /offers` – active date-valid offers.
- `GET /reviews/product/:productId` – approved product reviews.

## Customer authentication and profile

- `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`.
- `PATCH /auth/change-password` (authenticated).
- `GET /users/me`, `PATCH /users/me`.
- `GET /addresses`, `POST /addresses`, `PATCH /addresses/:id`, `DELETE /addresses/:id`.

## Customer shopping

- `GET /cart`, `POST /cart/items` (`productId`, optional `variantId`, `quantity`), `PATCH /cart/items/:productId`, `DELETE /cart/items/:productId`, `DELETE /cart`.
- `GET /wishlist`, `POST /wishlist/:productId`, `DELETE /wishlist/:productId`.
- `POST /orders` (`addressId`, `paymentMethod`=`razorpay|cod`, optional `couponCode`) – creates order, reserves stock atomically, snapshots line items, and clears cart in a MongoDB transaction.
- `GET /orders/mine`, `GET /orders/:idOrOrderNumber`, `POST /orders/:id/cancel`, `POST /orders/:id/return` (7-day delivered-order return request).
- `POST /payments/create-order`, `POST /payments/verify` (Razorpay).
- `GET /tracking/:orderId`.
- `POST /reviews` – verified delivered-purchase review submission.
- `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`.
- `POST /coupons/validate` – checks coupon eligibility and returns discount preview.

## Admin (admin role required)

- Product list including archived: `GET /products/admin/all`. Products: `POST /products`, `PATCH /products/:id`, `DELETE /products/:id` (soft archive).
- Category list including archived: `GET /categories/admin/all`. Categories: `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` (soft archive).
- Collections: `GET /collections/admin/all`, `POST /collections`, `PATCH /collections/:id`, `DELETE /collections/:id` (soft archive).
- Banners: `GET /banners/admin/all`, `POST /banners`, `PATCH /banners/:id`, `DELETE /banners/:id` (soft archive).
- Offers: `GET /offers/admin/all`, `POST /offers`, `PATCH /offers/:id`, `DELETE /offers/:id` (soft archive).
- Coupons: `GET /coupons`, `POST /coupons`, `PATCH /coupons/:id`, `DELETE /coupons/:id` (soft archive).
- Inventory: `GET /inventory/low-stock`, `PATCH /inventory/:productId`, `PATCH /inventory/:productId/adjust`.
- Orders: `GET /orders`, `PATCH /orders/:id/status`, `PATCH /orders/:id/payment-status` (record COD payment receipt only).
- Tracking events: `POST /tracking/:orderId/events`.
- Reviews: `GET /reviews/admin/all`, `PATCH /reviews/:id/moderate`.
- Dashboard/customers: `GET /admin/dashboard`, `GET /admin/customers`, `PATCH /admin/customers/:id/status`.
- Payments: `GET /payments/admin`.
- Notifications: `POST /notifications/admin/broadcast`.
- Cloudinary signature: `POST /uploads/signature` with `{ folder: products|categories|collections|banners }`.

## Required environment variables

Copy `.env.example` to `.env` and set MongoDB and JWT secrets. Razorpay requires `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. Cloudinary direct signed uploads require `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.

## Important deployment notes

- Order placement uses MongoDB transactions. Use MongoDB Atlas or a replica-set deployment; a standalone MongoDB server does not support multi-document transactions.
- Configure the Razorpay webhook URL as `/api/v1/payments/webhook` and subscribe to `payment.captured`, `payment.failed`, and `order.paid`.
- The frontend uploads images directly to Cloudinary using the short-lived timestamp/signature response from `/uploads/signature`; never expose the Cloudinary API secret.
- Shipping fee is currently a fixed rule: free at a discounted merchandise total of INR 999 or above, otherwise INR 79. Replace this with shipping-zone/rate configuration before launch if needed.
- Refund execution (including Razorpay refund API), courier API integration, tax/GST invoice generation, and scheduled expiry/release of abandoned unpaid orders are not implemented in this development pass. Return requests can be submitted and reviewed through order status management.

## First admin account

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD` (minimum 12 characters) in the server environment, then run `npm run admin:create`. Remove those temporary variables after provisioning. The normal registration endpoint always creates customer accounts; clients cannot self-assign the admin role.

## Local development and verification

1. `npm install`
2. Copy `.env.example` to `.env` and configure MongoDB plus long random JWT secrets.
3. `npm run admin:create` after setting the temporary admin variables.
4. `npm run dev`
5. `npm test`

## Order lifecycle, refunds and inventory audit

- `POST /api/v1/orders/:id/return` — customer requests a return for a delivered order (7-day window).
- `POST /api/v1/orders/:id/approve-return` — admin approves the return and restocks the order quantities. Every restock is written to the inventory movement ledger.
- `POST /api/v1/refunds/orders/:orderId/request` — customer requests a full or partial refund after cancellation/approved return. Online refunds require a captured Razorpay payment; COD refunds are handled manually.
- `GET /api/v1/refunds/mine` — customer's refund requests.
- `GET /api/v1/refunds/admin` — admin refund queue.
- `POST /api/v1/refunds/:refundId/process` — admin submits a Razorpay refund. Final payment state is updated only after the gateway reports `refund.processed` (or returns an already-processed refund).
- `POST /api/v1/refunds/:refundId/mark-manual-refund-paid` — admin records an externally paid COD refund; this endpoint does not transfer money.
- `POST /api/v1/refunds/:refundId/reject` — admin rejects a pending refund request.
- `GET /api/v1/inventory/movements` — paginated inventory movement audit, optionally filtered by `productId`.
- `GET /api/v1/inventory/low-stock` — admin low-stock report.
- `PATCH /api/v1/inventory/:productId/adjust` — admin relative stock adjustment (`delta`, `reason`).
- `PATCH /api/v1/inventory/:productId` — admin stock correction (`stock`, `reason`).

All product stock changes must go through inventory endpoints after product creation. Product update requests that attempt to change stock are rejected so adjustments cannot bypass the audit ledger. MongoDB transactions require a replica set (MongoDB Atlas supports this).

## Automated checks

Run `npm test` (uses Node.js built-in test runner; Node 20+). Unit coverage includes order state transitions, refund-balance calculations, inventory adjustment validation, pagination/slug utilities, and Razorpay signature validation. The HTTP routing smoke test runs when runtime dependencies are installed. Database-backed workflows still require a MongoDB replica-set test database and gateway test credentials for integration verification.
