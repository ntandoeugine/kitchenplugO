# KitchenPlug rebuild

This version replaces the previous checkout flow with a simple menu and order form.

## Customer
- Select Chips or Kota and quantities.
- Enter name and phone number.
- Place the order (no checkout/payment gateway).
- Track status using a private tracking code.
- Open WhatsApp chat with KitchenPlug: +27 72 039 5629.

## Admin
- Open `/admin.html`, sign in, view orders, accept/reject, set estimated minutes, and mark ready.
- Orders update live in the admin dashboard.

## Supabase setup
1. In Supabase SQL Editor, run `supabase/schema.sql`.
2. In Authentication > Users, create your admin user.
3. Give that user the admin app_metadata role using Supabase Auth admin tooling / a trusted server:
   `{"role":"admin"}`
   Do not put a service-role key in website files.
4. Deploy both Edge Functions in `supabase/functions/place-order` and `supabase/functions/order-status`.
5. Set Edge Function secrets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Supabase. The service role key must stay server-side.
6. In `config.js`, enter Project URL and Publishable key (sb_publishable_...).
7. Redeploy the site.

## Important WhatsApp limitation
The regular WhatsApp Business phone app cannot send automatic messages from the website. The site provides a direct WhatsApp contact link. Customer tracking status updates on the website. Automatic outbound notifications require WhatsApp Business Platform / Cloud API.

## Deployment
Upload the contents of this folder to your existing GitHub repository and redeploy Netlify. Keep `index.html` and `admin.html` at the site root.
