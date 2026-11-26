# STREETRAGE — Phase 0 Audit

Scope: frontend.zip only (no backend, no .env). Static analysis + successful `vite build`. No live-browser pass; visual findings are code-derived and need screenshot confirmation in Phase 1. Nothing in the project was changed.

## 1. Architecture
- React 18, Vite 6, react-router-dom 6, gsap (+ScrollTrigger), lucide-react. No state lib, no three.js, no tests.
- Routes: `/`, `/admin/login`, `/admin`, `*`. No product/shop/cart/success pages.
- App.jsx holds Storefront, ProductCard, ProductDetail, CheckoutModal and all GSAP code.
- styles.css: five stacked override layers, pervasive !important.
- Cart/wishlist are useState only (lost on refresh).

## 2. Frontend–backend integration
| Purpose | Call |
|---|---|
| Catalogue/search | GET /products?search= |
| Admin login | POST /auth/login (accessToken or token) |
| Dashboard | GET /admin/dashboard |
| Admin products | GET /products/admin/list/all; POST /products; PATCH/DELETE /products/:id |
| Admin orders | GET /orders/admin/all?page=1&limit=100; PATCH /orders/admin/:id/status |
| Checkout | POST /orders -> data.whatsappUrl |

Product fields read: _id, name, slug, description, price, stock, isActive, imageUrl, frontImageUrl, sideImageUrl, backImageUrl.
Order body: name, phone, email, shippingAddress, paymentMethod, productId, quantity.

Risks: side/back image persistence unverified (README says schema update needed); selected size never sent to /orders; one product per order (backend limit); no GET /products/:id usage (do not assume it exists); admin token in localStorage under legacy key `styleluxe_admin_token`; auth failure detected by regex on error text.

## 3. Visual / behavior problems
Hero: model-hero.png is 912x510 with fake navbar and bottom strip baked in; copy overlaps the model; caption sits on baked strip; duplicate sizing rules.
Campaign: light-banner.png 1672x400 with baked UI, cropped to ~1/3 by object-fit:cover; "Own your street" duplicated with showroom.
Fonts: `font-synthesis:none` + only upright DM Sans 400-700 loaded => italic headings/logo likely upright; weights 900/1000 cap at 700.
Theme: late CSS block forces dark theme to the light palette; detail modal always dark, cart/checkout always light; typo selector `.root[data-theme="light"]`; theme applied only in Header (admin direct visit unthemed); no pre-paint script (flash).
GSAP: effect runs at mount before products load, so card/showroom reveals never fire and pointer-tilt never attaches; no ScrollTrigger.refresh(); "3D" is a flat tilt, dead on touch.
Images/data: images fallback makes every product claim "3 VIEWS" with duplicate thumbs; cards bypass ProductImage fallback; fallback is generic Unsplash labelled "StyleLuxe"; cart/admin use imageUrl only; inconsistent ratios; no width/height/lazy; no category data.
Layout: rail arrows (left:-18px) clipped by overflow:hidden; heading capped at 1450px but rail is not; stacked 85-100px paddings; no overflow-x guard.
Small: footer logo renders "STREET"; /#anchors reload the page; admin link hidden on mobile; hard-coded "MONDAY" and "SA" in admin; StyleLuxe naming leftovers; ~8MB unused PNGs; used PNGs unoptimized.
Performance: heavy drop-shadow/backdrop-filter; preserve-3d flattened by overflow; parallax on large image; hover setInterval not cleaned on unmount.

## 4. Reusable
api.js (keep contract), all admin logic, checkout/WhatsApp flow, cart guard logic, theme/menu logic, CartDrawer logic, ProductImage concept, hover view-swap idea, GSAP/ScrollTrigger setup.

## 5. Needs redesign
Hero, showroom, campaign, theme/CSS system, product card + rail (uniform ratio), product detail (modal -> page), footer/logo, motion system, admin polish, App.jsx split.

## 6. Missing
Product URLs, persisted cart/wishlist, categories/filters/sort, size in orders, confirmation page, skeletons, error boundary, SEO, image pipeline, accessibility (focus trap, Esc), admin upload/pagination/order detail, real 3D assets.

## 7. Dependency plan (nothing installed)
Have: react, react-router-dom, gsap+ScrollTrigger, lucide-react.
Likely add: @gsap/react; sharp (dev script for WebP/AVIF).
Optional (if real 3D approved): three, @react-three/fiber, @react-three/drei (lazy-loaded).
Skip: Tailwind, smooth-scroll libs, state libs.

## 8. Phase plan
1 Stabilize (split code/CSS, real dual themes, pre-paint theme script, fonts, footer logo, rail arrows, size-in-order, GSAP timing)
2 Data + routing (normalizer, hooks, persisted cart/wishlist, /product/:slug if backend supports)
3 Hero, header, footer + optimized assets
4 Discovery (rail, cards, grid, filters/sort from real fields)
5 Product detail, cart, checkout polish
6 Motion + 3D (GSAP system, matchMedia, reduced motion, showroom)
7 Admin polish
8 QA (responsive matrix, overflow, Lighthouse, a11y)

## Needed before Phase 1
1. Backend code (models, routes, controllers; no .env)
2. 3D scope: real GLB models vs image-based pseudo-3D
3. Clean hero/campaign photos without baked-in UI, or approval to recompose
4. Do categories and sizes exist in the data, or should they be added?
