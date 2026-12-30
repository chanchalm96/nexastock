package com.nexastock.app.data

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

val json = Json {
    ignoreUnknownKeys = true
    explicitNulls = false
    coerceInputValues = true
    encodeDefaults = true
}

@Serializable data class UserJ(val id: String, val name: String, val phone: String)
@Serializable data class ShopJ(val id: String, val name: String, val phone: String? = null, val address: String? = null, val businessType: String = "general")
@Serializable data class RulesJ(val allowBelowCost: Boolean = false, val blockNoStock: Boolean = false, val defaultLowStock: Double? = null)
@Serializable data class SubJ(val status: String = "")
@Serializable data class MethodJ(val id: String, val label: String)

@Serializable
data class Me(
    val user: UserJ,
    val role: String,
    val shop: ShopJ,
    val can: Map<String, Boolean> = emptyMap(),
    val seeCost: Boolean = false,
    val rules: RulesJ = RulesJ(),
    val subscription: SubJ = SubJ(),
    val paymentMethods: List<MethodJ> = listOf(MethodJ("cash", "ক্যাশ")),
    val today: String = "",
) {
    fun can(a: String) = can[a] == true
    val roleLabel get() = when (role) { "owner" -> "মালিক"; "manager" -> "ম্যানেজার"; else -> "কর্মচারী" }
    fun methodLabel(id: String) = paymentMethods.firstOrNull { it.id == id }?.label ?: id
}

@Serializable data class LoginReq(val phone: String, val password: String)
@Serializable data class LoginResp(val token: String)

@Serializable
data class CatalogItem(
    val id: String,
    val name: String,
    val code: String? = null,
    val unit: String = "পিস",
    val salePrice: Long = 0,
    val wholesalePrice: Long? = null,
    val mrp: Long? = null,
    val discount: Long? = null,
    val discountPct: Boolean = false,
    val purchasePrice: Long? = null,
    val stock: Double = 0.0,
    val isService: Boolean = false,
    val active: Boolean = true,
    val info: String = "",
    val lowStock: Double? = null,
    val s: String = "",
)

@Serializable data class CatalogResp(val at: String, val full: Boolean = false, val items: List<CatalogItem> = emptyList())

@Serializable
data class PartyJ(
    val id: String,
    val type: String,
    val name: String,
    val phone: String? = null,
    val address: String? = null,
    val category: String? = null,
    val balance: Long = 0,
    val s: String = "",
)

@Serializable data class PartiesResp(val at: String, val items: List<PartyJ> = emptyList())
@Serializable data class NewPartyReq(val type: String = "customer", val name: String, val phone: String? = null, val address: String? = null, val category: String? = null)

@Serializable data class SaleItemReq(val productId: String, val qty: Double, val price: Long, val discount: Long = 0)
@Serializable data class PaymentReq(val method: String, val amount: Long)

@Serializable
data class SaleReq(
    val clientKey: String,
    val date: String? = null,
    val partyId: String? = null,
    val customerName: String? = null,
    val items: List<SaleItemReq>,
    val discount: Long = 0,
    val deliveryFee: Long = 0,
    val payments: List<PaymentReq> = emptyList(),
    val note: String? = null,
    val quotationId: String? = null,
    val salesOrderId: String? = null,
)

@Serializable data class SaleResp(val id: String, val invoiceNo: Int, val date: String = "", val total: Long = 0, val paid: Long = 0, val due: Long = 0, val duplicate: Boolean = false, val profit: Long? = null)

@Serializable
data class SaleRow(
    val id: String,
    val invoiceNo: Int,
    val date: String,
    val createdAt: String? = null,
    val party: String? = null,
    val partyCategory: String? = null,
    val customerName: String? = null,
    val seller: String? = null,
    val itemCount: Int = 0,
    val total: Long = 0,
    val returnedTotal: Long = 0,
    val paid: Long = 0,
    val due: Long = 0,
    val voided: Boolean = false,
    val clientKey: String? = null,
    val profit: Long? = null,
)

@Serializable data class SalesList(val count: Int = 0, val total: Double = 0.0, val due: Double = 0.0, val items: List<SaleRow> = emptyList())

@Serializable data class DetailParty(val id: String, val name: String, val phone: String? = null, val balance: Long? = null)
@Serializable data class DetailItem(val productId: String? = null, val name: String, val unit: String = "", val qty: Double = 0.0, val price: Long = 0, val discount: Long = 0, val total: Long = 0, val profit: Long? = null)

@Serializable
data class SaleDetail(
    val id: String,
    val invoiceNo: Int,
    val date: String,
    val createdAt: String? = null,
    val party: DetailParty? = null,
    val customerName: String? = null,
    val seller: String? = null,
    val subtotal: Long = 0,
    val discount: Long = 0,
    val deliveryFee: Long = 0,
    val total: Long = 0,
    val paid: Long = 0,
    val due: Long = 0,
    val returnedTotal: Long = 0,
    val note: String? = null,
    val voided: Boolean = false,
    val profit: Long? = null,
    val items: List<DetailItem> = emptyList(),
    val payments: List<PaymentReq> = emptyList(),
)

@Serializable data class CollectReq(val clientKey: String, val partyId: String, val amount: Long, val discount: Long = 0, val method: String = "cash", val date: String? = null, val note: String? = null)
@Serializable data class CollectResp(val id: String, val receiptNo: Int = 0, val date: String = "", val amount: Long = 0)

@Serializable data class ExpenseReq(val clientKey: String, val date: String? = null, val categoryId: String? = null, val amount: Long, val method: String = "cash", val note: String? = null)
@Serializable data class ExpenseResp(val id: String, val date: String = "", val amount: Long = 0)
@Serializable data class Category(val id: String, val name: String)
@Serializable data class ExpenseRow(val id: String, val date: String, val amount: Long, val method: String = "cash", val note: String? = null, val category: String? = null, val voided: Boolean = false)
@Serializable data class ExpensesResp(val categories: List<Category> = emptyList(), val total: Double = 0.0, val items: List<ExpenseRow> = emptyList())

@Serializable data class Count(val total: Double = 0.0, val count: Int = 0, val due: Double = 0.0)

@Serializable
data class Period(
    val from: String? = null,
    val to: String? = null,
    val sales: Count = Count(),
    val gross: Double = 0.0,
    val expenses: Double = 0.0,
    val profit: Double = 0.0,
    val purchases: Count = Count(),
    val cashIn: Double = 0.0,
    val cashOut: Double = 0.0,
    val collected: Double = 0.0,
)

@Serializable data class Summary(val today: Period = Period(), val period: Period = Period(), val balances: Map<String, Double> = emptyMap())

@Serializable data class LedgerParty(val id: String, val name: String, val phone: String? = null, val type: String = "customer", val balance: Long = 0)
@Serializable data class LedgerRow(val id: String, val date: String, val kind: String, val amount: Long, val balance: Long, val note: String? = null, val refId: String? = null)
@Serializable data class LedgerResp(val party: LedgerParty, val items: List<LedgerRow> = emptyList())
