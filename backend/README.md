# StreetRage – Simple Store Backend

A small REST API for a product store with:
- Public product browsing
- Admin login
- Admin product create/update/archive
- Customer order placement with customer details and delivery address
- Stock decrement when an order is placed and stock restoration if an admin cancels it
- Admin order list and order-status updates
- WhatsApp click-to-chat order message to the store admin

## Important WhatsApp behavior

This version uses a `https://wa.me/` click-to-chat URL. After placing an order, the frontend receives `data.whatsappUrl` and should open it. WhatsApp opens with the order message prefilled; the customer must tap **Send**. The admin replies from WhatsApp.

This is not an unattended automatic WhatsApp message and it does not create a WhatsApp inbox inside the admin dashboard. For those features, integrate Meta WhatsApp Business Cloud API, approved templates where required, and inbound webhooks.

## Requirements
- Node.js 20+
- MongoDB Atlas or a MongoDB deployment
- WhatsApp number for the store in international digits only, e.g. `919876543210` (no `+`, spaces, or hyphens)

## Setup
1. Copy `.env.example` to `.env`.
2. Fill `MONGODB_URI`, a random `JWT_SECRET` (32+ characters), admin email/password, frontend origin, and WhatsApp admin number.
3. Install dependencies: `npm install`
4. Create/update the admin: `npm run admin:create`
5. Start development server: `npm run dev`

API base URL: `http://localhost:5000/api/v1`

Never upload `.env` or share its secrets. The `.env` file is ignored by Git.

## API endpoints

### Public
- `GET /health`
- `GET /products`
- `GET /products/:id`
- `POST /orders` – creates an order and returns `whatsappUrl`

### Admin
Send `Authorization: Bearer <token>` after login.
- `POST /auth/login` (also `POST /auth/admin/login`) – `{ "email": "...", "password": "..." }`; response returns `data.token` and `data.accessToken`
- `GET /admin/dashboard`
- `GET /products/admin/list/all`
- `POST /products`
- `PATCH /products/:id`
- `DELETE /products/:id` – archives product
- `GET /orders/admin/all?page=1&limit=25&status=pending` – paginated order list with optional status filter
- `GET /orders/admin/:id`
- `PATCH /orders/admin/:id/status` – `{ "orderStatus": "confirmed" }`, optional `paymentStatus` and `adminNote`

### Product create example
```json
{
  "name": "Classic Blue Shirt",
  "description": "Cotton casual shirt",
  "imageUrl": "https://example.com/shirt.jpg",
  "price": 799,
  "stock": 25,
  "isActive": true
}
```

### Customer order example
```json
{
  "name": "Customer Name",
  "phone": "9876543210",
  "email": "customer@example.com",
  "shippingAddress": "House, street, city, state, PIN",
  "productId": "PRODUCT_MONGODB_ID",
  "quantity": 1,
  "paymentMethod": "cod"
}
```

Order response contains:
```json
{
  "success": true,
  "data": {
    "order": {},
    "whatsappUrl": "https://wa.me/...",
    "whatsappConfigured": true
  }
}
```

Frontend should redirect/open `whatsappUrl` after showing the order confirmation. Do not generate the WhatsApp message on the client from untrusted product prices; use the backend-returned URL.

## Order statuses
`pending → confirmed → processing → shipped → delivered`
Orders can be cancelled while pending, confirmed, or processing. Delivered and cancelled orders are closed. Invalid jumps are rejected. Order creation (stock deduction + order record) and cancellation (status update + stock restoration) use MongoDB transactions, so use MongoDB Atlas or a replica-set deployment that supports transactions.

## Production notes
- Use HTTPS and a strong unique JWT secret.
- Restrict `FRONTEND_ORIGIN` to the real frontend domain.
- Add OTP verification before public order lookup; ideally use authenticated customer accounts for order history.
- For paid online orders, integrate a payment gateway and only mark orders paid after server-side verification.
- Keep MongoDB transactions enabled for atomic order creation and cancellation. Add audit logs, customer OTP/order ownership verification, monitoring, and backups before public production launch.
- Configure MongoDB backups and monitoring.
- This package does not include the frontend dashboard or a WhatsApp Cloud API inbox.

## Additional documentation
- [API contract](docs/API-CONTRACT.md)
- [Backend audit and known limitations](BACKEND-AUDIT.md)


## StreetRage product image views
Products support `frontImageUrl`, `sideImageUrl`, and `backImageUrl` for the StreetRage hanger-style product rail. These are optional public image URLs. Existing `imageUrl` remains the fallback for older records. Restart the API after updating the backend files.
