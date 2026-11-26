# StyleLuxe Architecture

Browser -> Cloudflare DNS/CDN -> React frontend (Cloudflare Pages) -> HTTPS API ->
Nginx on Hostinger KVM 2 -> Node.js/Express modular monolith -> MongoDB Atlas.

External integrations:
- Cloudinary: product image storage and transformations.
- Razorpay: payment order creation, server-side verification and webhooks.
- Notification provider: choose later based on free-tier availability.

Modules: auth, users, addresses, categories, products, inventory, cart, wishlist,
coupons, orders, payments, tracking, reviews, admin, notifications.

Use a modular monolith first. Add indexes, bounded pagination, connection pooling,
CDN images, request limits, structured logs and monitoring. Add Redis/queues only
when measured usage justifies the operational cost. Do not host MongoDB on the app VPS.

Production controls: HTTPS, strict CORS, server-side secrets, verified/idempotent
payment webhooks, atomic inventory reservation, backups and tested restore procedures.
