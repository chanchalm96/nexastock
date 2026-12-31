package com.nexastock.core

import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToLong

// বিলের হিসাব: ওয়েবের src/lib/sale-math.ts-এর হুবহু একই নিয়ম, যাতে অ্যাপ আর সার্ভার একই টাকা দেখায়।
data class LineIn(val qty: Double, val price: Long, val discount: Long = 0)

data class Totals(val subtotal: Long, val total: Long, val paid: Long, val due: Long, val change: Long)

object SaleMath {
    fun r(x: Double): Long = Math.round(x)

    fun lineTotal(l: LineIn): Long = max(0, r(l.qty * l.price) - max(0, l.discount))

    fun compute(lines: List<LineIn>, discount: Long, deliveryFee: Long, payments: List<Long>): Totals {
        val subtotal = lines.sumOf { lineTotal(it) }
        val total = max(0, subtotal - max(0, discount) + max(0, deliveryFee))
        val given = payments.sumOf { max(0, it) }
        val paid = min(given, total)
        return Totals(subtotal, total, paid, total - paid, given - paid)
    }

    // প্রোডাক্টে ঠিক করা প্রতি পিসের ছাড়: pct হলে শতাংশের ১০০ গুণ (৫% = 500), না হলে পয়সা প্রতি পিস
    fun autoDiscount(pd: Long?, pdPct: Boolean, qty: Double, price: Long): Long {
        if (pd == null || pd == 0L) return 0
        val gross = r(qty * price)
        val d = if (pdPct) r(gross * pd / 10000.0) else r(pd * qty)
        return max(0, min(gross, d))
    }

    // বিলের ছাড় শতাংশে দিলে
    fun pctOf(amount: Long, pct: Double): Long = (amount * min(100.0, max(0.0, pct)) / 100.0).roundToLong()

    // মোট লাভ (গড় কেনা দামে): সর্বমোট - ডেলিভারি - Σ round(পরিমাণ × গড় কেনা দাম)। ওয়েবের বিলের লাভের মতো।
    fun profit(total: Long, deliveryFee: Long, costs: List<Pair<Double, Long>>): Long =
        total - deliveryFee - costs.sumOf { (q, c) -> r(q * c) }
}
