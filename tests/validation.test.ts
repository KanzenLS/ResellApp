import { describe, expect, it } from "vitest";
import { productInput, saleInput, expenseInput, goalInput } from "@/lib/validation";
import { backupSchema } from "@/lib/backup";

const base = {
  name: "iPhone 13",
  category_id: "11111111-1111-4111-8111-111111111111",
  condition: "good",
  currency: "RSD",
  eur_rate: "117,2",
  purchase_price: "45.000,00",
  purchase_date: "2026-11-01",
  status: "listed",
};

describe("product validation (server-side)", () => {
  it("accepts an unsold product without sale price or date", () => {
    const r = productInput.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.purchase_price).toBe(4_500_000);
      expect(r.data.eur_rate).toBe(117_200_000);
      expect(r.data.sale_price).toBeNull();
      expect(r.data.brand).toBeNull();
    }
  });
  it("requires sale data when status is sold", () => {
    const r = productInput.safeParse({ ...base, status: "sold" });
    expect(r.success).toBe(false);
    if (!r.success) {
      const paths = r.error.issues.map((i) => i.path.join("."));
      expect(paths).toEqual(expect.arrayContaining(["sale_price", "sale_date", "sale_currency"]));
    }
  });
  it("rejects a sale before the purchase", () => {
    const r = productInput.safeParse({ ...base, status: "sold", sale_price: "50000", sale_currency: "RSD", sale_eur_rate: "117.2", sale_date: "2026-10-01" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe("validation.saleBeforePurchase");
  });
  it("rejects bad money, dates and enums", () => {
    expect(productInput.safeParse({ ...base, purchase_price: "-5" }).success).toBe(false);
    expect(productInput.safeParse({ ...base, purchase_price: "abc" }).success).toBe(false);
    expect(productInput.safeParse({ ...base, purchase_date: "2026-02-30" }).success).toBe(false);
    expect(productInput.safeParse({ ...base, condition: "mint" }).success).toBe(false);
    expect(productInput.safeParse({ ...base, name: "   " }).success).toBe(false);
    expect(productInput.safeParse({ ...base, category_id: "not-a-uuid" }).success).toBe(false);
  });
});

describe("sale and expense validation", () => {
  it("parses a sale with final expenses", () => {
    const r = saleInput.safeParse({
      product_id: "22222222-2222-4222-8222-222222222222",
      sale_price: "52000",
      sale_currency: "RSD",
      sale_eur_rate: "117.2",
      sale_date: "2026-11-20",
      platform_id: "",
      expenses: [{ name: "Shipping", amount: "450", currency: "RSD", eur_rate: "117.2", expense_date: "2026-11-20", description: "" }],
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.platform_id).toBeNull();
      expect(r.data.expenses[0]?.amount).toBe(45_000);
    }
  });
  it("rejects an expense without amount", () => {
    expect(expenseInput.safeParse({ name: "Repair", amount: "", currency: "RSD", eur_rate: "117", expense_date: "2026-11-20" }).success).toBe(false);
  });
  it("validates goals", () => {
    expect(goalInput.safeParse({ month: "2026-11", profit_target: "100000", sales_target: "10", currency: "RSD" }).success).toBe(true);
    expect(goalInput.safeParse({ month: "2026-11", profit_target: "", sales_target: "1.5", currency: "RSD" }).success).toBe(false);
  });
});

describe("backup validation", () => {
  const cat = { id: "11111111-1111-4111-8111-111111111111", name: "Phones", color: "#123456", icon: "smartphone", sort_order: 1, archived_at: null, created_at: "2026-11-01T00:00:00+00:00", updated_at: "2026-11-01T00:00:00+00:00" };
  const product = {
    id: "22222222-2222-4222-8222-222222222222",
    name: "P",
    image_path: null,
    category_id: cat.id,
    brand: null,
    condition: "good",
    currency: "RSD",
    eur_rate: "117.200000",
    retail_price: null,
    purchase_price: "100.00",
    expected_price: null,
    sale_price: null,
    sale_currency: null,
    sale_eur_rate: null,
    purchase_date: "2026-11-01",
    listing_date: null,
    sale_date: null,
    purchase_source: null,
    platform_id: null,
    status: "listed",
    notes: null,
    archived_at: null,
    created_at: "2026-11-01T00:00:00+00:00",
    updated_at: "2026-11-01T00:00:00+00:00",
  };
  const backup = { format: "resell-backup", version: 1, exported_at: "2026-11-28T00:00:00Z", settings: null, categories: [cat], platforms: [], products: [product], product_expenses: [], monthly_goals: [] };

  it("accepts a consistent backup", () => {
    expect(backupSchema.safeParse(backup).success).toBe(true);
  });
  it("rejects dangling references and inconsistent sale data", () => {
    expect(backupSchema.safeParse({ ...backup, categories: [] }).success).toBe(false);
    expect(backupSchema.safeParse({ ...backup, products: [{ ...product, status: "sold" }] }).success).toBe(false);
    expect(backupSchema.safeParse({ ...backup, format: "other" }).success).toBe(false);
    expect(backupSchema.safeParse({ ...backup, product_expenses: [{ id: "33333333-3333-4333-8333-333333333333", product_id: "44444444-4444-4444-8444-444444444444", name: "x", amount: "1.00", currency: "RSD", eur_rate: "117", expense_date: "2026-11-01", description: null, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z" }] }).success).toBe(false);
  });
});
