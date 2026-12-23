# A3 Prime Store update

## Release

1. Rotate any database password and authentication secret exposed in the previously tracked environment file. Configure the new values privately on the host. The old values remain in Git history. Confirm the admin has changed the original default password.
2. Vercel runs prisma/production.mjs after the production build against the existing store. It checks for the existing admin and customer tables before applying the transactional 0004 migration. The database role needs schema permissions. Preserve STORE_ACCOUNT_KEY and the existing database connection. For an empty local database use Prisma migrations instead.
3. Install packages with npm, generate the Prisma client, and deploy over HTTPS. The existing Vercel build runs Prisma generation. Keep the Cloudinary environment variables configured. Optionally set `VAPID_SUBJECT` to a monitored mailto address or the store’s HTTPS contact URL. Web Push keys are generated once and stored in the database. Keep the key table private and include it in backups.
4. Test a new upload, the product and order bells, background notifications with the tab closed, and notification clicks on the deployed origin. Test with a non-customer device and sample data before enabling real traffic.

## Using the store

- In Admin → Products, press the numbered label or edit button. Position 1 is first. Moving a product shifts its neighbors, including hidden products. Numbers above the list length go to the end. The minimum is a whole number. If stock is below it, buying is disabled.
- Product photos fit without cropping. Use **View original image** to open the full-resolution WebP. Re-upload older images if the previous uploader reduced their resolution.
- In Admin → Orders, open an order and press **Delete order**. Confirmation permanently removes it from the list and totals.
- Sign in once per browser for up to 30 days. Log out on shared devices. Open /admin for the admin panel.
- Press the store bell for new products, or the admin bell for new orders. Grant permission on each device. Order notifications expire with the admin session. Enable the admin bell again after signing in to a new session. Notifications depend on browser and operating system settings.
