import { test } from "node:test";
import assert from "node:assert/strict";
import { db, schema } from "../src/db";
import { eq } from "drizzle-orm";
import { listProducts } from "../src/server/products";
import { parseStockSort, sortByStock } from "../src/lib/stock-sort";

test("sortByStock: low first / high first, services last, ties keep order", () => {
  const rows = [
    { n: "a", stock: 5, isService: false },
    { n: "svc", stock: 0, isService: true },
    { n: "b", stock: -2, isService: false },
    { n: "c", stock: 5, isService: false },
    { n: "d", stock: 0, isService: false },
  ];
  assert.deepEqual(sortByStock(rows, "stock_asc").map((r) => r.n), ["b", "d", "a", "c", "svc"]);
  assert.deepEqual(sortByStock(rows, "stock_desc").map((r) => r.n), ["a", "c", "d", "b", "svc"]);
  assert.deepEqual(sortByStock(rows, undefined).map((r) => r.n), ["a", "svc", "b", "c", "d"]);
  assert.equal(parseStockSort("stock_asc"), "stock_asc");
  assert.equal(parseStockSort("x"), undefined);
});

test("listProducts sorts by stock with and without search", async () => {
  const [shop] = await db.select().from(schema.shops).limit(1);
  const asc = await listProducts(shop.id, { sort: "stock_asc", limit: 500 });
  const goods = asc.rows.filter((r) => !r.isService).map((r) => r.stock);
  assert.deepEqual(goods, [...goods].sort((a, b) => a - b));
  const desc = await listProducts(shop.id, { sort: "stock_desc", limit: 500 });
  const g2 = desc.rows.filter((r) => !r.isService).map((r) => r.stock);
  assert.deepEqual(g2, [...g2].sort((a, b) => b - a));
  const firstSvc = desc.rows.findIndex((r) => r.isService);
  if (firstSvc >= 0) assert.ok(desc.rows.slice(firstSvc).every((r) => r.isService));
  const any = asc.rows.find((r) => !r.isService);
  if (any) {
    const word = any.name.split(/\s+/)[0];
    const s = await listProducts(shop.id, { q: word, sort: "stock_desc", limit: 500 });
    const st = s.rows.filter((r) => !r.isService).map((r) => r.stock);
    assert.deepEqual(st, [...st].sort((a, b) => b - a));
    assert.equal(s.count, (await listProducts(shop.id, { q: word, limit: 500 })).count);
  }
  void eq;
});
