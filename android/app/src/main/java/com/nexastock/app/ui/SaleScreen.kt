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
import androidx.compose.material3.Text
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
import com.nexastock.app.data.OrderReq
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

enum class SaleMode { Sale, Quote, Order }

@Composable
fun SaleScreen(
    repo: Repo,
    nav: NavHostController,
    mode: SaleMode,
    editKey: String? = null, // ফোনে আটকে থাকা বিক্রি ঠিক করা
    serverEditId: String? = null, // সেভ হওয়া বিক্রি এডিট (মালিক, নেট লাগে)
    fromKind: String? = null, // "quote" / "order" থেকে বিক্রিতে নেওয়া
    fromId: String? = null,
) {
    val me by repo.me.collectAsState()
    val products by repo.products.collectAsState(initial = emptyList())
    val parties by repo.parties.collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()
    val draftKey = when {
        editKey != null -> "draft:edit:$editKey"
        serverEditId != null -> "draft:mod:$serverEditId"
        fromId != null -> "draft:from:$fromId"
        mode == SaleMode.Quote -> "draft:quote"
        mode == SaleMode.Order -> "draft:order"
        else -> "draft:new"
    }
    val stored = remember(draftKey) { DraftStore.load(repo, draftKey) }
    var d by remember { mutableStateOf(stored ?: Draft()) }
    var loaded by remember { mutableStateOf(stored != null || (editKey == null && serverEditId == null && fromId == null)) }
    var loadErr by remember { mutableStateOf<String?>(null) }
    val names = remember(products) { products.associate { it.e.id to (it.e.name to it.e.unit) } }
    // আগের লেখা আনা: ফোনে আটকে থাকা বিক্রি, সার্ভারের বিক্রি (এডিট), কোটেশন বা অর্ডার
    LaunchedEffect(draftKey, products.isNotEmpty()) {
        if (loaded || products.isEmpty()) return@LaunchedEffect
        when {
            editKey != null -> repo.outItem(editKey)?.let { o ->
                val r = json.decodeFromString(SaleReq.serializer(), o.payload)
                d = Draft.fromReq(r, parties.firstOrNull { it.e.id == r.partyId }?.name, names)
            }
            serverEditId != null -> when (val r = repo.op("saleEditable", buildJsonObject { put("id", serverEditId) }, SaleEditable.serializer())) {
                is Out.Ok -> {
                    val x = r.data
                    if (!x.canEdit) loadErr = "এই বিক্রি এডিট করা যাবে না (ফেরত হওয়া, বাতিল বা অর্ডারের বিক্রি)।"
                    d = Draft(
                        clientKey = serverEditId, date = x.date, partyId = x.partyId, partyName = parties.firstOrNull { it.e.id == x.partyId }?.name,
                        customerName = x.customerName ?: "",
                        lines = x.items.map { DLine(productId = it.productId ?: "", name = it.name, unit = it.unit, qty = Fmt.qty(it.qty, false), price = Fmt.moneyInput(it.price), disc = Fmt.moneyInput(it.discount), discTouched = true) },
                        billDisc = Fmt.moneyInput(x.discount), delivery = Fmt.moneyInput(x.deliveryFee),
                        pays = x.payments.filter { it.method != "advance" }.map { DPay(it.method, Fmt.moneyInput(it.amount)) }.ifEmpty { listOf(DPay(amount = "0")) },
                        paidTouched = true, note = x.note ?: "",
                    )
                }
                is Out.Fail -> loadErr = r.message
                else -> loadErr = "নেট নেই। এডিট করতে নেট লাগে।"
            }
            fromId != null -> when (val r = repo.op(if (fromKind == "order") "orderGet" else "quotationGet", buildJsonObject { put("id", fromId) }, DocDetail.serializer())) {
                is Out.Ok -> {
                    val x = r.data
                    val lines = x.items.mapNotNull { i ->
                        val left = if (fromKind == "order") i.qty - i.doneQty else i.qty
                        val pid = i.productId ?: return@mapNotNull null
                        if (left <= 0) null else DLine(productId = pid, name = i.name, unit = i.unit, qty = Fmt.qty(left, false), price = Fmt.moneyInput(i.price), disc = Fmt.moneyInput(if (left == i.qty) i.discount else 0), discTouched = true)
                    }
                    d = Draft(
                        partyId = x.party?.id, partyName = x.party?.name, customerName = x.customerName ?: "", lines = lines,
                        billDisc = if (fromKind == "quote") Fmt.moneyInput(x.discount) else "", delivery = if (fromKind == "quote") Fmt.moneyInput(x.deliveryFee) else "",
                        quotationId = if (fromKind == "quote") x.id else null,
                        salesOrderId = if (fromKind == "order") x.id else null,
                        advanceAvail = if (fromKind == "order") x.advanceLeft else 0,
                    )
                }
                is Out.Fail -> loadErr = r.message
                else -> loadErr = "নেট নেই। কোটেশন/অর্ডার আনতে নেট লাগে।"
            }
        }
        loaded = true
    }
    fun set(nd: Draft) {
        d = nd
        DraftStore.save(repo, draftKey, nd)
    }

    var q by remember { mutableStateOf("") }
    var pickParty by remember { mutableStateOf(false) }
    var pickDate by remember { mutableStateOf(false) }
    var pickDue by remember { mutableStateOf(false) }
    var confirmClear by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }
    var lastKey by rememberSaveable { mutableStateOf<String?>(null) }
    val outbox by repo.outbox.collectAsState(initial = emptyList())

    val byId = remember(products) { products.associateBy { it.e.id } }
    val results = remember(q, products) { if (q.isBlank()) emptyList() else Search.search(products, q, 25) }
    val t = d.totals()
    val seeCost = me?.seeCost == true
    val isSale = mode == SaleMode.Sale
    val ruleLines = d.lines.map { l ->
        val p = byId[l.productId]
        RuleLine(l.productId, l.name, l.q, l.p, if (seeCost) p?.e?.purchasePrice else null, p?.stock ?: 0.0, p?.e?.isService ?: false)
    }
    // এডিটে আগের বিলের মাল স্টকে ফেরত ধরে দেখানো হয়
    val over = if (isSale && serverEditId == null) SaleRules.overStock(ruleLines).toSet() else emptySet()
    val below = if (mode != SaleMode.Quote) SaleRules.belowCost(ruleLines, me?.rules?.allowBelowCost == true).toSet() else emptySet()
    val profit = if (seeCost && d.lines.isNotEmpty() && me?.can("viewCost") == true) SaleMath.profit(t.total, Fmt.parseMoney(d.delivery), d.lines.map { it.q to (byId[it.productId]?.e?.purchasePrice ?: 0L) }) else null
    val canBackdate = me?.can("viewCost") == true
    val adv = d.advanceUse(t.total)
    val title = when {
        serverEditId != null -> "বিক্রি এডিট"
        editKey != null -> "বিক্রি ঠিক করুন"
        d.salesOrderId != null -> "অর্ডারের মাল দিন"
        d.quotationId != null -> "কোটেশন থেকে বিক্রি"
        mode == SaleMode.Quote -> "নতুন কোটেশন"
        mode == SaleMode.Order -> "নতুন সেলস অর্ডার"
        else -> "নতুন বিক্রি"
    }

    fun save() {
        error = null
        val m = me ?: return
        if (m.subscription.status == "expired") { error = "সাবস্ক্রিপশনের মেয়াদ শেষ। নতুন এন্ট্রি দিতে পেমেন্ট করুন।"; return }
        if (d.lines.isEmpty()) { error = "অন্তত একটা প্রোডাক্ট যোগ করুন"; return }
        if (d.lines.any { it.q <= 0 }) { error = "পরিমাণ শূন্যের বেশি হতে হবে"; return }
        if (d.lines.any { byId[it.productId] == null }) { error = "কিছু প্রোডাক্ট এখন তালিকায় নেই, সেই লাইন মুছে দিন"; return }
        if (Fmt.parseMoney(d.billDisc) > t.subtotal + Fmt.parseMoney(d.delivery)) { error = "ছাড় বিলের চেয়ে বেশি হতে পারে না"; return }
        if (below.isNotEmpty()) { error = "কেনা দামের চেয়ে কমে বিক্রি করা যাবে না: ${below.take(5).joinToString(", ")}। কম দিতে হলে ছাড় হিসেবে দিন।"; return }
        if (isSale && m.rules.blockNoStock && over.isNotEmpty()) { error = "স্টকে নেই বা কম আছে: ${over.take(5).joinToString(", ")}"; return }
        if (isSale && t.due > 0 && d.partyId == null) { error = "বাকিতে বিক্রি করতে কাস্টমার বেছে নিন"; return }
        val date = if (canBackdate && d.date != null) d.date else todayDhaka()
        val items = d.lines.map { SaleItemReq(it.productId, it.q, it.p, it.d) }
        val who = d.partyName ?: d.customerName.trim().ifEmpty { if (mode == SaleMode.Sale) "নগদ বিক্রি" else "কাস্টমার ছাড়া" }
        val amounts = d.payAmounts()
        val payments = (d.pays.mapIndexed { i, p -> PaymentReq(p.method, amounts.getOrElse(i) { 0 }) } + (if (adv > 0) listOf(PaymentReq("advance", adv)) else emptyList())).filter { it.amount > 0 }
        saving = true
        scope.launch {
            var ok = true
            when {
                serverEditId != null -> {
                    val input = buildJsonObject {
                        put("clientKey", serverEditId); put("date", date); d.partyId?.let { put("partyId", it) }
                        put("customerName", d.customerName.trim().ifEmpty { null })
                        put("items", json.encodeToJsonElement(ListSerializer(SaleItemReq.serializer()), items))
                        put("discount", Fmt.parseMoney(d.billDisc)); put("deliveryFee", Fmt.parseMoney(d.delivery))
                        put("payments", json.encodeToJsonElement(ListSerializer(PaymentReq.serializer()), payments))
                        put("note", d.note.trim().ifEmpty { null })
                    }
                    when (val r = repo.op("saleEdit", buildJsonObject { put("id", serverEditId); put("input", input) }, JsonObject.serializer())) {
                        is Out.Ok -> repo.syncNow()
                        is Out.Fail -> { ok = false; error = r.message }
                        else -> { ok = false; error = "নেট নেই। এডিট সেভ করতে নেট লাগে, লেখা রাখা আছে।" }
                    }
                }
                mode == SaleMode.Quote -> {
                    val req = QuoteReq(d.clientKey, date, d.partyId, d.customerName.trim().ifEmpty { null }, items, Fmt.parseMoney(d.billDisc), Fmt.parseMoney(d.delivery), d.note.trim().ifEmpty { null })
                    repo.queue("quote", req.clientKey, json.encodeToString(QuoteReq.serializer(), req), who, t.total, 0, date, null)
                }
                mode == SaleMode.Order -> {
                    val a = Fmt.parseMoney(d.pays.firstOrNull()?.amount)
                    val req = OrderReq("sale", d.clientKey, date, d.dueDate, d.partyId, d.customerName.trim().ifEmpty { null }, items, Fmt.parseMoney(d.billDisc), Fmt.parseMoney(d.delivery), a, d.pays.firstOrNull()?.method, d.note.trim().ifEmpty { null })
                    repo.queue("order", req.clientKey, json.encodeToString(OrderReq.serializer(), req), who, t.total, if (d.partyId != null) -a else 0, date, d.partyId)
                }
                else -> {
                    val req = SaleReq(
                        clientKey = d.clientKey, date = date, partyId = d.partyId, customerName = d.customerName.trim().ifEmpty { null },
                        items = items, discount = Fmt.parseMoney(d.billDisc), deliveryFee = Fmt.parseMoney(d.delivery), payments = payments,
                        note = d.note.trim().ifEmpty { null }, quotationId = d.quotationId, salesOrderId = d.salesOrderId,
                    )
                    repo.queueSale(req, who, t.total, t.due + (if (adv > 0) adv else 0))
                }
            }
            withContext(Dispatchers.Main) {
                saving = false
                if (!ok) return@withContext
                q = ""
                DraftStore.save(repo, draftKey, null)
                if (draftKey == "draft:new" || draftKey == "draft:quote" || draftKey == "draft:order") {
                    lastKey = d.clientKey
                    d = Draft()
                } else nav.popBackStack()
            }
        }
    }

    Column(Modifier.fillMaxSize().imePadding()) {
        TopAppBar(
            title = { Text(title) },
            navigationIcon = { if (draftKey != "draft:new") IconButton(onClick = { nav.popBackStack() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "পেছনে") } },
            actions = { if (d.lines.isNotEmpty() && serverEditId == null) TextButton(onClick = { confirmClear = true }) { Text("সব মুছুন") } },
        )
        loadErr?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(12.dp)) }
        if (!loaded) { Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() }; return@Column }
        lastKey?.let { k -> outbox.firstOrNull { it.clientKey == k } }?.let { o ->
            Surface(color = if (o.state == "failed") MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.primaryContainer, modifier = Modifier.fillMaxWidth()) {
                Row(Modifier.padding(horizontal = 12.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    val what = Repo.KIND_LABEL[o.kind] ?: "বিক্রি"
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
                    if (o.state == "done" && o.kind == "sale" && o.serverId != null) TextButton(onClick = { nav.go("print/sales/${o.serverId}") }) { Text("প্রিন্ট") }
                    TextButton(onClick = { if (o.state == "done" && o.kind == "sale" && o.serverId != null) nav.go("sale/${o.serverId}") else nav.go("out/${o.clientKey}") }) { Text(if (o.state == "failed") "ঠিক করুন" else "দেখুন") }
                    IconButton(onClick = { lastKey = null }) { Icon(Icons.Filled.Clear, contentDescription = "বন্ধ") }
                }
            }
        }
        // সার্চ সবসময় উপরে; লিখলে নিচে শুধু ফল দেখায়, বাছলে লাইনে যোগ হয়
        OutlinedTextField(
            value = q, onValueChange = { q = it }, singleLine = true,
            placeholder = { Text("প্রোডাক্ট খুঁজে যোগ করুন") },
            leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
            trailingIcon = { if (q.isNotEmpty()) IconButton(onClick = { q = "" }) { Icon(Icons.Filled.Clear, contentDescription = "মুছুন") } },
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 4.dp),
        )
        if (q.isNotBlank()) {
            LazyColumn(Modifier.weight(1f)) {
                if (results.isEmpty()) item { Text("কিছু পাওয়া যায়নি", color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(16.dp)) }
                items(results, key = { "r" + it.e.id }) { p ->
                    ProductRow(p, seeCost) {
                        set(d.add(p))
                        q = ""
                    }
                    HorizontalDivider()
                }
            }
        } else LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item {
                Row(
                    Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.shapes.medium).clickable(enabled = d.salesOrderId == null) { pickParty = true }.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("কাস্টমার", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(d.partyName ?: if (isSale) "নগদ বিক্রি" else "কাস্টমার বাছুন (ইচ্ছা হলে)", fontWeight = FontWeight.SemiBold)
                        d.partyId?.let { id -> parties.firstOrNull { it.e.id == id }?.let { p -> if (p.balance != 0L) Text("আগের বাকি ${tk(p.balance)}", style = MaterialTheme.typography.bodySmall, color = Warn) } }
                    }
                    if (d.partyId != null && d.salesOrderId == null) TextButton(onClick = { set(d.copy(partyId = null, partyName = null)) }) { Text("সরান") } else if (d.salesOrderId == null) Text("বদলান", color = MaterialTheme.colorScheme.primary)
                }
            }
            item {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(selected = !d.wholesale, onClick = { set(d.copy(wholesale = false)) }, label = { Text("খুচরা") })
                    FilterChip(selected = d.wholesale, onClick = { set(d.copy(wholesale = true)) }, label = { Text("পাইকারি") })
                    Spacer(Modifier.weight(1f))
                    if (canBackdate) TextButton(onClick = { pickDate = true }) { Text(if (d.date == null || d.date == todayDhaka()) "আজ" else Fmt.date(d.date)) }
                }
            }
            if (d.lines.isEmpty()) item { Empty("উপরে প্রোডাক্টের নাম, কোড বা মডেল লিখে যোগ করুন") }
            items(d.lines, key = { it.uid }) { l ->
                LineCard(
                    l = l,
                    stock = byId[l.productId]?.let { if (it.e.isService || !isSale) null else it.stock },
                    over = l.name in over,
                    below = l.name in below,
                    cost = if (seeCost) byId[l.productId]?.e?.purchasePrice else null,
                    onChange = { nl -> set(d.copy(lines = d.lines.map { if (it.uid == l.uid) nl else it })) },
                    onDelete = { set(d.copy(lines = d.lines.filter { it.uid != l.uid })) },
                )
            }
            if (d.lines.isNotEmpty()) item {
                Section {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        MoneyField("বিলে ছাড় ৳", d.billDisc, { set(d.copy(billDisc = it)) }, Modifier.weight(1f))
                        MoneyField("ডেলিভারি ৳", d.delivery, { set(d.copy(delivery = it)) }, Modifier.weight(1f))
                    }
                    if (mode == SaleMode.Order) {
                        Spacer(Modifier.height(8.dp))
                        Text("অগ্রিম (ইচ্ছা হলে)", style = MaterialTheme.typography.labelLarge)
                        PayRow(me?.paymentMethods ?: emptyList(), d.pays.first(), d.pays.first().amount, { m -> set(d.copy(pays = listOf(d.pays.first().copy(method = m)))) }, { a -> set(d.copy(pays = listOf(d.pays.first().copy(amount = a)))) }, null)
                        TextButton(onClick = { pickDue = true }) { Text("মাল দেওয়ার তারিখ: " + (d.dueDate?.let { Fmt.date(it) } ?: "ঠিক নেই")) }
                    }
                    if (isSale) {
                        Spacer(Modifier.height(8.dp))
                        Text("টাকা নেওয়া", style = MaterialTheme.typography.labelLarge)
                        if (adv > 0) Text("অর্ডারের অগ্রিম থেকে কাটা: ${tk(adv)}", color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.bodySmall)
                        d.pays.forEachIndexed { i, pay ->
                            PayRow(
                                methods = me?.paymentMethods ?: emptyList(),
                                pay = pay,
                                shown = if (i == 0 && !d.paidTouched) Fmt.moneyInput(t.total - adv) else pay.amount,
                                onMethod = { m -> set(d.copy(pays = d.pays.mapIndexed { j, p -> if (j == i) p.copy(method = m) else p })) },
                                onAmount = { a ->
                                    val base = if (!d.paidTouched) d.pays.mapIndexed { j, p -> if (j == 0) p.copy(amount = Fmt.moneyInput(t.total - adv)) else p } else d.pays
                                    set(d.copy(paidTouched = true, pays = base.mapIndexed { j, p -> if (j == i) p.copy(amount = a) else p }))
                                },
                                onRemove = if (i > 0) ({ set(d.copy(pays = d.pays.filterIndexed { j, _ -> j != i })) }) else null,
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                            if ((me?.paymentMethods?.size ?: 1) > 1) TextButton(onClick = {
                                val base = if (!d.paidTouched) d.pays.mapIndexed { j, p -> if (j == 0) p.copy(amount = Fmt.moneyInput(t.total - adv)) else p } else d.pays
                                set(d.copy(paidTouched = true, pays = base + DPay(method = me?.paymentMethods?.firstOrNull { it.id != "cash" }?.id ?: "cash")))
                            }) { Text("+ মাধ্যম") }
                            Spacer(Modifier.weight(1f))
                            TextButton(onClick = { set(d.copy(paidTouched = false, pays = listOf(d.pays.first().copy(amount = "")))) }) { Text("পুরো টাকা") }
                            if (d.partyId != null) TextButton(onClick = { set(d.copy(paidTouched = true, pays = listOf(d.pays.first().copy(amount = "0")))) }) { Text("সব বাকি") }
                        }
                    }
                    HorizontalDivider(Modifier.padding(vertical = 6.dp))
                    KV("মোট দাম", tk(t.subtotal))
                    if (Fmt.parseMoney(d.billDisc) > 0) KV("বিলে ছাড়", "-" + tk(Fmt.parseMoney(d.billDisc)))
                    if (Fmt.parseMoney(d.delivery) > 0) KV("ডেলিভারি", "+" + tk(Fmt.parseMoney(d.delivery)))
                    KV("সর্বমোট", tk(t.total), strong = true)
                    if (isSale) {
                        KV("জমা", tk(t.paid))
                        if (t.due > 0) KV("বাকি", tk(t.due), color = Danger, strong = true)
                        if (t.change > 0) KV("ফেরত দিন", tk(t.change), color = Warn)
                    }
                    profit?.let { KV("মোট লাভ (গড় কেনা দামে)", tk(it), color = if (it < 0) Danger else MaterialTheme.colorScheme.primary) }
                }
            }
            if (d.lines.isNotEmpty()) item {
                OutlinedTextField(value = d.note, onValueChange = { set(d.copy(note = it.take(250))) }, label = { Text("নোট (ইচ্ছা হলে)") }, modifier = Modifier.fillMaxWidth())
                if (d.partyId == null) OutlinedTextField(value = d.customerName, onValueChange = { set(d.copy(customerName = it.take(80))) }, label = { Text("কাস্টমারের নাম (রসিদে, ইচ্ছা হলে)") }, singleLine = true, modifier = Modifier.fillMaxWidth().padding(top = 8.dp))
            }
            if (over.isNotEmpty() && me?.rules?.blockNoStock != true) item {
                Text("স্টকের চেয়ে বেশি বিক্রি হচ্ছে: ${over.joinToString(", ")}। সেভ হবে, স্টক মাইনাসে যাবে।", color = Warn, style = MaterialTheme.typography.bodySmall)
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
        Surface(tonalElevation = 3.dp) {
            Column(Modifier.fillMaxWidth().padding(12.dp)) {
                error?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(bottom = 8.dp)) }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("সর্বমোট", style = MaterialTheme.typography.labelSmall)
                        Text(tk(t.total), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    }
                    Button(onClick = { save() }, enabled = !saving && d.lines.isNotEmpty() && loadErr == null, modifier = Modifier.height(52.dp).width(160.dp)) {
                        if (saving) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp) else Text("সেভ করুন")
                    }
                }
            }
        }
    }

    if (pickParty) PartyPicker(repo, parties.filter { it.e.type == "customer" }, onDismiss = { pickParty = false }) { p ->
        set(d.copy(partyId = p.e.id, partyName = p.e.name))
        pickParty = false
    }
    if (confirmClear) Confirm("সব মুছবেন?", "এই লেখার সব লাইন মুছে যাবে।", "মুছুন", { set(Draft(clientKey = if (draftKey == "draft:new" || draftKey == "draft:quote" || draftKey == "draft:order") Repo.newKey() else d.clientKey, quotationId = d.quotationId, salesOrderId = d.salesOrderId, advanceAvail = d.advanceAvail, partyId = d.partyId, partyName = d.partyName)) }) { confirmClear = false }
    if (pickDate) DatePick(d.date ?: todayDhaka(), onDismiss = { pickDate = false }) { set(d.copy(date = it)); pickDate = false }
    if (pickDue) DatePick(d.dueDate ?: todayDhaka(), onDismiss = { pickDue = false }) { set(d.copy(dueDate = it)); pickDue = false }
}

@Composable
private fun LineCard(l: DLine, stock: Double?, over: Boolean, below: Boolean, cost: Long?, onChange: (DLine) -> Unit, onDelete: () -> Unit) {
    Section {
        Row(verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f)) {
                Text(l.name, fontWeight = FontWeight.SemiBold, maxLines = 2, overflow = TextOverflow.Ellipsis)
                val info = buildList {
                    stock?.let { add("স্টক ${qty(it)} ${l.unit}") }
                    cost?.let { add("কেনা ${tk(it)}") }
                }.joinToString(" · ")
                if (info.isNotEmpty()) Text(info, style = MaterialTheme.typography.bodySmall, color = if (over) Danger else MaterialTheme.colorScheme.onSurfaceVariant)
                if (over) Text("স্টকের চেয়ে বেশি", style = MaterialTheme.typography.bodySmall, color = Danger)
                if (below) Text("দাম কেনা দামের চেয়ে কম", style = MaterialTheme.typography.bodySmall, color = Danger)
            }
            IconButton(onClick = onDelete) { Icon(Icons.Filled.Delete, contentDescription = "মুছুন") }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
            MoneyField("পরিমাণ", l.qty, { onChange(l.copy(qty = it).withAuto()) }, Modifier.weight(0.8f))
            MoneyField("দাম ৳", l.price, { onChange(l.copy(price = it).withAuto()) }, Modifier.weight(1f), isError = below)
            MoneyField("ছাড় ৳", l.disc, { onChange(l.copy(disc = it, discTouched = true)) }, Modifier.weight(0.9f))
        }
        Text("মোট ${tk(l.total)}", modifier = Modifier.align(Alignment.End).padding(top = 4.dp), fontWeight = FontWeight.Bold)
    }
}

@Composable
internal fun PayRow(methods: List<com.nexastock.app.data.MethodJ>, pay: DPay, shown: String, onMethod: (String) -> Unit, onAmount: (String) -> Unit, onRemove: (() -> Unit)?) {
    var open by remember { mutableStateOf(false) }
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Box {
            OutlinedButton(onClick = { open = true }, modifier = Modifier.width(110.dp)) { Text(methods.firstOrNull { it.id == pay.method }?.label ?: pay.method, maxLines = 1) }
            DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
                methods.forEach { m -> DropdownMenuItem(text = { Text(m.label) }, onClick = { onMethod(m.id); open = false }) }
            }
        }
        MoneyField("জমা ৳", shown, onAmount, Modifier.weight(1f))
        if (onRemove != null) IconButton(onClick = onRemove) { Icon(Icons.Filled.Clear, contentDescription = "বাদ") }
    }
}

// কাস্টমার বাছা: ফোনে রাখা তালিকা থেকে নাম/ফোনে খোঁজা; নতুন কাস্টমার শুধু নেট থাকলে
@Composable
fun PartyPicker(repo: Repo, list: List<Party>, onDismiss: () -> Unit, type: String = "customer", onPick: (Party) -> Unit) {
    var q by remember { mutableStateOf("") }
    var adding by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var err by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val shown = remember(q, list) { if (q.isBlank()) list.take(100) else Search.search(list, q, 100) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (adding) (if (type == "supplier") "নতুন সাপ্লায়ার" else "নতুন কাস্টমার") else (if (type == "supplier") "সাপ্লায়ার বাছুন" else "কাস্টমার বাছুন")) },
        text = {
            if (adding) Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("নাম") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text("মোবাইল (ইচ্ছা হলে)") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), modifier = Modifier.fillMaxWidth())
                err?.let { Text(it, color = MaterialTheme.colorScheme.error) }
                Text("নতুন যোগ করতে নেট লাগে।", style = MaterialTheme.typography.bodySmall)
            } else Column {
                OutlinedTextField(value = q, onValueChange = { q = it }, singleLine = true, placeholder = { Text("নাম বা ফোন") }, modifier = Modifier.fillMaxWidth())
                Column(Modifier.heightIn(max = 380.dp).verticalScroll(rememberScrollState())) {
                    shown.forEach { p ->
                        Row(Modifier.fillMaxWidth().clickable { onPick(p) }.padding(vertical = 10.dp)) {
                            Column(Modifier.weight(1f)) {
                                Text(p.name, fontWeight = FontWeight.Medium)
                                Text(listOfNotNull(p.e.phone, p.e.category).joinToString(" · "), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            if (p.balance != 0L) Text(tk(p.balance), color = if (p.balance > 0) Warn else Color.Unspecified)
                        }
                        HorizontalDivider()
                    }
                }
            }
        },
        confirmButton = {
            if (adding) TextButton(enabled = !busy && name.isNotBlank(), onClick = {
                busy = true; err = null
                scope.launch {
                    when (val r = repo.newCustomer(name.trim(), phone.trim().ifEmpty { null }, type)) {
                        is Out.Ok -> onPick(Party(com.nexastock.app.data.db.PartyE(r.data.id, r.data.type, r.data.name, r.data.phone, r.data.address, r.data.category, r.data.balance, r.data.s), r.data.balance))
                        is Out.Fail -> err = r.message
                        is Out.Offline -> err = "নেট সংযোগ নেই। নেট এলে আবার চেষ্টা করুন।"
                        Out.NeedLogin -> err = "আবার লগইন করুন"
                    }
                    busy = false
                }
            }) { Text("যোগ করুন") }
            else TextButton(onClick = { adding = true }) { Text(if (type == "supplier") "+ নতুন সাপ্লায়ার" else "+ নতুন কাস্টমার") }
        },
        dismissButton = { TextButton(onClick = { if (adding) adding = false else onDismiss() }) { Text(if (adding) "পেছনে" else "বন্ধ") } },
    )
}
