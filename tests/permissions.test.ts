import { test } from "node:test";
import assert from "node:assert/strict";

test("কেনা দাম: কর্মচারী ডিফল্টে দেখে, মালিক বন্ধ করলে দেখে না; লাভ/তারিখ আগের মতো", async () => {
  const { can, canSeeCost } = await import("@/lib/permissions");
  assert.equal(canSeeCost("staff", {}), true);
  assert.equal(canSeeCost("staff", { staffSeeCost: false }), false);
  assert.equal(canSeeCost("manager", { staffSeeCost: false }), true);
  assert.equal(canSeeCost("owner", null), true);
  assert.equal(can("staff", "viewCost"), false);
});
