import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { setClientLang, t } from "@/lib/i18n";
import { dateText, tk, toBn } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/permissions";
import { methodLabel, businessType } from "@/lib/business-types";
import EN from "@/lib/i18n-en.json";

test("ইংরেজিতে লেখা, সংখ্যা, তারিখ আর লেবেল বদলায়; বাংলায় আগের মতো", () => {
  setClientLang("en");
  try {
    assert.equal(t("আজ"), "Today");
    assert.equal(t("{0}টা পেমেন্ট", 3), "3 payments");
    assert.equal(toBn(125), "125");
    assert.equal(tk(12550), "৳125.50");
    assert.equal(dateText("2026-12-23"), "23 Dec 2026");
    assert.equal(ROLE_LABELS.owner, "Owner");
    assert.equal(methodLabel("bkash"), "bKash");
    assert.equal(businessType("bike_parts").fields[0].label, "Part number");
    assert.equal(t("অভিধানে নেই এমন লেখা"), "অভিধানে নেই এমন লেখা");
  } finally {
    setClientLang("bn");
  }
  assert.equal(t("আজ"), "আজ");
  assert.equal(toBn(125), "১২৫");
  assert.equal(ROLE_LABELS.owner, "মালিক");
});

test("কোডের প্রতিটা t(\"...\") লেখার ইংরেজি অভিধানে আছে, {0} ঠিকমতো", () => {
  const dict = EN as Record<string, string>;
  const missing: string[] = [];
  const walk = (dir: string) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f.name) && !f.name.startsWith("i18n")) {
        const src = fs.readFileSync(p, "utf8");
        for (const m of src.matchAll(/\btr?\("((?:[^"\\]|\\.)*)"/g)) {
          const key = JSON.parse(`"${m[1]}"`) as string;
          if (!/[\u0980-\u09E5\u09F0-\u09F2\u09F4-\u09FF]/.test(key) || key === "বাংলায় দেখুন" || key === "বাং") continue;
          if (!(key in dict)) missing.push(`${path.relative("src", p)}: ${key}`);
        }
      }
    }
  };
  walk(path.join(process.cwd(), "src"));
  assert.deepEqual(missing, []);
  for (const [k, v] of Object.entries(dict)) {
    assert.deepEqual((v.match(/\{\d\}/g) ?? []).sort(), (k.match(/\{\d\}/g) ?? []).sort(), k);
  }
});
