# StyleLuxe — Full Project Structure

Backend-first e-commerce starter.

Stack: React + Vite (later), Node.js + Express, MongoDB Atlas + Mongoose,
Cloudinary, Razorpay, Jest + Supertest, Hostinger KVM 2, Nginx, PM2, Cloudflare.

## Run backend
1. Install Node.js LTS.
2. Open terminal in `backend/`.
3. Copy `.env.example` to `.env` and set `MONGODB_URI`.
4. Run `npm install`.
5. Run `npm run dev`.
6. Check `http://localhost:5000/api/v1/health`.

## Status
This ZIP includes the full planned folder structure and a runnable Phase 1 foundation:
Express app, environment validation, MongoDB connection, middleware and health route.
Business modules are scaffolds only; they are not completed features or production-ready payment/order flows.

Never commit `.env`. Use a development database and Razorpay test keys until all security and payment tests pass.


## Phase 2
Authentication, profile, and address API implementation is included in `backend/src/modules`. See `docs/PHASE-2-AUTH-API.md` for setup and endpoint details. After updating, run `npm install` inside `backend` and add JWT secrets to `.env`.
