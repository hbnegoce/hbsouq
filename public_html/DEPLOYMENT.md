# Static storefront and Vercel API

The Vercel project root is `public_html`. `vercel.json` serves the static files from `public/` and deploys the JavaScript handlers from `api/`. The small root `index.html` forwards visitors to `public/`, which holds the only copy of the storefront files.

## Supabase setup

1. Create a Supabase project.
2. Run `supabase/migrations/202612200001_store_schema.sql` in the Supabase SQL Editor.
3. Add product, category, image, variant, site setting, and pixel rows to the new tables. Product image fields should use a public URL, including a Google Drive file URL. Product images are hosted in Drive and are not stored in this project.
4. In Vercel Project Settings → Environment Variables, set:
   - `SUPABASE_URL`: project URL.
   - `SUPABASE_SERVICE_ROLE_KEY`: service role secret. Keep this server-side; never add it to browser files.
   - `SUPABASE_ANON_KEY`: Supabase publishable/anon key, used only by the server-side admin login handler.
   - `GOOGLE_SHEETS_WEBHOOK_URL`: the deployed Apps Script URL ending in `/exec`.
   - `ORDER_WEBHOOK_TOKEN`: the exact value stored in Apps Script project properties under the same name.
   - `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REFRESH_TOKEN`: OAuth credentials for uploading into a personal Google Drive. These are server-only secrets.
   - `GOOGLE_DRIVE_FOLDER_ID`: optional folder ID for uploaded images.
   - `GOOGLE_SERVICE_ACCOUNT_JSON`: optional alternative for a service account writing to a Shared Drive.

Deploy again after adding environment variables. Product and site configuration requests use Vercel functions. Orders are priced and stock checked in the Postgres function, stored in Supabase, then copied to Google Sheets. The API returns the order confirmation even if the Sheets sync is temporarily unavailable; `orders.sheet_synced` records the result.

## Admin access

The static admin screen is available at `/#/admin`. Create an administrator in Supabase Authentication, copy that user's UUID, then run this SQL in the SQL Editor:

```sql
insert into public.admin_users (user_id)
values ('PASTE_AUTH_USER_UUID_HERE')
on conflict (user_id) do nothing;
```

Admin sign-in is checked by a Vercel function against Supabase Auth and `admin_users`. The initial admin screen manages basic products and order states and can upload small images to Drive. Uploaded images are shared for public viewing so the storefront can display them. The admin screen does not yet reproduce Laravel's blog, slider, variant, footer, and user-management screens.

For a personal Drive, create OAuth credentials, authorize the Drive API with `drive.file`, and store the refresh token and client credentials in Vercel. For a service account, upload into a Shared Drive; service accounts cannot own files in a personal My Drive because they have no Drive storage quota. [Google Drive shared-drive guidance](https://developers.google.com/workspace/drive/api/guides/about-shareddrives)

Pixel IDs need to be copied into Supabase `ad_trackings` from the old database. For example, add Meta with `insert into public.ad_trackings (name,platform,pixel_id) values ('Meta Ads','meta','YOUR_PIXEL_ID');`. The storefront fires PageView on route changes and Purchase/CompletePayment after a successful order; Google Ads purchase events also need a `conversion_id` and `conversion_label`.

## Apps Script

The Apps Script `doPost(e)` should validate `ORDER_WEBHOOK_TOKEN` and append `[name, phone, address, status, product, date]` to the first sheet. The storefront sends product name and quantity in the `product` value. After editing the script, deploy a new web app version with execution as the owner and access set to `Anyone`.

## Current migration limits

The checked-in Laravel migrations do not create the `products` table, and the checked-in SQLite database contains only Laravel framework tables. Product data from the production database is therefore not included in this workspace and must be exported/imported separately. Product images are hosted in Drive and are not stored in this project.
