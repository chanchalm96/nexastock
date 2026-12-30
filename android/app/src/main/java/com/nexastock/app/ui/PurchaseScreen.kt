@file:OptIn(ExperimentalMaterial3Api::class)

package com.nexastock.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.AddCircleOutline
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import com.nexastock.app.data.Product
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.foundation.layout.size
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.nexastock.app.data.Out
import com.nexastock.app.data.Party
import com.nexastock.app.data.PaymentReq
import com.nexastock.app.data.Repo
import com.nexastock.app.data.SaleItemReq
import com.nexastock.app.data.SaleReq
import com.nexastock.app.data.json
import com.nexastock.app.data.SaleEditable
import com.nexastock.app.data.DocDetail
import com.nexastock.app.data.QuoteReq
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import com.nexastock.app.data.todayDhaka
import com.nexastock.app.ui.theme.Danger
import com.nexastock.app.ui.theme.Warn
import com.nexastock.core.Fmt
import com.nexastock.core.RuleLine
import com.nexastock.core.SaleMath
import com.nexastock.core.SaleRules
import com.nexastock.core.Search
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

import com.nexastock.app.data.OrderReq
import com.nexastock.app.data.PReturnItemReq
import com.nexastock.app.data.PReturnReq
import com.nexastock.app.data.PurchaseItemReq
import com.nexastock.app.data.PurchaseReq
import androidx.compose.material.icons.filled.PhotoCamera
import kotlinx.coroutines.flow.first
import kotlinx.serialization.Serializable
import java.util.UUID

enum class PurMode { Purchase, Return, Order }

// কেনার লাইন: পরিমাণ, কেনা দাম, বিক্রি দাম (শুধু কেনায়; খালি = আগের দামই থাকে)
@Serializable
data class PLine(val uid: String = UUID.randomUUID().toString(), val productId: String, val name: String, val unit: String, val qty: String = "1", val price: String, val salePrice: String = "") {
    val q get() = Fmt.parseQty(qty)
    val p get() = Fmt.parseMoney(price)
    val total get() = Math.round(q * p)
}

@Serializable
data class PDraft(
    val clientKey: String = Repo.newKey(),
    val date: String? = null,
    val partyId: String? = null,
    val partyName: String? = null,
    val billNo: String = "",
    val lines: List<PLine> = emptyList(),
    val discount: String = "",
    val discPct: String = "", // শতাংশে লেখা হলে; মোট বদলালে টাকা আবার হিসাব হয়
    val credit: Boolean = false, // বাকিতে কেনা
    val pays: List<DPay> = emptyList(),
    // পুরোনো ড্রাফট: এক মাধ্যমে এক টাকা
    val method: String = "cash",
    val paid: String = "",
    val paidTouched: Boolean = false,
    val note: String = "",
    val dueDate: String? = null,
    val orderId: String? = null,
    val advanceAvail: Long = 0,
) {
    val payList get() = pays.ifEmpty { listOf(DPay(method, paid)) }
    val subtotal get() = lines.sumOf { it.total }
    val totalQty get() = lines.sumOf { it.q }
    val disc get() = minOf(subtotal, if (discPct.isNotBlank()) SaleMath.pctOf(subtotal, Fmt.parseQty(discPct)) else Fmt.parseMoney(discount))
    val total get() = maxOf(0, subtotal - disc)
}

@Composable
fun PurchaseScreen(repo: Repo, nav: NavHostController, mode: PurMode, fromOrderId: String? = null, editId: String? = null) {
    val me by repo.me.collectAsState()
    val products by repo.products.collectAsState(initial = emptyList())
    val parties by repo.parties.collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()
    val key = when { editId != null -> "pdraft:edit:$editId"; fromOrderId != null -> "pdraft:from:$fromOrderId"; mode == PurMode.Return -> "pdraft:return"; mode == PurMode.Order -> "pdraft:order"; else -> "pdraft:new" }
    // খাতার ছবি থেকে আসা লাইন একই চাবিতে বসে, তাই প্রতিবার পাতা খুললে আবার পড়া
    val stored = remember(key) { repo.loadText(key)?.let { runCatching { json.decodeFromString(PDraft.serializer(), it) }.getOrNull() } }
    var d by remember { mutableStateOf(stored ?: PDraft()) }
    var loaded by remember { mutableStateOf(stored != null || (fromOrderId == null && editId == null)) }
    var loadErr by remember { mutableStateOf<String?>(null) }
    fun set(n: PDraft) { d = n; repo.saveText(key, json.encodeToString(PDraft.serializer(), n)) }
    // সেভ হওয়া কেনা এডিট (মালিক, নেট লাগে): সার্ভার থেকে আগের লেখা
    LaunchedEffect(editId, products.isNotEmpty()) {
        if (loaded || editId == null || products.isEmpty()) return@LaunchedEffect
        when (val r = repo.api.get("/api/purchases/$editId", com.nexastock.app.data.PurchaseEditable.serializer())) {
            is Out.Ok -> {
                val x = r.data
                if (!x.canEdit) loadErr = "এই কেনা এডিট করা যাবে না (বাতিল বা অর্ডার থেকে আসা কেনা)।"
                val units = products.associate { it.e.id to it.e.unit }
                set(PDraft(
                    clientKey = editId, date = x.date, partyId = x.party?.id ?: x.partyId, partyName = x.party?.name, billNo = x.supplierBillNo ?: "",
                    lines = x.items.mapNotNull { i -> val pid = i.productId ?: return@mapNotNull null; PLine(productId = pid, name = i.name, unit = units[pid] ?: "", qty = Fmt.qty(i.qty, false), price = Fmt.moneyInput(i.price), salePrice = if (i.salePrice > 0) Fmt.moneyInput(i.salePrice) else "") },
                    discount = if (x.discount > 0) Fmt.moneyInput(x.discount) else "",
                    pays = x.payments.filter { it.method != "advance" }.map { DPay(it.method, Fmt.moneyInput(it.amount)) }.ifEmpty { listOf(DPay("cash", "0")) },
                    paidTouched = true, credit = x.payments.none { it.amount > 0 }, note = x.note ?: "",
                ))
            }
            is Out.Fail -> loadErr = r.message
            else -> loadErr = "নেট নেই। এডিট করতে নেট লাগে।"
        }
        loaded = true
    }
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
    var pick by remember { mutableStateOf(false) }
    var pickDate by remember { mutableStateOf(false) }
    var pickDue by remember { mutableStateOf(false) }
    var confirmClear by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }
    var lastKey by rememberSaveable { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }
    val outbox by repo.outbox.collectAsState(initial = emptyList())
    val byId = remember(products) { products.associateBy { it.e.id } }
    val buy = mode == PurMode.Purchase
    val total = d.total
    val adv = if (buy && d.orderId != null) minOf(d.advanceAvail, total) else 0L
    // নগদে কেনা: হাতে না বদলালে পুরো টাকা দেওয়া; বাকিতে শূন্য
    val payAmounts: List<Long> = when {
        !buy -> listOf(Fmt.parseMoney(d.payList.first().amount))
        d.paidTouched -> d.payList.map { Fmt.parseMoney(it.amount) }
        d.credit -> d.payList.map { 0L }
        else -> d.payList.mapIndexed { i, _ -> if (i == 0) maxOf(0, total - adv) else 0L }
    }
    val paid = payAmounts.sum()
    val due = maxOf(0, total - paid - adv)
    val canBackdate = me?.can("viewCost") == true
    val brand = MaterialTheme.colorScheme.primary
    val methods = me?.paymentMethods ?: emptyList()
    val title = if (editId != null) "কেনা এডিট" else when (mode) { PurMode.Purchase -> if (d.orderId != null) "অর্ডারের মাল নিন" else "নতুন কেনা"; PurMode.Return -> "সাপ্লায়ারকে মাল ফেরত"; PurMode.Order -> "নতুন পারচেজ অর্ডার" }

    fun save() {
        err = null
        val m = me ?: return
        if (m.subscription.status == "expired") { err = "সাবস্ক্রিপশনের মেয়াদ শেষ। নতুন এন্ট্রি দিতে পেমেন্ট করুন।"; return }
        val pid = d.partyId
        if (pid == null) { err = "সাপ্লায়ার বেছে নিন"; return }
        if (d.lines.isEmpty()) { err = "অন্তত একটা প্রোডাক্ট যোগ করুন"; return }
        if (d.lines.any { it.q <= 0 }) { err = "পরিমাণ শূন্যের বেশি হতে হবে"; return }
        if (d.lines.any { byId[it.productId] == null }) { err = "কিছু প্রোডাক্ট এখন তালিকায় নেই, সেই লাইন মুছে দিন"; return }
        if (buy && paid + adv > total) { err = "দেওয়া টাকা মোটের চেয়ে বেশি হতে পারে না"; return }
        if (mode == PurMode.Return && paid > total) { err = "ফেরত পাওয়া টাকা মোটের চেয়ে বেশি হতে পারে না"; return }
        val date = if (canBackdate && d.date != null) d.date else todayDhaka()
        val note = d.note.trim().ifEmpty { null }
        val snap = d
        if (editId != null) {
            val body = buildJsonObject {
                put("date", date); put("partyId", pid); snap.billNo.trim().ifEmpty { null }?.let { put("supplierBillNo", it) }
                put("items", json.encodeToJsonElement(kotlinx.serialization.builtins.ListSerializer(PurchaseItemReq.serializer()), snap.lines.map { PurchaseItemReq(it.productId, it.q, it.p, it.salePrice.takeIf { s -> s.isNotBlank() }?.let { s -> Fmt.parseMoney(s) }) }))
                put("discount", snap.disc)
                put("payments", json.encodeToJsonElement(kotlinx.serialization.builtins.ListSerializer(PaymentReq.serializer()), snap.payList.mapIndexed { i, p -> PaymentReq(p.method, payAmounts.getOrElse(i) { 0 }) }.filter { it.amount > 0 }))
                note?.let { put("note", it) }
            }
            saving = true
            scope.launch {
                val r = repo.api.putJson("/api/purchases/$editId", body.toString(), JsonObject.serializer())
                withContext(Dispatchers.Main) {
                    saving = false
                    when (r) {
                        is Out.Ok -> { repo.syncNow(); repo.saveText(key, null); nav.popBackStack() }
                        is Out.Fail -> err = r.message
                        else -> err = "নেট নেই। এডিট সেভ করতে নেট লাগে, লেখা রাখা আছে।"
                    }
                }
            }
            return
        }
        saving = true
        scope.launch {
            when (mode) {
                PurMode.Purchase -> {
                    val pays = snap.payList.mapIndexed { i, p -> PaymentReq(p.method, payAmounts.getOrElse(i) { 0 }) }.filter { it.amount > 0 } + (if (adv > 0) listOf(PaymentReq("advance", adv)) else emptyList())
                    val req = PurchaseReq(snap.clientKey, date, pid, snap.billNo.trim().ifEmpty { null }, snap.lines.map { PurchaseItemReq(it.productId, it.q, it.p, it.salePrice.takeIf { s -> s.isNotBlank() }?.let { s -> Fmt.parseMoney(s) }) }, snap.disc, pays, note, snap.orderId)
                    repo.queue("purchase", req.clientKey, json.encodeToString(PurchaseReq.serializer(), req), snap.partyName ?: "", total, -(due + adv), date, pid)
                }
                PurMode.Return -> {
                    val req = PReturnReq(snap.clientKey, date, pid, snap.lines.map { PReturnItemReq(it.productId, it.q, it.p) }, paid, snap.payList.first().method, note)
                    repo.queue("preturn", req.clientKey, json.encodeToString(PReturnReq.serializer(), req), snap.partyName ?: "", total, total - paid, date, pid)
                }
                PurMode.Order -> {
                    val req = OrderReq("purchase", snap.clientKey, date, snap.dueDate, pid, null, snap.lines.map { SaleItemReq(it.productId, it.q, it.p, 0) }, snap.disc, 0, paid, snap.payList.first().method, note)
                    repo.queue("order", req.clientKey, json.encodeToString(OrderReq.serializer(), req), snap.partyName ?: "", total, paid, date, pid)
                }
            }
            withContext(Dispatchers.Main) {
                repo.saveText(key, null)
                if (mode == PurMode.Purchase) {
                    // বিক্রির মতো: নেট থাকলে সেভ হতেই কেনার পুরো পাতা খোলে; না হলে ফোনে জমা থাকে আর উপরে খবর
                    repo.syncNow()
                    var sid: String? = null
                    val until = System.currentTimeMillis() + 10_000
                    while (System.currentTimeMillis() < until) {
                        val o = repo.outbox.first().firstOrNull { it.clientKey == snap.clientKey }
                        if (o == null || o.state == "failed") break
                        if (o.state == "done") { sid = o.serverId; break }
                        kotlinx.coroutines.delay(400)
                    }
                    saving = false
                    if (sid != null) {
                        nav.navigate("purchase-saved/$sid") { popUpTo(nav.currentBackStackEntry?.destination?.route ?: "purchase/new") { inclusive = true }; launchSingleTop = true }
                        return@withContext
                    }
                }
                saving = false
                if (fromOrderId != null) nav.popBackStack() else { lastKey = snap.clientKey; d = PDraft() }
            }
        }
    }

    // আইটেম লাইনের পাতা: null = বন্ধ, "" = নতুন, নইলে লাইনের uid
    var editing by rememberSaveable { mutableStateOf<String?>(null) }
    val ed = editing
    if (ed != null) {
        PurchaseLineScreen(
            products = products,
            initial = d.lines.firstOrNull { it.uid == ed },
            mode = mode,
            seeCost = me?.seeCost == true,
            onCancel = { editing = null },
            onNewProduct = if (me?.can("editProducts") == true) ({ nav.go("product-form/new") }) else null,
            onOk = { l ->
                set(if (ed.isEmpty()) d.copy(lines = d.lines + l) else d.copy(lines = d.lines.map { if (it.uid == ed) l else it }))
                editing = null
            },
        )
        return
    }

    Column(Modifier.fillMaxSize().imePadding()) {
        TopAppBar(
            title = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
            navigationIcon = { IconButton(onClick = { nav.popBackStack() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "পেছনে") } },
            actions = {
                if (buy && d.orderId == null && editId == null) {
                    // Cash / Credit, বিক্রির পাতার মতো; Cash = পুরো টাকা দেওয়া
                    Row(Modifier.padding(end = 4.dp).border(1.dp, brand, RoundedCornerShape(50)).padding(2.dp)) {
                        listOf(false to "Cash", true to "Credit").forEach { (cr, label) ->
                            val on = d.credit == cr
                            Text(
                                label,
                                color = if (on) MaterialTheme.colorScheme.onPrimary else brand,
                                fontWeight = FontWeight.SemiBold,
                                modifier = Modifier.background(if (on) brand else Color.Transparent, RoundedCornerShape(50)).clickable {
                                    set(d.copy(credit = cr, paidTouched = false, pays = listOf(d.payList.first().copy(amount = ""))))
                                }.padding(horizontal = 12.dp, vertical = 5.dp),
                            )
                        }
                    }
                }
                if (d.lines.isNotEmpty()) IconButton(onClick = { confirmClear = true }) { Icon(Icons.Filled.Delete, contentDescription = "সব মুছুন") }
            },
        )
        loadErr?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(12.dp)) }
        if (!loaded) { Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() }; return@Column }
        lastKey?.let { k -> outbox.firstOrNull { it.clientKey == k } }?.let { o ->
            Surface(color = if (o.state == "failed") MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.primaryContainer, modifier = Modifier.fillMaxWidth()) {
                Row(Modifier.padding(horizontal = 12.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    val what = Repo.KIND_LABEL[o.kind] ?: "কেনা"
                    Column(Modifier.weight(1f)) {
                        Text(
                            when (o.state) {
                                "done" -> "$what #${bn(o.number ?: 0)} সার্ভারে সেভ হয়েছে"
                                "failed" -> "আগের $what সার্ভার নেয়নি"
                                else -> "আগের $what ফোনে সেভ হয়েছে, নেট এলে যাবে"
                            },
                            fontWeight = FontWeight.SemiBold,
                        )
                        Text("${o.title} · ${tk(o.amount)}" + (if (o.state == "failed") " · ${o.error ?: ""}" else ""), style = MaterialTheme.typography.bodySmall, maxLines = 2)
                    }
                    TextButton(onClick = { if (o.state == "done" && o.kind == "purchase" && o.serverId != null) nav.go("purchase/${o.serverId}") else nav.go("out/${o.clientKey}") }) { Text(if (o.state == "failed") "ঠিক করুন" else "দেখুন") }
                    IconButton(onClick = { lastKey = null }) { Icon(Icons.Filled.Clear, contentDescription = "বন্ধ") }
                }
            }
        }
        // বিল নম্বর আর তারিখ
        Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)).padding(horizontal = 12.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("বিল নম্বর: সেভের পর", style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
            Row(Modifier.clickable(enabled = canBackdate) { pickDate = true }, verticalAlignment = Alignment.CenterVertically) {
                Text("তারিখ: " + Fmt.date(d.date ?: todayDhaka()), style = MaterialTheme.typography.bodySmall, color = if (canBackdate) brand else Color.Unspecified)
                if (canBackdate) Icon(Icons.Filled.DateRange, null, Modifier.padding(start = 4.dp).size(16.dp), tint = brand)
            }
        }
        LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            item { Spacer(Modifier.height(2.dp)) }
            item {
                OutlinedTextField(
                    value = d.partyName ?: "",
                    onValueChange = {}, readOnly = true, enabled = false,
                    label = { Text("সাপ্লায়ার") },
                    placeholder = { Text("সাপ্লায়ার বাছুন") },
                    trailingIcon = {
                        if (d.partyId != null && d.orderId == null) IconButton(onClick = { set(d.copy(partyId = null, partyName = null)) }) { Icon(Icons.Filled.Clear, "সরান") }
                        else Icon(Icons.Filled.Search, null)
                    },
                    colors = OutlinedTextFieldDefaults.colors(disabledTextColor = MaterialTheme.colorScheme.onSurface, disabledBorderColor = MaterialTheme.colorScheme.outline, disabledLabelColor = MaterialTheme.colorScheme.onSurfaceVariant, disabledTrailingIconColor = MaterialTheme.colorScheme.onSurfaceVariant, disabledPlaceholderColor = MaterialTheme.colorScheme.onSurfaceVariant),
                    modifier = Modifier.fillMaxWidth().clickable(enabled = d.orderId == null) { pick = true },
                )
                d.partyId?.let { id -> parties.firstOrNull { it.e.id == id }?.let { p -> if (p.balance != 0L) Text(if (p.balance < 0) "আগের দেনা ${tk(-p.balance)}" else "আগের পাওনা ${tk(p.balance)}", style = MaterialTheme.typography.bodySmall, color = Warn, modifier = Modifier.padding(top = 2.dp)) } }
            }
            if (buy) item { OutlinedTextField(d.billNo, { set(d.copy(billNo = it.take(40))) }, label = { Text("সাপ্লায়ারের মেমো নং (ইচ্ছা হলে)") }, singleLine = true, modifier = Modifier.fillMaxWidth()) }
            if (buy && d.orderId == null && editId == null) item {
                OutlinedButton(onClick = { nav.go("photo/purchase") }, modifier = Modifier.fillMaxWidth()) { Icon(Icons.Filled.PhotoCamera, null); Text("  খাতা বা মেমোর ছবি থেকে") }
            }
            itemsIndexed(d.lines, key = { _, l -> l.uid }) { i, l ->
                Section(Modifier.clickable { editing = l.uid }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("${bn(i + 1)}.", color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(end = 8.dp))
                        Column(Modifier.weight(1f)) {
                            Text(l.name, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Text("${Fmt.qty(l.q)} ${l.unit} × ${tk(l.p)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            if (buy && l.salePrice.isNotBlank()) {
                                val old = byId[l.productId]?.e?.salePrice
                                val sp = Fmt.parseMoney(l.salePrice)
                                Text("বিক্রি দাম ${tk(sp)}" + (if (old != null && old != sp) " (আগে ${tk(old)})" else ""), style = MaterialTheme.typography.bodySmall, color = if (old != null && old != sp) brand else MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                        Text(tk(l.total), fontWeight = FontWeight.Bold)
                        IconButton(onClick = { set(d.copy(lines = d.lines.filter { it.uid != l.uid })) }) { Icon(Icons.Filled.Delete, contentDescription = "মুছুন") }
                    }
                }
            }
            item {
                Surface(color = brand.copy(alpha = 0.12f), shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth().clickable { editing = "" }) {
                    Row(Modifier.padding(14.dp), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.AddCircleOutline, null, tint = brand)
                        Text("  আইটেম যোগ করুন", color = brand, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            if (mode != PurMode.Return) item {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("ডিসকাউন্ট", modifier = Modifier.width(78.dp))
                    UnitField("%", d.discPct, { v -> set(d.copy(discPct = v, discount = if (v.isBlank()) "" else d.discount)) }, Modifier.weight(1f), Warn)
                    UnitField("৳", if (d.discPct.isNotBlank()) Fmt.moneyInput(d.disc) else d.discount, { v -> set(d.copy(discount = v, discPct = "")) }, Modifier.weight(1f), brand)
                }
            }
            item {
                Section {
                    SumRow("মোট মূল্য") { Text((if (d.lines.isNotEmpty()) "${Fmt.qty(d.totalQty)}টা · " else "") + tk(d.subtotal), style = MaterialTheme.typography.titleMedium) }
                    if (d.disc > 0) SumRow("ডিসকাউন্ট") { Text("-" + tk(d.disc)) }
                    SumRow("সর্বমোট মূল্য", strong = true) { Text(tk(total), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold) }
                    when (mode) {
                        PurMode.Purchase -> {
                            if (adv > 0) SumRow("অগ্রিম থেকে কাটা") { Text(tk(adv), color = brand) }
                            SumRow("দিলাম", strong = true) { Text(tk(paid), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold) }
                            if (due > 0) SumRow("বাকি (দেনা)") { Text(tk(due), color = Danger, fontWeight = FontWeight.Bold) }
                        }
                        PurMode.Return -> if (total - paid > 0) SumRow("দেনা থেকে কাটা") { Text(tk(total - paid)) }
                        PurMode.Order -> if (paid > 0) SumRow("অগ্রিম") { Text(tk(paid)) }
                    }
                }
            }
            item {
                Section {
                    Text(when (mode) { PurMode.Purchase -> "পেমেন্টের মাধ্যম"; PurMode.Return -> "সাপ্লায়ার নগদে ফেরত দিল"; PurMode.Order -> "অগ্রিম দেওয়া (ইচ্ছা হলে)" }, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(6.dp))
                    if (!buy) {
                        val p0 = d.payList.first()
                        PayRow(methods, p0, p0.amount, { m -> set(d.copy(pays = listOf(p0.copy(method = m)))) }, { a -> set(d.copy(pays = listOf(p0.copy(amount = a)))) }, null)
                        if (mode == PurMode.Order) TextButton(onClick = { pickDue = true }) { Text("মাল আসার তারিখ: " + (d.dueDate?.let { Fmt.date(it) } ?: "ঠিক নেই")) }
                    } else {
                        // হাতে লিখলে তখনকার হিসাব থেকে শুরু
                        fun base() = d.payList.mapIndexed { j, p -> p.copy(amount = Fmt.moneyInput(payAmounts.getOrElse(j) { 0 })) }
                        d.payList.forEachIndexed { i, pay ->
                            PayRow(
                                methods = methods, pay = pay,
                                shown = if (d.paidTouched) pay.amount else Fmt.moneyInput(payAmounts.getOrElse(i) { 0 }),
                                onMethod = { m -> set(d.copy(pays = d.payList.mapIndexed { j, p -> if (j == i) p.copy(method = m) else p })) },
                                onAmount = { a -> set(d.copy(paidTouched = true, pays = (if (d.paidTouched) d.payList else base()).mapIndexed { j, p -> if (j == i) p.copy(amount = a) else p })) },
                                onRemove = if (i > 0) ({ set(d.copy(pays = d.payList.filterIndexed { j, _ -> j != i })) }) else null,
                            )
                            Spacer(Modifier.height(6.dp))
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (methods.size > 1) TextButton(onClick = {
                                val b = if (d.paidTouched) d.payList else base()
                                val used = b.map { it.method }.toSet()
                                set(d.copy(paidTouched = true, pays = b + DPay(method = methods.firstOrNull { it.id !in used }?.id ?: "cash", amount = "")))
                            }) { Icon(Icons.Filled.Add, null); Text(" আরেক মাধ্যম") }
                            Spacer(Modifier.weight(1f))
                            if (d.paidTouched) TextButton(onClick = { set(d.copy(paidTouched = false, pays = listOf(d.payList.first().copy(amount = "")))) }) { Text(if (d.credit) "সব বাকি" else "পুরো টাকা") }
                        }
                    }
                }
            }
            item { OutlinedTextField(d.note, { set(d.copy(note = it.take(250))) }, label = { Text("নোট (ইচ্ছা হলে)") }, modifier = Modifier.fillMaxWidth()) }
            item { Spacer(Modifier.height(16.dp)) }
        }
        Surface(tonalElevation = 3.dp) {
            Column(Modifier.fillMaxWidth().padding(12.dp)) {
                err?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(bottom = 8.dp)) }
                Button(onClick = { save() }, enabled = d.lines.isNotEmpty() && loaded && !saving && loadErr == null, modifier = Modifier.fillMaxWidth().height(54.dp)) {
                    if (saving) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp) else Text("সেভ করুন · ${tk(total)}", style = MaterialTheme.typography.titleMedium)
                }
            }
        }
    }
    if (pick) PartyPicker(repo, parties.filter { it.e.type == "supplier" }, onDismiss = { pick = false }, type = "supplier") { p -> set(d.copy(partyId = p.e.id, partyName = p.e.name)); pick = false }
    if (pickDate) DatePick(d.date ?: todayDhaka(), { pickDate = false }) { set(d.copy(date = it)); pickDate = false }
    if (pickDue) DatePick(d.dueDate ?: todayDhaka(), { pickDue = false }) { set(d.copy(dueDate = it)); pickDue = false }
    if (confirmClear) Confirm("সব মুছবেন?", "এই লেখার সব লাইন মুছে যাবে।", "মুছুন", { set(PDraft(clientKey = if (fromOrderId == null && editId == null) Repo.newKey() else d.clientKey, partyId = d.partyId, partyName = d.partyName, orderId = d.orderId, advanceAvail = d.advanceAvail, credit = d.credit)); confirmClear = false }, { confirmClear = false })
}

// কেনার "নতুন আইটেম লাইন": পণ্য খোঁজা, পরিমাণ, কেনা দাম, বিক্রি দাম, মোট, বাতিল / ঠিক আছে
@Composable
fun PurchaseLineScreen(
    products: List<Product>,
    initial: PLine?,
    mode: PurMode,
    seeCost: Boolean,
    onCancel: () -> Unit,
    onOk: (PLine) -> Unit,
    onNewProduct: (() -> Unit)? = null,
) {
    var line by remember { mutableStateOf(initial) }
    var q by remember { mutableStateOf(initial?.name ?: "") }
    var searching by remember { mutableStateOf(initial == null) }
    var err by remember { mutableStateOf<String?>(null) }
    val byId = remember(products) { products.associateBy { it.e.id } }
    val results = remember(q, products, searching) {
        val base = products.filter { it.e.active && !it.e.isService }
        if (q.isBlank() || (initial != null && q == initial.name)) base.take(100) else Search.search(base, q, 50)
    }
    val focus = remember { FocusRequester() }
    val qtyFocus = remember { FocusRequester() }
    LaunchedEffect(Unit) { if (initial == null) runCatching { focus.requestFocus() } }
    LaunchedEffect(searching, line?.productId) { if (!searching && line != null && initial?.productId != line?.productId) runCatching { kotlinx.coroutines.delay(150); qtyFocus.requestFocus() } }
    androidx.activity.compose.BackHandler(onBack = onCancel)
    val buy = mode == PurMode.Purchase

    Column(Modifier.fillMaxSize().imePadding()) {
        TopAppBar(
            title = { Text(if (initial == null) "নতুন আইটেম লাইন" else "আইটেম লাইন বদলান") },
            navigationIcon = { IconButton(onClick = onCancel) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "পেছনে") } },
        )
        OutlinedTextField(
            value = q,
            onValueChange = { q = it; searching = true },
            singleLine = true,
            label = { Text("পণ্যের নাম") },
            placeholder = { Text("নাম, কোড বা মডেল লিখুন") },
            leadingIcon = { Icon(Icons.Filled.Search, null) },
            trailingIcon = {
                Row {
                    if (q.isNotEmpty()) IconButton(onClick = { q = ""; searching = true }) { Icon(Icons.Filled.Clear, "মুছুন") }
                    if (onNewProduct != null) IconButton(onClick = onNewProduct) { Icon(Icons.Filled.Add, "নতুন প্রোডাক্ট", tint = MaterialTheme.colorScheme.primary) }
                }
            },
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 4.dp).focusRequester(focus),
        )
        val l = line
        if (searching || l == null) {
            LazyColumn(Modifier.weight(1f)) {
                if (q.isNotBlank() && results.isEmpty()) item { Text("কিছু পাওয়া যায়নি", color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(16.dp)) }
                items(results, key = { "r" + it.e.id }) { p ->
                    PickRow(p, seeCost || buy) {
                        // অন্য মাল বাছলে পরিমাণ থাকে, দাম নতুনটা থেকে
                        val nl = PLine(uid = l?.uid ?: UUID.randomUUID().toString(), productId = p.e.id, name = p.e.name, unit = p.e.unit, qty = l?.qty ?: "1", price = Fmt.moneyInput(p.e.purchasePrice ?: 0), salePrice = if (buy) Fmt.moneyInput(p.e.salePrice) else "")
                        line = nl; q = p.e.name; searching = false; err = null
                    }
                    HorizontalDivider()
                }
            }
        } else {
            val p = byId[l.productId]
            LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                item {
                    val info = buildList {
                        p?.let { add("স্টক ${qty(it.stock)} ${l.unit}") }
                        p?.e?.purchasePrice?.let { add("গড় কেনা দাম ${tk(it)}") }
                        p?.let { add("বিক্রি দাম ${tk(it.e.salePrice)}") }
                    }.joinToString(" · ")
                    if (info.isNotEmpty()) Text(info, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                item { MoneyField("পরিমাণ", l.qty, { v -> line = l.copy(qty = v) }, Modifier.fillMaxWidth().focusRequester(qtyFocus)) }
                item { MoneyField(if (mode == PurMode.Return) "ফেরত দাম ৳" else "কেনা দাম ৳ (প্রতিটা)", l.price, { v -> line = l.copy(price = v) }, Modifier.fillMaxWidth()) }
                if (buy) item {
                    MoneyField("বিক্রি দাম ৳ (প্রতিটা)", l.salePrice, { v -> line = l.copy(salePrice = v) }, Modifier.fillMaxWidth())
                    val sp = Fmt.parseMoney(l.salePrice)
                    if (l.salePrice.isNotBlank() && sp in 1 until l.p) Text("বিক্রি দাম কেনা দামের চেয়ে কম", color = Warn, style = MaterialTheme.typography.bodySmall)
                }
                item {
                    Section {
                        SumRow("মোট", strong = true) { Text("${Fmt.qty(l.q)} × ${tk(l.p)} = ${tk(l.total)}", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold) }
                    }
                }
                err?.let { item { Text(it, color = MaterialTheme.colorScheme.error) } }
                item {
                    Row(Modifier.fillMaxWidth().padding(top = 4.dp, bottom = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedButton(onClick = onCancel, modifier = Modifier.weight(1f).height(52.dp)) { Text("বাতিল") }
                        Button(
                            onClick = {
                                val x = line
                                when {
                                    x == null -> err = "প্রোডাক্ট বাছুন"
                                    x.q <= 0 -> err = "পরিমাণ শূন্যের বেশি হতে হবে"
                                    else -> onOk(x)
                                }
                            },
                            modifier = Modifier.weight(1f).height(52.dp),
                        ) { Text("ঠিক আছে") }
                    }
                }
            }
        }
    }
}
