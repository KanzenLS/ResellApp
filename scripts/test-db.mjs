// Runs every migration against an in-process Postgres (PGlite) with minimal Supabase auth/storage stubs
// and verifies the single-owner lock, RLS, constraints, atomic sale and transactional restore.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
const dir = process.argv[2] ?? fileURLToPath(new URL("../supabase/migrations", import.meta.url));
const db = new PGlite();
const q = (s, p) => db.query(s, p);
let pass = 0, fail = 0;
async function expectOk(name, fn) { try { await fn(); pass++; console.log("  ok  ", name); } catch (e) { fail++; console.log("  FAIL", name, "->", e.message); } }
async function expectErr(name, fn, re) { try { await fn(); fail++; console.log("  FAIL", name, "-> expected error"); } catch (e) { if (re && !re.test(e.message)) { fail++; console.log("  FAIL", name, "-> wrong error:", e.message); } else { pass++; console.log("  ok  ", name, "(rejected: " + e.message.slice(0, 70) + ")"); } } }

// --- Minimal Supabase stubs -----------------------------------------
await db.exec(`
create role anon nologin; create role authenticated nologin;
create schema auth; create schema storage;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
create function storage.foldername(name text) returns text[] language sql as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
alter table storage.objects enable row level security;
grant usage on schema public, auth, storage to anon, authenticated;
grant all on storage.objects to authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
`);
for (const f of readdirSync(dir).sort()) { await db.exec(readFileSync(`${dir}/${f}`, "utf8")); console.log("applied", f); }

const asUser = async (uid) => { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false); set role ${uid ? "authenticated" : "anon"};`); };
const asAdmin = async () => db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);

console.log("\n# Owner registration");
let owner;
await expectOk("registration_open() true before owner exists", async () => { await asUser(null); const r = await q("select public.registration_open() as o"); if (r.rows[0].o !== true) throw new Error("not open"); });
await expectOk("create owner seeds profile/settings/categories/platforms", async () => {
  await asAdmin();
  owner = (await q(`insert into auth.users (email, raw_user_meta_data) values ('o@x.rs', '{"display_name":"Owner"}') returning id`)).rows[0].id;
  const c = (await q("select (select count(*) from public.categories)::int c, (select count(*) from public.platforms)::int p, (select display_name from public.profiles) n, (select base_currency::text from public.user_settings) b")).rows[0];
  if (c.c !== 11 || c.p !== 6 || c.n !== "Owner" || c.b !== "RSD") throw new Error(JSON.stringify(c));
});
await expectErr("second account is rejected by DB trigger", async () => { await asAdmin(); await q("insert into auth.users (email) values ('evil@x.rs')"); }, /Registration is closed/);
await expectOk("registration_open() false afterwards", async () => { await asUser(null); const r = await q("select public.registration_open() as o"); if (r.rows[0].o !== false) throw new Error("still open"); });

console.log("\n# RLS");
const other = "00000000-0000-0000-0000-000000000099";
await expectErr("anon cannot read products", async () => { await asUser(null); await q("select * from public.products"); }, /permission denied/);
await expectOk("owner sees own categories", async () => { await asUser(owner); const r = await q("select count(*)::int c from public.categories"); if (r.rows[0].c !== 11) throw new Error("count " + r.rows[0].c); });
await expectOk("another uid sees nothing", async () => { await asUser(other); const r = await q("select count(*)::int c from public.categories"); if (r.rows[0].c !== 0) throw new Error("leak " + r.rows[0].c); });
await expectErr("another uid cannot insert rows for owner", async () => { await asUser(other); await q(`insert into public.categories (user_id, name) values ('${owner}', 'Hack')`); }, /row-level security/);
await expectOk("another uid cannot update owner rows (0 rows affected)", async () => { await asUser(other); const r = await q(`update public.categories set name='x'`); if (r.affectedRows !== 0) throw new Error("updated " + r.affectedRows); });

console.log("\n# Products & constraints");
await asUser(owner);
const cat = (await q("select id from public.categories where name='Mobilni telefoni'")).rows[0].id;
const plat = (await q("select id from public.platforms where name='Limundo'")).rows[0].id;
let pid;
await expectOk("insert unsold product without sale price/date", async () => {
  pid = (await q(`insert into public.products (name, category_id, purchase_price, eur_rate, purchase_date) values ('iPhone', $1, '10000.00', '117.2', '2026-11-01') returning id`, [cat])).rows[0].id;
});
await expectErr("sold without sale data rejected", async () => { await q(`update public.products set status='sold' where id=$1`, [pid]); }, /products_sold_requires_sale_data/);
await expectErr("sale data on unsold rejected", async () => { await q(`update public.products set sale_price='5' where id=$1`, [pid]); }, /products_sale_data_only_when_sold/);
await expectErr("negative purchase price rejected", async () => { await q(`insert into public.products (name, category_id, purchase_price, eur_rate, purchase_date) values ('x', $1, '-1', '117.2', '2026-11-01')`, [cat]); }, /check/);
await expectErr("referencing a category not owned is rejected (composite FK)", async () => {
  await q(`insert into public.products (name, category_id, purchase_price, eur_rate, purchase_date) values ('x', '${other}', '1', '117.2', '2026-11-01')`);
}, /foreign key/);
await expectOk("add expense", async () => { await q(`insert into public.product_expenses (product_id, name, amount, eur_rate, expense_date) values ($1, 'Repair', '1500.00', '117.2', '2026-11-02')`, [pid]); });

console.log("\n# mark_product_sold");
await expectErr("sale before purchase rejected", async () => { await q(`select public.mark_product_sold($1, 15000, 'RSD', 117.2, '2026-10-01', $2, '[]')`, [pid, plat]); }, /sale_after_purchase/);
await expectOk("mark sold atomically with final expenses", async () => {
  await q(`select public.mark_product_sold($1, 15000, 'RSD', 117.2, '2026-11-10', $2, '[{"name":"Shipping","amount":"300.00","currency":"RSD","eur_rate":"117.2","expense_date":"2026-11-10","description":""}]')`, [pid, plat]);
  const r = (await q(`select status::text, sale_price::text, (select count(*)::int from public.product_expenses where product_id=$1) n from public.products where id=$1`, [pid])).rows[0];
  if (r.status !== "sold" || r.sale_price !== "15000.00" || r.n !== 2) throw new Error(JSON.stringify(r));
});
let p2;
await expectErr("failing final expense rolls back the sale", async () => {
  p2 = (await q(`insert into public.products (name, category_id, purchase_price, eur_rate, purchase_date) values ('Mouse', $1, '1000', '117.2', '2026-11-01') returning id`, [cat])).rows[0].id;
  await q(`select public.mark_product_sold($1, 2000, 'RSD', 117.2, '2026-11-10', null, '[{"name":"Bad","amount":"-5","currency":"RSD","eur_rate":"117.2","expense_date":"2026-11-10"}]')`, [p2]);
}, /check/);
await expectOk("...and the product is still unsold", async () => { const s = (await q(`select status::text from public.products where id=$1`, [p2])).rows[0].status; if (s !== "purchased") throw new Error("NOT rolled back: " + s); });
await expectErr("other user cannot mark owner product sold", async () => { await asUser(other); await q(`select public.mark_product_sold($1, 1, 'RSD', 117.2, '2026-11-10', null, '[]')`, [pid]); }, /Product not found/);

console.log("\n# Category / platform history protection");
await asUser(owner);
await expectErr("deleting a used category is blocked", async () => { await q(`delete from public.categories where id=$1`, [cat]); }, /foreign key/);
await expectOk("archiving + renaming a used category keeps the sale intact", async () => {
  await q(`update public.categories set archived_at=now(), name='Phones (old)' where id=$1`, [cat]);
  const r = (await q(`select sale_price::text, category_id from public.products where id=$1`, [pid])).rows[0]; if (r.sale_price !== "15000.00" || r.category_id !== cat) throw new Error("changed");
});
await expectErr("duplicate category name (case/space-insensitive) rejected", async () => { await q(`insert into public.categories (name) values ('  phones (OLD) ')`); }, /duplicate key/);

console.log("\n# restore_backup");
await expectOk("restore replaces all data transactionally; foreign image paths dropped", async () => {
  const c1 = "11111111-1111-4111-8111-111111111111", p1 = "22222222-2222-4222-8222-222222222222";
  const backup = { categories: [{ id: c1, name: "Restored", color: "#123456", icon: "package", sort_order: 1, archived_at: null }], platforms: [],
    products: [{ id: p1, name: "R", image_path: "someone-else/x.webp", category_id: c1, brand: null, condition: "good", currency: "EUR", eur_rate: "117.000000", retail_price: null, purchase_price: "100.00", expected_price: null, sale_price: null, sale_currency: null, sale_eur_rate: null, purchase_date: "2026-01-01", listing_date: null, sale_date: null, purchase_source: null, platform_id: null, status: "listed", notes: null, archived_at: null }],
    product_expenses: [], monthly_goals: [{ id: "33333333-3333-4333-8333-333333333333", month: "2026-11-01", profit_target: "50000.00", sales_target: 5, currency: "RSD" }],
    settings: { base_currency: "EUR", default_currency: "EUR", eur_rate: "118.000000", language: "en", theme: "dark" } };
  await q(`select public.restore_backup($1::jsonb)`, [JSON.stringify(backup)]);
  const r = (await q(`select (select count(*)::int from public.products) p, (select count(*)::int from public.categories) c, (select image_path from public.products limit 1) img, (select base_currency::text from public.user_settings) b`)).rows[0];
  if (r.p !== 1 || r.c !== 1 || r.img !== null || r.b !== "EUR") throw new Error(JSON.stringify(r));
});
await expectErr("invalid backup is rejected...", async () => {
  await q(`select public.restore_backup($1::jsonb)`, [JSON.stringify({ categories: [], platforms: [], products: [{ id: "44444444-4444-4444-8444-444444444444", name: "Orphan", category_id: "55555555-5555-4555-8555-555555555555", condition: "good", currency: "RSD", eur_rate: "117", purchase_price: "1", purchase_date: "2026-01-01", status: "listed" }], product_expenses: [], monthly_goals: [] })]);
}, /foreign key/);
await expectOk("...and leaves existing data untouched", async () => { const n = (await q(`select count(*)::int n from public.products`)).rows[0].n; const c = (await q(`select count(*)::int n from public.categories`)).rows[0].n; if (n !== 1 || c !== 1) throw new Error(`data changed: ${n}/${c}`); });

console.log("\n# Storage policies");
await expectOk("owner can write in own folder", async () => { await q(`insert into storage.objects (bucket_id, name) values ('product-images', '${owner}/a.webp')`); });
await expectErr("owner cannot write into another folder", async () => { await q(`insert into storage.objects (bucket_id, name) values ('product-images', '${other}/a.webp')`); }, /row-level security/);
await expectOk("bucket is private", async () => { await asAdmin(); const r = (await q(`select public from storage.buckets where id='product-images'`)).rows[0]; if (r.public !== false) throw new Error("public!"); });

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
