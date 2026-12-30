package com.nexastock.app.data

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

// op রুটের উত্তরগুলো

@Serializable data class DashToday(val total: Double = 0.0, val count: Int = 0, val change: Double? = null)
@Serializable data class DashMonth(val total: Double = 0.0, val count: Int = 0, val change: Double? = null, val profit: Double? = null)
@Serializable data class DashParties(val receivable: Double = 0.0, val payable: Double = 0.0, val customers: Int = 0, val suppliers: Int = 0)
@Serializable data class DashSeries(val date: String, val `in`: Double = 0.0, val out: Double = 0.0)
@Serializable data class DashStock(val value: Double? = null, val saleValue: Double = 0.0, val products: Int = 0, val outOfStock: Int = 0)
@Serializable data class DashLow(val id: String, val name: String, val stock: Double = 0.0, val unit: String = "", val lowStock: Double? = null)
@Serializable data class DashRecent(val id: String, val invoiceNo: Int, val date: String, val total: Long = 0, val due: Long = 0, val returnedTotal: Long = 0, val customer: String? = null)
@Serializable data class DashDue(val id: String, val name: String, val phone: String? = null, val balance: Long = 0)
@Serializable data class DashTop(val name: String = "", val qty: Double = 0.0, val total: Double = 0.0)

@Serializable
data class Dashboard(
    val reports: Boolean = false,
    val today: DashToday = DashToday(),
    val month: DashMonth = DashMonth(),
    val balances: Map<String, Double> = emptyMap(),
    val parties: DashParties = DashParties(),
    val series: List<DashSeries> = emptyList(),
    val stock: DashStock = DashStock(),
    val low: List<DashLow> = emptyList(),
    val recent: List<DashRecent> = emptyList(),
    val topDue: List<DashDue> = emptyList(),
    val top: List<DashTop> = emptyList(),
    val period: Period? = null,
)

@Serializable data class ReportItem(val kind: String, val title: String)
@Serializable data class ReportCol(val label: String, val type: String = "text")
@Serializable data class ReportRow(val cells: List<String> = emptyList(), val strong: Boolean = false)
@Serializable data class ReportTable(val title: String = "", val columns: List<ReportCol> = emptyList(), val rows: List<ReportRow> = emptyList(), val total: List<String>? = null, val from: String = "", val to: String = "")

@Serializable data class ExpenseCatRow(val category: String? = null, val total: Double = 0.0)
@Serializable
data class ProfitLoss(
    val from: String = "", val to: String = "", val count: Int = 0, val total: Double = 0.0, val delivery: Double = 0.0, val discount: Double = 0.0,
    val returns: Double = 0.0, val netSales: Double = 0.0, val cogs: Double = 0.0, val gross: Double = 0.0, val expenses: Double = 0.0,
    val collectionDiscount: Double = 0.0, val net: Double = 0.0, val expenseRows: List<ExpenseCatRow> = emptyList(),
)

@Serializable data class MethodRow(val method: String, val opening: Double = 0.0, val `in`: Double = 0.0, val out: Double = 0.0, val closing: Double = 0.0)
@Serializable data class DayEntry(val id: String, val kind: String, val method: String = "cash", val direction: String = "in", val amount: Long = 0, val party: String? = null, val ref: String? = null, val note: String? = null, val createdAt: String? = null)
@Serializable data class DaySales(val count: Int = 0, val total: Double = 0.0, val due: Double = 0.0)
@Serializable data class DayBook(val date: String = "", val perMethod: List<MethodRow> = emptyList(), val sales: DaySales = DaySales(), val purchases: Count = Count(), val entries: List<DayEntry> = emptyList())

@Serializable data class CashAdj(val id: String, val date: String, val method: String = "cash", val direction: String = "in", val amount: Long = 0, val note: String? = null)
@Serializable data class CashInfo(val balances: Map<String, Double> = emptyMap(), val recent: List<CashAdj> = emptyList())

@Serializable data class EditItem(val saleItemId: String, val productId: String? = null, val name: String, val unit: String = "", val qty: Double = 0.0, val price: Long = 0, val discount: Long = 0, val total: Long = 0, val returnedQty: Double = 0.0)
@Serializable
data class SaleEditable(
    val canEdit: Boolean = false, val canVoid: Boolean = false, val items: List<EditItem> = emptyList(), val partyId: String? = null,
    val discount: Long = 0, val deliveryFee: Long = 0, val total: Long = 0, val payments: List<PaymentReq> = emptyList(), val note: String? = null,
    val date: String = "", val customerName: String? = null,
)

@Serializable data class ReturnRow(val id: String, val no: Int = 0, val date: String = "", val party: String? = null, val invoiceNo: Int? = null, val total: Long = 0, val refund: Long = 0)
@Serializable data class ReturnItemReq(val productId: String, val saleItemId: String? = null, val qty: Double, val price: Long)
@Serializable data class ReturnReq(val clientKey: String, val date: String? = null, val saleId: String? = null, val partyId: String? = null, val items: List<ReturnItemReq>, val refund: Long, val refundMethod: String = "cash", val note: String? = null)

@Serializable data class PurchaseRow(val id: String, val no: Int = 0, val date: String = "", val party: String = "", val total: Long = 0, val paid: Long = 0, val due: Long = 0, val voided: Boolean = false)
@Serializable data class PurchaseList(val count: Int = 0, val total: Double = 0.0, val due: Double = 0.0, val items: List<PurchaseRow> = emptyList())
@Serializable data class PurItem(val productId: String? = null, val name: String, val qty: Double = 0.0, val price: Long = 0, val salePrice: Long = 0, val total: Long = 0, val unit: String? = null)
@Serializable
data class PurchaseDetail(
    val id: String, val no: Int = 0, val date: String = "", val party: DetailParty, val supplierBillNo: String? = null, val subtotal: Long = 0, val discount: Long = 0,
    val total: Long = 0, val paid: Long = 0, val due: Long = 0, val note: String? = null, val voided: Boolean = false, val canVoid: Boolean = false,
    val items: List<PurItem> = emptyList(), val payments: List<PaymentReq> = emptyList(),
    val canEdit: Boolean = false, val createdAt: String? = null, val by: String? = null,
)
// কেনা এডিটের জন্য /api/purchases/{id}
@Serializable data class PurchaseEditable(
    val id: String, val billNo: Int = 0, val date: String = "", val partyId: String = "", val supplierBillNo: String? = null, val discount: Long = 0, val note: String? = null,
    val party: DetailParty? = null, val items: List<PurItem> = emptyList(), val payments: List<PaymentReq> = emptyList(), val canEdit: Boolean = false,
)
@Serializable data class PurchaseItemReq(val productId: String, val qty: Double, val price: Long, val salePrice: Long? = null)
@Serializable data class PurchaseReq(val clientKey: String, val date: String? = null, val partyId: String, val supplierBillNo: String? = null, val items: List<PurchaseItemReq>, val discount: Long = 0, val payments: List<PaymentReq> = emptyList(), val note: String? = null, val purchaseOrderId: String? = null)
@Serializable data class PReturnItemReq(val productId: String, val qty: Double, val price: Long)
@Serializable data class PReturnReq(val clientKey: String, val date: String? = null, val partyId: String, val items: List<PReturnItemReq>, val refund: Long, val refundMethod: String = "cash", val note: String? = null)

@Serializable data class QuoteReq(val clientKey: String, val date: String? = null, val partyId: String? = null, val customerName: String? = null, val items: List<SaleItemReq>, val discount: Long = 0, val deliveryFee: Long = 0, val note: String? = null)
@Serializable data class OrderReq(val kind: String, val clientKey: String, val date: String? = null, val dueDate: String? = null, val partyId: String? = null, val customerName: String? = null, val items: List<SaleItemReq>, val discount: Long = 0, val deliveryFee: Long = 0, val advance: Long = 0, val advanceMethod: String? = null, val note: String? = null)
@Serializable data class DocRow(val id: String, val no: Int = 0, val date: String = "", val party: String? = null, val total: Long = 0, val advance: Long = 0, val status: String = "")
@Serializable data class DocItem(val productId: String? = null, val name: String, val unit: String = "", val qty: Double = 0.0, val doneQty: Double = 0.0, val price: Long = 0, val discount: Long = 0, val total: Long = 0)
@Serializable data class DocParty(val id: String, val name: String)
@Serializable data class DocLink(val id: String, val no: Int = 0, val date: String = "", val total: Long = 0, val voided: Boolean = false)
@Serializable
data class DocDetail(
    val id: String, val kind: String = "quote", val no: Int = 0, val date: String = "", val party: DocParty? = null, val customerName: String? = null, val status: String = "",
    val subtotal: Long = 0, val discount: Long = 0, val deliveryFee: Long = 0, val total: Long = 0, val advance: Long = 0, val advanceLeft: Long = 0,
    val note: String? = null, val saleNo: Int? = null, val dueDate: String? = null, val items: List<DocItem> = emptyList(), val links: List<DocLink> = emptyList(),
)

@Serializable data class CatJ(val id: String, val name: String)
@Serializable data class FieldJ(val key: String, val label: String, val type: String = "text", val options: List<String> = emptyList())
@Serializable data class ProductSetup(val categories: List<CatJ> = emptyList(), val fields: List<FieldJ> = emptyList(), val canEdit: Boolean = false)
@Serializable data class MoveJ(val id: String, val kind: String, val qty: Double = 0.0, val note: String? = null, val createdAt: String? = null)
@Serializable
data class ProductDetail(
    val id: String, val name: String, val code: String? = null, val categoryId: String? = null, val unit: String = "পিস", val salePrice: Long = 0, val wholesalePrice: Long? = null,
    val mrp: Long? = null, val purchasePrice: Long? = null, val avgCost: Long? = null, val stock: Double = 0.0, val lowStock: Double? = null, val isService: Boolean = false,
    val active: Boolean = true, val discount: Long? = null, val discountPct: Boolean = false, val attributes: Map<String, String> = emptyMap(), val moves: List<MoveJ> = emptyList(),
)
@Serializable
data class ProductInput(
    val name: String, val code: String? = null, val categoryId: String? = null, val unit: String = "পিস", val purchasePrice: Long? = null, val salePrice: Long = 0,
    val lowStock: Double? = null, val attributes: Map<String, String> = emptyMap(), val isService: Boolean = false, val openingStock: Double? = null,
    val wholesalePrice: Long? = null, val mrp: Long? = null, val discount: Long? = null, val discountPct: Boolean = false,
)

@Serializable data class PartyFull(val id: String, val type: String, val name: String, val phone: String? = null, val address: String? = null, val email: String? = null, val category: String? = null, val balance: Long = 0)
@Serializable data class PartyInput(val type: String, val name: String, val phone: String? = null, val address: String? = null, val email: String? = null, val category: String? = null, val opening: Long? = null)

@Serializable data class ShopInfo(val name: String = "", val phone: String? = null, val address: String? = null, val settings: JsonObject = JsonObject(emptyMap()), val canEdit: Boolean = false, val isOwner: Boolean = false, val methods: List<MethodJ> = emptyList())
@Serializable data class Member(val userId: String, val name: String, val phone: String, val role: String, val active: Boolean = true)
@Serializable data class IdOnly(val id: String = "")

@Serializable data class PlanJ(val id: String, val label: String, val monthly: Long = 0, val maxUsers: Int = 1)
@Serializable data class SubPayJ(val id: String, val plan: String = "", val months: Int = 0, val amount: Long = 0, val paidUntil: String = "", val method: String? = null)
@Serializable data class SubInfo(val status: String = "", val endsAt: String? = null, val daysLeft: Int = 0, val plan: String? = null, val users: Int = 0, val plans: List<PlanJ> = emptyList(), val trialDays: Int = 30, val support: String? = null, val payments: List<SubPayJ> = emptyList())
@Serializable data class FieldFull(val id: String, val key: String, val label: String, val type: String = "text", val options: List<String> = emptyList())
@Serializable data class RecoveryJ(val code: String = "")
@Serializable data class AccountJ(val hasRecovery: Boolean = false)
@Serializable data class ExistingJ(val existing: Boolean = false)
@Serializable data class ImportTarget(val id: String, val label: String)
@Serializable data class ImportPreview(
    val kind: String = "products", val header: List<String> = emptyList(), val map: List<String> = emptyList(), val source: String? = null,
    val total: Int = 0, val valid: Int = 0, val existing: Int = 0, val issues: Map<String, Int> = emptyMap(),
    val targets: List<ImportTarget> = emptyList(), val sample: List<List<kotlinx.serialization.json.JsonElement>> = emptyList(),
)
@Serializable data class ImportRunRes(val created: Int = 0, val updated: Int = 0, val skipped: Int = 0, val errors: List<String> = emptyList(), val next: Int? = null, val total: Int = 0)
