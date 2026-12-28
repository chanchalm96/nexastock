package com.nexastock.core

// সেভের আগে অ্যাপেই নিয়ম যাচাই (সার্ভারও আবার যাচাই করে):
// ১) কেনা দামের (গড়) চেয়ে কমে বিক্রি নয়, যদি দোকান চালু না করে। শুধু ছাড়ের আগের দাম দেখা হয়।
// ২) মালিক চালু করলে স্টকের চেয়ে বেশি বিক্রি নয় (একই মালের সব লাইন মিলিয়ে)।
data class RuleLine(
    val productId: String,
    val name: String,
    val qty: Double,
    val price: Long,
    val avgCost: Long?, // কেনা দাম দেখার অনুমতি না থাকলে null
    val stock: Double, // ফোনে জানা স্টক (সিঙ্ক না হওয়া বিক্রি বাদ দিয়ে)
    val isService: Boolean,
)

object SaleRules {
    fun belowCost(lines: List<RuleLine>, allowBelowCost: Boolean): List<String> {
        if (allowBelowCost) return emptyList()
        return lines.filter { !it.isService && it.qty > 0 && (it.avgCost ?: 0) > 0 && it.price < it.avgCost!! }
            .map { it.name }.distinct()
    }

    fun overStock(lines: List<RuleLine>): List<String> {
        val want = LinkedHashMap<String, Double>()
        val byId = HashMap<String, RuleLine>()
        for (l in lines) {
            want[l.productId] = (want[l.productId] ?: 0.0) + l.qty
            byId[l.productId] = l
        }
        return want.filter { (id, q) -> val l = byId[id]!!; !l.isService && q > l.stock + 1e-9 }.map { byId[it.key]!!.name }
    }
}
