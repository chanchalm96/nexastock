// কী কিনতে হবে: কম স্টক বা শেষ হয়ে যাওয়া মাল, শেষ ৩০ দিনের বিক্রির গতি দেখে কত আনা দরকার, আর শেষবার কার কাছ থেকে কেনা।
// মেয়াদ: যেসব মালের "মেয়াদ শেষ" ঘর আছে (ফার্মেসি ইত্যাদি), সেগুলোর কোনটা শেষ বা ৩০ দিনের মধ্যে শেষ হবে।
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { addDays, todayDhaka } from "@/lib/format";

export type RestockRow = {
  id: string;
  name: string;
  code: string | null;
  unit: string | null;
  stock: number;
  sold30: number;
  need: number;
  lastPrice: number | null;
  supplierId: string | null;
  supplierName: string | null;
  supplierPhone: string | null;
};

export async function restockList(shopId: string): Promise<RestockRow[]> {
  const since = addDays(todayDhaka(), -30);
  const rows = await db.execute<{
    id: string; name: string; code: string | null; unit: string | null; stock: number; low: number | null; sold30: number;
    last_price: number | null; supplier_id: string | null; supplier_name: string | null; supplier_phone: string | null;
  }>(sql`
    with sold as (
      select si.product_id, sum(si.qty - si.returned_qty)::float8 as q
      from sale_items si join sales s on s.id = si.sale_id
      where si.shop_id = ${shopId} and s.shop_id = ${shopId} and s.voided_at is null and s.date >= ${since}
      group by si.product_id
    ),
    lastbuy as (
      select distinct on (pi.product_id) pi.product_id, pi.price, p.party_id
      from purchase_items pi join purchases p on p.id = pi.purchase_id
      where pi.shop_id = ${shopId} and p.shop_id = ${shopId} and p.voided_at is null
      order by pi.product_id, p.date desc, p.created_at desc
    )
    select pr.id, pr.name, pr.code, pr.unit, pr.stock::float8 as stock,
      coalesce(pr.low_stock, (select nullif(sh.settings->>'defaultLowStock', '')::numeric from shops sh where sh.id = pr.shop_id))::float8 as low,
      coalesce(sold.q, 0) as sold30, lastbuy.price::float8 as last_price,
      pa.id as supplier_id, pa.name as supplier_name, pa.phone as supplier_phone
    from products pr
    left join sold on sold.product_id = pr.id
    left join lastbuy on lastbuy.product_id = pr.id
    left join parties pa on pa.id = lastbuy.party_id and pa.shop_id = ${shopId}
    where pr.shop_id = ${shopId} and pr.active and not pr.is_service
      and (
        pr.stock <= coalesce(pr.low_stock, (select nullif(sh.settings->>'defaultLowStock', '')::numeric from shops sh where sh.id = pr.shop_id), -1)
        or (pr.stock <= 0 and coalesce(sold.q, 0) > 0)
        or (coalesce(sold.q, 0) > 0 and pr.stock < coalesce(sold.q, 0) / 4)
      )
    order by coalesce(sold.q, 0) desc, pr.name
    limit 1000
  `);
  return rows.map((r) => {
    const stock = Number(r.stock);
    const sold = Number(r.sold30);
    const low = r.low === null ? null : Number(r.low);
    // এক মাস চলার মতো, অন্তত কম স্টকের সীমার দ্বিগুণ পর্যন্ত
    const target = Math.max(Math.ceil(sold), low !== null ? Math.ceil(low * 2) : 0, 1);
    return {
      id: r.id,
      name: r.name,
      code: r.code,
      unit: r.unit,
      stock,
      sold30: sold,
      need: Math.max(1, Math.ceil(target - stock)),
      lastPrice: r.last_price === null ? null : Number(r.last_price),
      supplierId: r.supplier_id,
      supplierName: r.supplier_name,
      supplierPhone: r.supplier_phone,
    };
  });
}

export type ExpiryRow = { id: string; name: string; code: string | null; stock: number; expiry: string; batch: string | null };

export async function expiringProducts(shopId: string, days = 30): Promise<ExpiryRow[]> {
  const until = addDays(todayDhaka(), days);
  const rows = await db.execute<{ id: string; name: string; code: string | null; stock: number; expiry: string; batch: string | null }>(sql`
    select id, name, code, stock::float8 as stock, attributes->>'expiry' as expiry, nullif(attributes->>'batch', '') as batch
    from products
    where shop_id = ${shopId} and active and not is_service and stock > 0
      and attributes->>'expiry' ~ '^\\d{4}-\\d{2}-\\d{2}$' and attributes->>'expiry' <= ${until}
    order by attributes->>'expiry', name
    limit 1000
  `);
  return rows.map((r) => ({ ...r, stock: Number(r.stock) }));
}

// বিক্রির পাতায় এক চাপে যোগ করার জন্য শেষ ৩০ দিনে বেশি বিক্রি হওয়া মাল
export async function topProductIds(shopId: string, n = 8): Promise<string[]> {
  const since = addDays(todayDhaka(), -30);
  const rows = await db.execute<{ id: string }>(sql`
    select si.product_id as id
    from sale_items si join sales s on s.id = si.sale_id join products p on p.id = si.product_id
    where si.shop_id = ${shopId} and s.shop_id = ${shopId} and s.voided_at is null and s.date >= ${since} and p.active
    group by si.product_id
    order by count(distinct si.sale_id) desc, sum(si.qty) desc
    limit ${n}
  `);
  return rows.map((r) => r.id);
}
