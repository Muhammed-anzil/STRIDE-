# STRIDE — Footwear Archive & Storefront

A minimal, animation-led sneaker storefront built with vanilla HTML, CSS, JavaScript, GSAP (`ScrollTrigger`), and a Node.js backend.

## Features
- **The Stage Hero**: Full-viewport editorial showcase across all 18 pairs with `clip-path` color blooms, split-letter serif brand backdrops, magnetic 3D tilt, cursor light, odometer counter, drag/swipe/horizontal-scroll navigation, and a floating thumbnail pair rail.
- **Slide-In Drawers**: Matching right-side drawers for Quick View (with UK size chips and multi-photo dots), Bag (`− / +` quantity controls capped by live stock), and Account (Sign in / Create account tabs with password visibility toggles).
- **Full Store Flow**: Multi-parameter shop filtering, instant search modal, wishlist, orders history, Cash on Delivery / optional Razorpay & Stripe checkout, and admin stock/product editing.

## Local Setup
1. Install dependencies: `npm install`
2. Start the server: `node server.js`
3. Open `http://localhost:3000`

## Image Optimization
Run `python optimize_images.py` to generate resized transparent `.webp` files in `public/img/`, confirm `.webp` maps to `image/webp` in `server.js`, and switch `IMG_EXT` in `public/app.js` to `'webp'`.

## Image Cutout License Note
Cutouts generated with `bria-rmbg-2.0` are released under **CC BY-NC 4.0** (non-commercial use only); obtain a commercial license or use an explicitly commercially licensed model/API before commercial launch.