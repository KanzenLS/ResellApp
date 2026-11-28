# Resell

Resell is a Progressive Web App for one person to track the physical products they buy and resell: inventory, money invested, expenses, sales, profit and analytics.

It's built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4 + shadcn/ui, Supabase (Postgres, Auth, private Storage), Recharts and Zod. It deploys to Vercel.

---

## Features

- **Products**: create, view, edit, duplicate, archive and delete products. Each product has one image (camera or photo library, compressed in the browser). Products can be saved without a sale price or sale date.
- **Expenses**: any number of expenses per product (repair, parts, shipping, commission…), each with its own date and currency.
- **Mark as sold**: records the sale price, platform, date and any final expenses in a single transaction. The dialog shows a live preview of profit and ROI. A sale can be reverted.
- **Categories and platforms**: unlimited, and you can create them from inside the product form. You can rename them, give categories a color and icon, and archive them. Categories and platforms that are in use can't be deleted, so past sales stay correct.
- **Dashboard**: KPIs for any date range, compared with the previous period, a revenue and profit chart, monthly goals, best category, best platform, most profitable product, recent sales, recently added products, items waiting to be sold, and cash flow.
- **Inventory**: grid and list views, search, eight filters and seven sort orders. The filters are kept in the URL so a filtered view can be shared or bookmarked.
- **Analytics**: five tabs.
  - Financial: day, week, month or year buckets, a period-over-period table and cash flow.
  - Categories and Platforms: tables you can rank.
  - Inventory: ageing (unsold > 30/60/90 days) and capital per category.
  - Products: top, least profitable, sold at a loss, highest ROI and fastest selling.
- **Currencies**: RSD (default) and EUR. Every transaction stores the EUR rate in force at that moment. Reports convert into your chosen base currency using those stored rates, so changing today's rate never changes past results.
- **Localization**: English and Serbian (Latin script). Dates are shown as DD.MM.YYYY, weeks start on Monday, and the timezone is Europe/Belgrade.
- **Export**: inventory, sales, expenses, a monthly financial report, category performance and platform performance, each as **CSV or Excel**. You can also download a full **JSON backup** and **restore** it. A restore is validated first, asks for confirmation, and runs as one transaction (either everything is restored or nothing changes).
- **PWA**: installable, runs standalone, works with iOS safe areas, has an offline page and an offline banner. Financial data is never cached by the service worker.

---

## 1. Local setup

Requirements: Node.js 20.9 or newer (developed on Node 24), npm, and a Supabase project.

```bash
git clone https://github.com/KanzenLS/ResellApp.git
cd ResellApp
npm install
cp .env.example .env.local   # then fill in the values (see below)
npm run dev                  # http://localhost:3000
```

### Environment variables

| Variable | Required | Where to find it | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase → Project Settings → API | e.g. `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Supabase → Project Settings → API Keys → *Publishable key* | Safe to expose: Row Level Security protects all data. The legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` also works. |
| `NEXT_PUBLIC_SITE_URL` | optional | your deployment URL | Used to build the email-confirmation link. If unset, the request origin is used. |

> **Never** add the Supabase *service role* / *secret* key to this app. Resell doesn't need it anywhere.

---

## 2. Supabase configuration

### 2.1 Apply the database migrations

The migrations are in `supabase/migrations/`:

| File | Contents |
|---|---|
| `20261128000001_initial_schema.sql` | Enums and the 7 tables: `profiles`, `user_settings`, `categories`, `platforms`, `products`, `product_expenses`, `monthly_goals`. Also constraints, indexes, `updated_at` triggers, **RLS policies on every table**, the single-owner trigger, the seeding of defaults for new users, and the private `product-images` bucket with its storage policies. |
| `20261128000002_functions.sql` | `mark_product_sold()` (atomic sale + final expenses) and `restore_backup()` (transactional restore). Both are `SECURITY INVOKER`, so RLS applies to them. |

**Option A: Supabase CLI (recommended)**

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>     # asks for the database password
npx supabase db push
```

**Option B: SQL editor.** Paste each file into *Supabase Dashboard → SQL Editor*, in filename order, and run it.

### 2.2 Authentication settings

In *Authentication → URL Configuration*:
- **Site URL**: your production URL (e.g. `https://resell.vercel.app`).
- **Redirect URLs**: add `https://<your-domain>/auth/confirm` and `http://localhost:3000/auth/confirm`.

In *Authentication → Sign In / Providers → Email*: keep **Email** enabled. Email confirmation can stay on: Resell handles the confirmation link at `/auth/confirm`.

### 2.3 Create the owner account, then close registration

1. Open the app and go to **`/setup`**. It is only available while no user exists.
2. Create your account and confirm your email if confirmation is enabled.
3. **Disable public sign-ups**: *Authentication → Sign In / Providers → "Allow new users to sign up"* → **off**.

Registration is closed at two levels:
- the dashboard setting above;
- a database trigger (`enforce_single_owner`) that rejects any second `auth.users` row, even if sign-ups are re-enabled by mistake. Once the owner exists, `/setup` shows "Setup is closed".

On signup, the owner gets a profile, default settings (RSD, Serbian, system theme, EUR rate 117.2), 11 default categories and 6 default platforms (KupujemProdajem, Facebook Marketplace, Instagram, Limundo, Direct sale, Other).

---

## 3. Deploying to Vercel

1. Push the repository to GitHub and click **Import Project** in Vercel. The framework (Next.js) is detected automatically.
2. Add the environment variables from the table above under *Project → Settings → Environment Variables* for Production and Preview. Set `NEXT_PUBLIC_SITE_URL` to the production URL.
3. Deploy.
4. In Supabase, add the production URL as the Site URL and `https://<domain>/auth/confirm` as a Redirect URL (step 2.2).
5. Install the app:
   - **iOS (Safari)**: Share → *Add to Home Screen*.
   - **Android (Chrome)**: menu → *Install app*.
   - **Desktop (Chrome/Edge)**: the install icon in the address bar.

---

## 4. Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` / `npm start` | Make a production build / serve it |
| `npm run typecheck` | Strict TypeScript check |
| `npm test` | Unit tests (Vitest): money, dates, financial engine, server-side validation, backup validation |
| `npm run test:db` | Runs **all migrations** on an in-process Postgres (PGlite) with stubbed Supabase `auth`/`storage` schemas. It checks the single-owner lock, RLS isolation, constraints, the atomic sale with rollback, the transactional restore and the storage folder policies. |
| `npm run icons` | Regenerate the PWA icons in `public/icons/` |

---

## 5. Architecture

```
src/
  app/
    (auth)/login, (auth)/setup       public auth pages
    (app)/…                          protected app: dashboard, inventory, add, analytics, settings
    actions/                         server actions (auth, products & expenses, catalog, settings, data)
    api/export, api/backup           authenticated CSV/XLSX/JSON downloads
    auth/confirm                     email-confirmation handler
    manifest.ts, offline/            PWA
  components/                        UI (shadcn/ui primitives in components/ui)
  lib/
    money.ts                         integer minor units, BigInt currency conversion, formatting
    dates.ts                         Belgrade "today", Monday weeks, ranges, buckets
    finance.ts                       the financial engine (pure, fully unit-tested)
    validation.ts                    Zod schemas used by every server action
    backup.ts, export.ts             backup schema, CSV/XLSX builders
    data.ts                          server-side data loading and signed image URLs
    i18n/                            en + sr dictionaries (type-checked to have identical keys)
  proxy.ts                           session refresh and redirect for unauthenticated users
supabase/migrations/                 SQL schema, RLS, functions
```

**How data flows:** server components load the owner's data. RLS applies because every query runs with the user's session. The financial engine computes all metrics on the server and passes plain serializable results to client components. Every mutation is a server action that re-checks the user, validates the input with Zod and then writes. The database enforces the same rules again through constraints, composite foreign keys and RLS.

### Financial rules

- **Money handling**: amounts are stored as `numeric(14,2)`, read as text, and handled as integer para/cents. Currency conversion uses BigInt with half-up rounding. Floating point is only used at the very end, for display ratios such as ROI %.
- **Formulas**:
  - Total investment = purchase price + all expenses.
  - Net profit = selling price − total investment.
  - ROI = profit / investment × 100.
  - Margin = profit / selling price × 100.
  - Discount = (retail − selling price) / retail × 100.
  - Expected profit = expected price − investment.
  - Any division by zero shows "—".
- **When things are counted**:
  - Revenue and profit are counted on the **sale date**, for sold products only.
  - An expense belongs to its product's cost exactly once.
  - Unsold stock is never counted as a realized loss.
  - Expected figures are always labelled and shown separately from realized ones.
- **Aggregate ROI** = Σ realized profit / Σ cost of sold products.
- **Average time to sell** = sale date − purchase date.
- **Cash flow** uses each transaction's own date: purchase date, expense date and sale date.
- **Inventory metrics** always describe current stock (unsold, not archived), whatever date range is selected. Archived products are hidden from inventory, but their sales stay in history.
- **Sell-through** (categories) = the share of products bought in the period that have since been sold.
- **Monthly goals**: a month with no goal of its own uses the most recent earlier goal. Progress is measured in the goal's own currency.

### Security

- RLS (`user_id = auth.uid()`) is on every table. The `anon` role has no table privileges.
- Composite foreign keys `(id, user_id)` mean a product can only reference its owner's categories, platforms and expenses.
- The **private** storage bucket only allows access to the `<user_id>/…` folder. Images are served through short-lived signed URLs.
- Images are uploaded inside the save action, so abandoned forms don't leave orphaned files. The old file is deleted when an image is replaced or removed, or its product is deleted. *Settings → Data → Storage cleanup* removes any leftover files.
- Every action validates its input with Zod on the server. Redirects only go to relative paths (no open redirects), and CSV exports are protected against formula injection.
- Pages that contain data are sent with `Cache-Control: private, no-store`. The service worker caches only static build assets, icons and the offline page.
- Security headers: `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, and a `Permissions-Policy` that allows only the camera.

---

## 6. Backup notes

The JSON backup contains settings, categories, platforms, products, expenses and goals. **Image files aren't embedded.** Products keep their storage paths, so after restoring into the same Supabase project the images still show. Restoring:

1. validates the file in the browser, so it can show you the counts and ask for confirmation;
2. validates it again on the server, including that all references point to items in the backup;
3. replaces all of your data in **one Postgres transaction**.
