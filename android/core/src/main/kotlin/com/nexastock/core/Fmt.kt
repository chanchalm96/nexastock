package com.nexastock.core

import kotlin.math.abs
import kotlin.math.roundToLong

// টাকা পয়সায় (Long)। ওয়েবের src/lib/format.ts-এর মতোই দেখায় আর পড়ে।
object Fmt {
    private const val BN = "০১২৩৪৫৬৭৮৯"

    // অ্যাপের ভাষা ইংরেজি হলে false: তখন অঙ্ক আর মাসের নাম ইংরেজিতে
    @Volatile var bangla: Boolean = true

    fun bn(s: String): String = if (!bangla) s else buildString(s.length) {
        for (c in s) append(if (c in '0'..'9') BN[c - '0'] else c)
    }

    fun bn(n: Number): String = bn(n.toString())

    fun enDigits(s: String): String = buildString(s.length) {
        for (c in s) {
            val i = BN.indexOf(c)
            append(if (i >= 0) '0' + i else c)
        }
    }

    // "১২৫.৫" বা "125.50" -> 12550 পয়সা। খালি বা ভুল হলে 0।
    fun parseMoney(input: String?): Long {
        if (input == null) return 0
        val s = enDigits(input).replace(Regex("[,\\s৳]"), "")
        if (s.isEmpty()) return 0
        val n = s.toDoubleOrNull() ?: return 0
        if (n.isNaN() || n.isInfinite()) return 0
        return (n * 100).roundToLong()
    }

    fun parseQty(input: String?): Double {
        if (input == null) return 0.0
        val n = enDigits(input).replace(Regex("[,\\s]"), "").toDoubleOrNull() ?: return 0.0
        if (n.isNaN() || n.isInfinite()) return 0.0
        return Math.round(n * 1000) / 1000.0
    }

    // 12550 -> "১২৫.৫০"; .০০ হলে বাদ; বাংলাদেশি ধাঁচে কমা ১২,৩৪,৫৬৭
    fun money(poisha: Long, bangla: Boolean = this.bangla, sign: Boolean = false): String {
        val neg = poisha < 0
        val a = abs(poisha)
        val taka = a / 100
        val ps = a % 100
        val t = taka.toString()
        val grouped = if (t.length > 3) {
            val last3 = t.takeLast(3)
            val rest = t.dropLast(3)
            val sb = StringBuilder()
            val lead = rest.length % 2
            for ((i, c) in rest.withIndex()) {
                if (i > 0 && (i - lead) % 2 == 0) sb.append(',')
                sb.append(c)
            }
            "$sb,$last3"
        } else t
        var out = if (ps != 0L) "$grouped.${ps.toString().padStart(2, '0')}" else grouped
        if (neg) out = "-$out" else if (sign && poisha > 0) out = "+$out"
        return if (bangla) bn(out) else out
    }

    fun tk(poisha: Long, bangla: Boolean = this.bangla): String = "৳" + money(poisha, bangla)

    // ইনপুটের ঘরে দেখানোর জন্য: ইংরেজি অঙ্ক, কমা ছাড়া
    fun moneyInput(poisha: Long): String {
        if (poisha == 0L) return ""
        return if (poisha % 100 == 0L) (poisha / 100).toString() else (poisha / 100.0).toString()
    }

    fun qty(q: Double, bangla: Boolean = this.bangla): String {
        val r = Math.round(q * 1000) / 1000.0
        val s = if (r == Math.floor(r) && !r.isInfinite()) r.toLong().toString() else r.toString()
        return if (bangla) bn(s) else s
    }

    private val MONTHS = listOf("জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর")

    private val MONTHS_EN = listOf("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")

    // "2026-12-22" -> "২২ ডিসেম্বর ২০২৬"
    fun date(iso: String?): String {
        if (iso.isNullOrBlank() || iso.length < 10) return ""
        val p = iso.substring(0, 10).split("-")
        val m = p[1].toIntOrNull() ?: return iso
        val months = if (bangla) MONTHS else MONTHS_EN
        return "${bn(p[2].toInt())} ${months.getOrElse(m - 1) { "" }} ${bn(p[0])}"
    }

    // বাংলাদেশি মোবাইল নম্বর 01XXXXXXXXX
    fun phone(input: String): String? {
        var s = enDigits(input).replace(Regex("[\\s-]"), "")
        if (s.startsWith("+88")) s = s.substring(3) else if (s.startsWith("88") && s.length == 13) s = s.substring(2)
        return if (Regex("^01[3-9]\\d{8}$").matches(s)) s else null
    }
}
