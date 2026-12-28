package com.nexastock.core

import kotlin.test.Test
import kotlin.test.assertEquals

class CoreTest {
    @Test fun money() {
        assertEquals("১২,৩৪,৫৬৭", Fmt.money(123456700))
        assertEquals("1,234.50", Fmt.money(123450, bangla = false))
        assertEquals("999", Fmt.money(99900, bangla = false))
        assertEquals("12,34,56,789", Fmt.money(1234567890L * 100 / 10, bangla = false).let { Fmt.money(123456789L * 100, bangla = false) })
        assertEquals(12550, Fmt.parseMoney("১২৫.৫"))
        assertEquals(12550, Fmt.parseMoney("125.50"))
        assertEquals(0, Fmt.parseMoney(""))
        assertEquals("২২ ডিসেম্বর ২০২৬", Fmt.date("2026-12-22"))
        assertEquals("01712345678", Fmt.phone("+8801712345678"))
        assertEquals(null, Fmt.phone("0121"))
        assertEquals("1.5", Fmt.qty(1.5, false))
        assertEquals("2", Fmt.qty(2.0, false))
    }

    @Test fun saleMath() {
        val t = SaleMath.compute(listOf(LineIn(2.0, 10000, 500), LineIn(1.5, 3333)), discount = 1000, deliveryFee = 2000, payments = listOf(30000))
        // 2*100-5 = 195.00 ; 1.5*33.33 = 49.995 -> 5000 (round) ; subtotal 24500 ; total 24500-1000+2000 = 25500
        assertEquals(24500, t.subtotal)
        assertEquals(25500, t.total)
        assertEquals(25500, t.paid)
        assertEquals(0, t.due)
        assertEquals(4500, t.change)
        assertEquals(1000, SaleMath.autoDiscount(500, true, 2.0, 10000)) // 5% of 200
        assertEquals(1000, SaleMath.autoDiscount(500, false, 2.0, 10000)) // 5tk x 2
        assertEquals(25500 - 2000 - 2 * 8000 - 4001, SaleMath.profit(25500, 2000, listOf(2.0 to 8000L, 1.5 to 2667L)))
    }

    @Test fun rules() {
        val l = listOf(
            RuleLine("a", "Brake", 1.0, 900, 1000, 5.0, false),
            RuleLine("a", "Brake", 5.0, 1200, 1000, 5.0, false),
            RuleLine("b", "Service", 1.0, 0, 0, 0.0, true),
        )
        assertEquals(listOf("Brake"), SaleRules.belowCost(l, false))
        assertEquals(emptyList(), SaleRules.belowCost(l, true))
        assertEquals(listOf("Brake"), SaleRules.overStock(l))
    }

    data class P(override val name: String, override val code: String?, override val s: String, override val stockForSort: Double, override val isService: Boolean = false) : Searchable

    @Test fun search() {
        val items = listOf(
            P("Brake Pad R15", "BP-R15", "brake pad r15 | bp-r15", 0.0),
            P("Brake Shoe", "BS1", "brake shoe | bs1", 3.0),
            P("Clutch Plate", "CP-R15", "clutch plate | cp-r15", 2.0),
        )
        assertEquals(listOf("Brake Pad R15"), Search.search(items, "pad").map { it.name })
        assertEquals("Clutch Plate", Search.search(items, "cp-r15").first().name)
        assertEquals("Clutch Plate", Search.search(items, "cpr15").first().name)
        assertEquals(listOf("Brake Pad R15", "Brake Shoe"), Search.search(items, "brake").map { it.name }.sorted())
        assertEquals("Brake Pad R15", Search.search(items, "r15 brake").first().name)
    }
}
