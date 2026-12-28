@file:OptIn(ExperimentalMaterial3Api::class)

package com.nexastock.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.nexastock.app.data.DocDetail
import com.nexastock.app.data.OrderReq
import com.nexastock.app.data.Out
import com.nexastock.app.data.PReturnItemReq
import com.nexastock.app.data.PReturnReq
import com.nexastock.app.data.PaymentReq
import com.nexastock.app.data.PurchaseItemReq
import com.nexastock.app.data.PurchaseReq
import com.nexastock.app.data.Repo
import com.nexastock.app.data.SaleItemReq
import com.nexastock.app.data.json
import com.nexastock.app.data.todayDhaka
import com.nexastock.app.ui.theme.Danger
import com.nexastock.app.ui.theme.Warn
import com.nexastock.core.Fmt
import com.nexastock.core.Search
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.util.UUID

enum class PurMode { Purchase, Return, Order }

@Serializable
data class PLine(val uid: String = UUID.randomUUID().toString(), val productId: String, val name: String, val unit: String, val qty: String = "1", val price: String, val salePrice: String = "")

@Serializable
data class PDraft(
    val clientKey: String = Repo.newKey(),
    val date: String? = null,
    val partyId: String? = null,
    val partyName: String? = null,
    val billNo: String = "",
    val lines: List<PLine> = emptyList(),
    val discount: String = "",
    val method: String = "cash",
    val paid: String = "",
    val paidTouched: Boolean = false,
    val note: String = "",
    val dueDate: String? = null,
    val orderId: String? = null,
    val advanceAvail: Long = 0,
) {
    val subtotal get() = lines.sumOf { Math.round(Fmt.parseQty(it.qty) * Fmt.parseMoney(it.price)) }
    val total get() = maxOf(0, subtotal - Fmt.parseMoney(discount))
}

@Composable
fun PurchaseScreen(repo: Repo, nav: NavHostController, mode: PurMode, fromOrderId: String? = null) {
    val me by repo.me.collectAsState()
    val products by repo.products.collectAsState(initial = emptyList())
    val parties by repo.parties.collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()
    val key = when { fromOrderId != null -> "pdraft:from:$fromOrderId"; mode == PurMode.Return -> "pdraft:return"; mode == PurMode.Order -> "pdraft:order"; else -> "pdraft:new" }
    val stored = remember(key) { repo.loadText(key)?.let { runCatching { json.decodeFromString(PDraft.serializer(), it) }.getOrNull() } }
    var d by remember { mutableStateOf(stored ?: PDraft()) }
    var loaded by remember { mutableStateOf(stored != null || fromOrderId == null) }
    fun set(n: PDraft) { d = n; repo.saveText(key, json.encodeToString(PDraft.serializer(), n)) }
    LaunchedEffect(fromOrderId) {
        if (loaded || fromOrderId == null) return@LaunchedEffect
        val r = repo.op("orderGet", buildJsonObject { put("id", fromOrderId) }, DocDetail.serializer())
        if (r is Out.Ok) {
            val x = r.data
            set(PDraft(partyId = x.party?.id, partyName = x.party?.name, orderId = x.id, advanceAvail = x.advanceLeft,
                lines = x.items.mapNotNull { i -> val left = i.qty - i.doneQty; val pid = i.productId; if (left <= 0 || pid == null) null else PLine(productId = pid, name = i.name, unit = i.unit, qty = Fmt.qty(left, false), price = Fmt.moneyInput(i.price)) }))
        }
        loaded = true
    }
    var q by remember { mutableStateOf("") }
    var pick by remember { mutableStateOf(false) }
    var pickDate by remember { mutableStateOf(false) }
    var pickDue by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }
    var done by remember { mutableStateOf<String?>(null) }
    val results = remember(q, products) { if (q.isBlank()) emptyList() else Search.search(products, q, 25) }
    val total = d.total
    val adv = if (d.orderId != null) minOf(d.advanceAvail, total) else 0L
    val paid = if (d.paidTouched) Fmt.parseMoney(d.paid) else if (mode == PurMode.Purchase) total - adv else 0L
    val title = when (mode) { PurMode.Purchase -> if (d.orderId != null) "অর্ডারের মাল নিন" else "নতুন কেনা"; PurMode.Return -> "সাপ্লায়ারকে মাল ফেরত"; PurMode.Order -> "নতুন পারচেজ অর্ডার" }

    fun save() {
        err = null
        val pid = d.partyId
        if (pid == null) { err = "সাপ্লায়ার বেছে নিন"; return }
        if (d.lines.isEmpty()) { err = "অন্তত একটা প্রোডাক্ট যোগ করুন"; return }
        if (d.lines.any { Fmt.parseQty(it.qty) <= 0 }) { err = "পরিমাণ শূন্যের বেশি হতে হবে"; return }
        val date = if (me?.can("viewCost") == true && d.date != null) d.date else todayDhaka()
        val note = d.note.trim().ifEmpty { null }
        scope.launch {
            when (mode) {
                PurMode.Purchase -> {
                    val pays = buildList { if (paid > 0) add(PaymentReq(d.method, paid)); if (adv > 0) add(PaymentReq("advance", adv)) }
                    val req = PurchaseReq(d.clientKey, date, pid, d.billNo.trim().ifEmpty { null }, d.lines.map { PurchaseItemReq(it.productId, Fmt.parseQty(it.qty), Fmt.parseMoney(it.price), it.salePrice.takeIf { s -> s.isNotBlank() }?.let { s -> Fmt.parseMoney(s) }) }, Fmt.parseMoney(d.discount), pays, note, d.orderId)
                    val due = maxOf(0, total - paid - adv)
                    repo.queue("purchase", req.clientKey, json.encodeToString(PurchaseReq.serializer(), req), d.partyName ?: "", total, -(due + adv), date, pid)
                }
                PurMode.Return -> {
                    val req = PReturnReq(d.clientKey, date, pid, d.lines.map { PReturnItemReq(it.productId, Fmt.parseQty(it.qty), Fmt.parseMoney(it.price)) }, paid, d.method, note)
                    repo.queue("preturn", req.clientKey, json.encodeToString(PReturnReq.serializer(), req), d.partyName ?: "", total, total - paid, date, pid)
                }
                PurMode.Order -> {
                    val a = Fmt.parseMoney(d.paid)
                    val req = OrderReq("purchase", d.clientKey, date, d.dueDate, pid, null, d.lines.map { SaleItemReq(it.productId, Fmt.parseQty(it.qty), Fmt.parseMoney(it.price), 0) }, Fmt.parseMoney(d.discount), 0, a, d.method, note)
                    repo.queue("order", req.clientKey, json.encodeToString(OrderReq.serializer(), req), d.partyName ?: "", total, a, date, pid)
                }
            }
            withContext(Dispatchers.Main) {
                done = d.clientKey
                repo.saveText(key, null)
                if (fromOrderId != null) nav.popBackStack() else d = PDraft()
            }
        }
    }

    Column(Modifier.fillMaxSize().imePadding()) {
        Top(title, nav) { if (d.lines.isNotEmpty()) TextButton(onClick = { set(PDraft(partyId = d.partyId, partyName = d.partyName)) }) { Text("সব মুছুন") } }
        done?.let { Surface(color = MaterialTheme.colorScheme.primaryContainer, modifier = Modifier.fillMaxWidth()) { Row(Modifier.padding(12.dp, 6.dp), verticalAlignment = Alignment.CenterVertically) { Text("আগেরটা সেভ হয়েছে (নেট না থাকলে নেট এলে সার্ভারে যাবে)", modifier = Modifier.weight(1f)); TextButton(onClick = { nav.go("out/$it") }) { Text("দেখুন") } } } }
        OutlinedTextField(
            value = q, onValueChange = { q = it }, singleLine = true, placeholder = { Text("প্রোডাক্ট খুঁজে যোগ করুন") },
            leadingIcon = { Icon(Icons.Filled.Search, null) },
            trailingIcon = { if (q.isNotEmpty()) IconButton(onClick = { q = "" }) { Icon(Icons.Filled.Clear, "মুছুন") } },
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 4.dp),
        )
        if (q.isNotBlank()) {
            LazyColumn(Modifier.weight(1f)) {
                items(results, key = { it.e.id }) { p ->
                    ProductRow(p, true) {
                        val price = if (mode == PurMode.Return) (p.e.purchasePrice ?: 0) else (p.e.purchasePrice ?: 0)
                        set(d.copy(lines = d.lines + PLine(productId = p.e.id, name = p.e.name, unit = p.e.unit, price = Fmt.moneyInput(price), salePrice = if (mode == PurMode.Purchase) Fmt.moneyInput(p.e.salePrice) else "")))
                        q = ""
                    }
                    HorizontalDivider()
                }
            }
        } else LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item {
                Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.shapes.medium).clickable(enabled = d.orderId == null) { pick = true }.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("সাপ্লায়ার", style = MaterialTheme.typography.labelSmall)
                        Text(d.partyName ?: "সাপ্লায়ার বাছুন", fontWeight = FontWeight.SemiBold)
                        d.partyId?.let { id -> parties.firstOrNull { it.e.id == id }?.let { p -> if (p.balance != 0L) Text(if (p.balance < 0) "দেনা ${tk(-p.balance)}" else "পাওনা ${tk(p.balance)}", style = MaterialTheme.typography.bodySmall, color = Warn) } }
                    }
                    Text(if (me?.can("viewCost") == true) "" else "", color = MaterialTheme.colorScheme.primary)
                    TextButton(onClick = { pickDate = true }, enabled = me?.can("viewCost") == true) { Text(if (d.date == null || d.date == todayDhaka()) "আজ" else Fmt.date(d.date)) }
                }
            }
            if (mode == PurMode.Purchase) item { OutlinedTextField(d.billNo, { set(d.copy(billNo = it.take(40))) }, label = { Text("সাপ্লায়ারের বিল নং (ইচ্ছা হলে)") }, singleLine = true, modifier = Modifier.fillMaxWidth()) }
            if (d.lines.isEmpty()) item { Empty("উপরে প্রোডাক্ট খুঁজে যোগ করুন") }
            items(d.lines, key = { it.uid }) { l ->
                Section {
                    Row(verticalAlignment = Alignment.Top) {
                        Text(l.name, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                        IconButton(onClick = { set(d.copy(lines = d.lines.filter { it.uid != l.uid })) }) { Icon(Icons.Filled.Delete, "মুছুন") }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        MoneyField("পরিমাণ", l.qty, { v -> set(d.copy(lines = d.lines.map { if (it.uid == l.uid) it.copy(qty = v) else it })) }, Modifier.weight(0.8f))
                        MoneyField(if (mode == PurMode.Return) "ফেরত দাম ৳" else "কেনা দাম ৳", l.price, { v -> set(d.copy(lines = d.lines.map { if (it.uid == l.uid) it.copy(price = v) else it })) }, Modifier.weight(1f))
                        if (mode == PurMode.Purchase) MoneyField("বিক্রি দাম ৳", l.salePrice, { v -> set(d.copy(lines = d.lines.map { if (it.uid == l.uid) it.copy(salePrice = v) else it })) }, Modifier.weight(1f))
                    }
                    Text("মোট ${tk(Math.round(Fmt.parseQty(l.qty) * Fmt.parseMoney(l.price)))}", modifier = Modifier.align(Alignment.End), fontWeight = FontWeight.Bold)
                }
            }
            if (d.lines.isNotEmpty()) item {
                Section {
                    if (mode != PurMode.Return) MoneyField("ছাড় ৳", d.discount, { set(d.copy(discount = it)) }, Modifier.fillMaxWidth())
                    Spacer(Modifier.height(6.dp))
                    Text(when (mode) { PurMode.Purchase -> "সাপ্লায়ারকে দেওয়া"; PurMode.Return -> "সাপ্লায়ার নগদে ফেরত দিল"; PurMode.Order -> "অগ্রিম দেওয়া (ইচ্ছা হলে)" }, style = MaterialTheme.typography.labelLarge)
                    if (adv > 0) Text("অর্ডারের অগ্রিম থেকে কাটা: ${tk(adv)}", color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.bodySmall)
                    PayRow(me?.paymentMethods ?: emptyList(), com.nexastock.app.ui.DPay(d.method, d.paid), if (d.paidTouched || mode != PurMode.Purchase) d.paid else Fmt.moneyInput(paid), { m -> set(d.copy(method = m)) }, { a -> set(d.copy(paid = a, paidTouched = true)) }, null)
                    if (mode == PurMode.Order) TextButton(onClick = { pickDue = true }) { Text("মাল আসার তারিখ: " + (d.dueDate?.let { Fmt.date(it) } ?: "ঠিক নেই")) }
                    HorizontalDivider(Modifier.padding(vertical = 6.dp))
                    KV("মোট", tk(d.subtotal))
                    if (Fmt.parseMoney(d.discount) > 0) KV("ছাড়", "-" + tk(Fmt.parseMoney(d.discount)))
                    KV("সর্বমোট", tk(total), strong = true)
                    if (mode == PurMode.Purchase) { KV("দেওয়া", tk(paid + adv)); if (total - paid - adv > 0) KV("বাকি (দেনা)", tk(total - paid - adv), color = Danger) }
                    if (mode == PurMode.Return && total - paid > 0) KV("দেনা থেকে কাটা", tk(total - paid))
                }
            }
            if (d.lines.isNotEmpty()) item { OutlinedTextField(d.note, { set(d.copy(note = it.take(250))) }, label = { Text("নোট (ইচ্ছা হলে)") }, modifier = Modifier.fillMaxWidth()) }
            item { Spacer(Modifier.height(16.dp)) }
        }
        Surface(tonalElevation = 3.dp) {
            Column(Modifier.fillMaxWidth().padding(12.dp)) {
                err?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(bottom = 8.dp)) }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) { Text("সর্বমোট", style = MaterialTheme.typography.labelSmall); Text(tk(total), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold) }
                    Button(onClick = { save() }, enabled = d.lines.isNotEmpty() && loaded, modifier = Modifier.height(52.dp).width(160.dp)) { Text("সেভ করুন") }
                }
            }
        }
    }
    if (pick) PartyPicker(repo, parties.filter { it.e.type == "supplier" }, onDismiss = { pick = false }, type = "supplier") { p -> set(d.copy(partyId = p.e.id, partyName = p.e.name)); pick = false }
    if (pickDate) DatePick(d.date ?: todayDhaka(), { pickDate = false }) { set(d.copy(date = it)); pickDate = false }
    if (pickDue) DatePick(d.dueDate ?: todayDhaka(), { pickDue = false }) { set(d.copy(dueDate = it)); pickDue = false }
}
