# HB-Souq

HB-Souq is a static HTML/CSS/JavaScript storefront deployed on Vercel. JavaScript API functions connect it to Supabase, Google Drive, and the Google Sheets order sheet.

- `index.html`: small root entry point that forwards visitors to the storefront.
- `public/`: the single copy of storefront HTML, styles, images, and browser JavaScript used by Vercel and shared hosting.
- `api/`: Vercel server functions for products, orders, admin access, and Drive uploads.
- `lib/`: shared server-side Supabase helpers.
- `supabase/migrations/`: database schema and secured order creation function.
- `local-server.js`: local static preview server.
- `DEPLOYMENT.md`: environment variables and deployment setup.

Run `npm run dev`, then open `http://127.0.0.1:4173` to preview the design. Opening `public/index.html` in a text editor shows source code; opening it directly in a browser works for the static view, while the local server is the preferred preview.

Set the Vercel project root to this directory. The deployment configuration serves static files from `public/` and functions from `api/`. For shared hosting with a document root, upload the contents of this directory so the root `index.html` can forward visitors to `public/`. Configure Supabase and Google credentials in Vercel before accepting live orders.
