# StyleLuxe Phase 2 — Authentication & User Management

## Install
Run `npm install` in `backend` after replacing the project files with this package.

## Environment
Copy `.env.example` to `.env`. Keep the existing MongoDB URI and add two independent random secrets:
- `JWT_ACCESS_SECRET`: at least 32 characters
- `JWT_REFRESH_SECRET`: at least 32 characters

Generate secure values in PowerShell:
```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Run it twice and use a different value for each secret.

## Endpoints (prefix `/api/v1`)
- `POST /auth/register` — `{ name, email, phone?, password }`
- `POST /auth/login` — `{ email, password }`
- `POST /auth/refresh` — rotates the HTTP-only refresh cookie
- `POST /auth/logout` — revokes current refresh session
- `PATCH /auth/change-password` — Bearer access token; `{ currentPassword, newPassword }`
- `GET /users/me` — Bearer access token
- `PATCH /users/me` — `{ name?, phone? }`
- `GET /addresses`
- `POST /addresses`
- `PATCH /addresses/:id`
- `DELETE /addresses/:id`

Address body:
`{ fullName, phone, line1, line2?, landmark?, city, state, postalCode, country?, type?, isDefault? }`

## Authentication flow
Registration/login return a short-lived access token in JSON and set a refresh token in an HTTP-only cookie. Send the access token as `Authorization: Bearer <token>`. For browser fetch requests, use `credentials: 'include'`; refresh and logout rely on the cookie. Refresh tokens are random opaque values, stored only as SHA-256 hashes, and rotated on refresh. Passwords are bcrypt-hashed.

## Roles
Public registration always creates `customer`; it never accepts a role. To promote a trusted account to admin, do it manually through a secure database/admin process. Do not expose role assignment through public APIs.

## Important production notes
Use HTTPS in production. Configure the exact frontend origin. Review cookie `sameSite`/domain settings if frontend and API are on different sites. Add CSRF protection if cross-site cookies are required. Email verification, password reset, MFA, and account lockout are not included in this phase.
