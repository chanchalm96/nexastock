package com.nexastock.app.ui

import com.nexastock.app.data.Product
import com.nexastock.app.data.Repo
import com.nexastock.app.data.SaleReq
import com.nexastock.app.data.json
import com.nexastock.core.Fmt
import com.nexastock.core.LineIn
import com.nexastock.core.SaleMath
import kotlinx.serialization.Serializable
import java.util.UUID

@Serializable
data class DLine(
    val uid: String = UUID.randomUUID().toString(),
    val productId: String,
    val name: String,
    val unit: String,
    val qty: String = "1",
    val price: String,
    val disc: String = "",
    val discTouched: Boolean = false,
    val pd: Long? = null,
    val pdPct: Boolean = false,
) {
    val q get() = Fmt.parseQty(qty)
    val p get() = Fmt.parseMoney(price)
    val d get() = Fmt.parseMoney(disc)
    val total get() = SaleMath.lineTotal(LineIn(q, p, d))

    // পরিমাণ/দাম বদলালে প্রোডাক্টের ছাড় আবার হিসাব, যদি হাতে ছাড় না বদলানো হয়
    fun withAuto(): DLine = if (discTouched) this else copy(disc = Fmt.moneyInput(SaleMath.autoDiscount(pd, pdPct, q, p)))
}

@Serializable data class DPay(val method: String = "cash", val amount: String = "")

@Serializable
data class Draft(
    val clientKey: String = Repo.newKey(),
    val date: String? = null, // null = আজ
    val partyId: String? = null,
    val partyName: String? = null,
    val customerName: String = "",
    val wholesale: Boolean = false,
    val lines: List<DLine> = emptyList(),
    val billDisc: String = "",
    val delivery: String = "",
    val pays: List<DPay> = listOf(DPay()),
    val paidTouched: Boolean = false,
    val note: String = "",
    val quotationId: String? = null, // কোটেশন থেকে এলে
    val salesOrderId: String? = null, // সেলস অর্ডার থেকে এলে
    val advanceAvail: Long = 0, // অর্ডারের না-কাটা অগ্রিম
    val dueDate: String? = null, // অর্ডারে মাল দেওয়ার তারিখ
    val billPct: String = "", // বিলের ছাড় শতাংশে লিখলে (তখন টাকাটা মোট থেকে হিসাব হয়)
    val credit: Boolean = false, // উপরের Cash/Credit: Credit মানে জমা ০ থেকে শুরু
) {
    // শতাংশে ছাড় লেখা থাকলে মোট বদলালে টাকাটা আবার হিসাব
    fun normalized(): Draft {
        if (billPct.isBlank()) return this
        val amt = SaleMath.pctOf(subtotal, Fmt.parseQty(billPct))
        val s = Fmt.moneyInput(amt)
        return if (s == billDisc) this else copy(billDisc = s)
    }

    // অর্ডারের অগ্রিম থেকে এই বিলে কতটা কাটা হবে
    fun advanceUse(total: Long) = if (salesOrderId != null) minOf(advanceAvail, total) else 0L
    val subtotal get() = lines.sumOf { it.total }
    fun totals() = SaleMath.compute(lines.map { LineIn(it.q, it.p, it.d) }, Fmt.parseMoney(billDisc), Fmt.parseMoney(delivery), payAmounts())
    fun payAmounts(): List<Long> {
        if (!paidTouched) {
            // জমার ঘরে হাত না দিলে পুরো টাকা নগদে ধরা হয়
            val t = SaleMath.compute(lines.map { LineIn(it.q, it.p, it.d) }, Fmt.parseMoney(billDisc), Fmt.parseMoney(delivery), emptyList()).total
            val adv = advanceUse(t)
            return listOf(t - adv) + pays.drop(1).map { Fmt.parseMoney(it.amount) } + (if (adv > 0) listOf(adv) else emptyList())
        }
        if (salesOrderId != null) {
            val t = SaleMath.compute(lines.map { LineIn(it.q, it.p, it.d) }, Fmt.parseMoney(billDisc), Fmt.parseMoney(delivery), emptyList()).total
            val adv = advanceUse(t)
            return pays.map { Fmt.parseMoney(it.amount) } + (if (adv > 0) listOf(adv) else emptyList())
        }
        return pays.map { Fmt.parseMoney(it.amount) }
    }

    fun lineFor(p: Product): DLine {
        val price = if (wholesale) (p.e.wholesalePrice ?: p.e.salePrice) else p.e.salePrice
        return DLine(productId = p.e.id, name = p.e.name, unit = p.e.unit, price = Fmt.moneyInput(price), pd = p.e.discount, pdPct = p.e.discountPct).withAuto()
    }

    // একই মাল আবার বাছলে আলাদা লাইন (ওয়েবের মতো)
    fun add(p: Product): Draft = copy(lines = lines + lineFor(p))

    companion object {
        fun fromReq(r: SaleReq, partyName: String?, names: Map<String, Pair<String, String>>): Draft = Draft(
            clientKey = r.clientKey,
            date = r.date,
            partyId = r.partyId,
            partyName = partyName,
            customerName = r.customerName ?: "",
            lines = r.items.map {
                val n = names[it.productId]
                DLine(productId = it.productId, name = n?.first ?: "?", unit = n?.second ?: "", qty = Fmt.qty(it.qty, false), price = Fmt.moneyInput(it.price), disc = Fmt.moneyInput(it.discount), discTouched = true)
            },
            billDisc = Fmt.moneyInput(r.discount),
            delivery = Fmt.moneyInput(r.deliveryFee),
            pays = r.payments.map { DPay(it.method, Fmt.moneyInput(it.amount)) }.ifEmpty { listOf(DPay()) },
            paidTouched = true,
            note = r.note ?: "",
        )
    }
}

object DraftStore {
    fun load(repo: Repo, key: String): Draft? = repo.loadText(key)?.let { runCatching { json.decodeFromString(Draft.serializer(), it) }.getOrNull() }
    fun save(repo: Repo, key: String, d: Draft?) = repo.saveText(key, d?.let { json.encodeToString(Draft.serializer(), it) })
}
