# MiniArt Shop (@miniartshop_)

Bilingual (**Arabic RTL default** / **English LTR**) e-commerce web application for **MiniArt Shop** in **Irbid, Jordan** — delivering handmade cartoon paintings, custom commissions, and clay keychains from Irbid across all Jordan governorates.

## Stack
- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Framer Motion, Lucide Icons, Zod
- **Backend & Storage:** Supabase (PostgreSQL, Row Level Security, Storage bucket `products` & `custom-references`, Supabase Auth)

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env.local` (see `.env.example`) and run `supabase/schema.sql` in the Supabase SQL Editor.
   - Creates tables `products`, `orders`, `custom_orders`, `site_settings`, `admin_users`
   - Configures Storage buckets `products` (public read, admin insert/update/delete) and `custom-references`
   - Grant admin access after signing up in Supabase Auth:
     ```sql
     insert into public.admin_users (user_id, email)
     select id, email from auth.users where email = 'your-admin@email.com';
     ```
3. Run locally:
   ```bash
   npm run dev
   ```
