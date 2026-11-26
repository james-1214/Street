# StreetRage API Contract

Base URL: `http://localhost:5000/api/v1`

## Authentication

### Admin login
`POST /auth/login` (also supported: `POST /auth/admin/login`)

Request:
```json
{ "email": "admin@example.com", "password": "your-password" }
```

Response includes `data.token` and `data.admin`. Send the token as `Authorization: Bearer <token>` for admin endpoints.

## Public product APIs
- `GET /products` – active products; optional `?search=shirt`.
- `GET /products/:id` – active product details.

## Admin product APIs
- `GET /products/admin/list/all` – all products, including archived products.
- `POST /products` – create product.
- `PATCH /products/:id` – update product fields.
- `DELETE /products/:id` – archive product (sets `isActive` false).

Create request example:
```json
{
  "name": "Classic Blue Shirt",
  "description": "Premium cotton casual shirt",
  "imageUrl": "https://example.com/shirt.jpg",
  "price": 799,
  "stock": 25,
  "isActive": true
}
```

## Customer orders
`POST /orders`

Request:
```json
{
  "name": "Customer Name",
  "phone": "9876543210",
  "email": "customer@example.com",
  "shippingAddress": "House, street, city, state, PIN",
  "productId": "24-character-product-object-id",
  "quantity": 1,
  "paymentMethod": "cod"
}
```

The server reads the current product price and stock from MongoDB. It does not accept a price or total from the customer. On success, response includes `data.order`, `data.whatsappUrl`, and `data.whatsappConfigured`. The frontend should open the returned URL; the customer must tap Send in WhatsApp.

## Admin orders
All require admin bearer token.
- `GET /orders/admin/all?page=1&limit=25&status=pending`
- `GET /orders/admin/:id`
- `PATCH /orders/admin/:id/status`

Status request example:
```json
{ "orderStatus": "confirmed", "adminNote": "Confirmed with customer" }
```

Allowed transitions:
- `pending` → `confirmed` or `cancelled`
- `confirmed` → `processing` or `cancelled`
- `processing` → `shipped` or `cancelled`
- `shipped` → `delivered`
- `delivered` and `cancelled` are terminal

Cancelling an order restores the reserved stock once, within the same MongoDB transaction as the status update.

## Admin dashboard
- `GET /admin/dashboard` – active product count, total order count, pending order count, and paid-order revenue aggregate.

## Health
- `GET /health` – API process health only; it does not independently prove MongoDB is connected. The server connects to MongoDB before listening.


### Product three-view imagery (StreetRage storefront)
Product create/update accepts optional `frontImageUrl`, `sideImageUrl`, and `backImageUrl` public HTTPS image URLs. `imageUrl` remains the fallback/legacy main image. The storefront uses these three views for a GSAP-assisted hover presentation. Existing products remain compatible; their `imageUrl` is used for all views until the admin adds the additional URLs.
