package com.nexastock.app.ui

import androidx.compose.material.icons.Icons

import androidx.compose.material3.TextButton

import androidx.compose.material3.Icon

import androidx.compose.material3.IconButton

import androidx.compose.foundation.lazy.itemsIndexed

import androidx.compose.material.icons.filled.Edit

import androidx.compose.material.icons.filled.Print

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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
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
import com.nexastock.app.data.Out
import com.nexastock.app.data.PartyFull
import com.nexastock.app.data.PartyInput
import com.nexastock.app.data.PurchaseDetail
import com.nexastock.app.data.PurchaseList
import com.nexastock.app.data.Repo
import com.nexastock.app.data.ReturnItemReq
import com.nexastock.app.data.ReturnReq
import com.nexastock.app.data.ReturnRow
import com.nexastock.app.data.SaleEditable
import com.nexastock.app.data.json
import com.nexastock.app.data.todayDhaka
import com.nexastock.app.ui.theme.Danger
import com.nexastock.app.ui.theme.Warn
import com.nexastock.core.Fmt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

fun rangeBody(r: Range, extra: kotlinx.serialization.json.JsonObjectBuilder.() -> Unit = {}) = buildJsonObject { put("from", r.from); put("to", r.to); extra() }

// ---------------- বিক্রি ফেরত ----------------
@Composable
fun ReturnScreen(repo: Repo, nav: NavHostController, saleId: String) {
    val me by repo.me.collectAsState()
    val scope = rememberCoroutineScope()
    val l = loadOp(saleId) { repo.op("saleEditable", buildJsonObject { put("id", saleId) }, SaleEditable.serializer()) }
    val key = remember { Repo.newKey() }
    var qtys by remember { mutableStateOf(mapOf<String, String>()) }
    var refund by remember { mutableStateOf<String?>(null) }
    var method by remember { mutableStateOf("cash") }
    var note by remember { mutableStateOf("") }
    var err by remember { mutableStateOf<String?>(null) }
    Column(Modifier.fillMaxSize().imePadding()) {
        Top("মাল ফেরত", nav)
        LoadBox(l) { s ->
            val sub = s.items.sumOf { it.total }
            val factor = if (sub > 0) ((sub - s.discount).toDouble() / sub).coerceIn(0.0, 1.0) else 1.0
            fun unit(i: com.nexastock.app.data.EditItem) = if (i.qty > 0) i.total * factor / i.qty else 0.0
            val total = s.items.sumOf { i -> Math.round(Fmt.parseQty(qtys[i.saleItemId]) * unit(i)) }
            val refundV = refund?.let { Fmt.parseMoney(it) } ?: total
            LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                item { Text("কাস্টমার: " + (s.customerName ?: "নগদ বিক্রি"), fontWeight = FontWeight.SemiBold) }
                item { Text("কতটা ফেরত নিচ্ছেন লিখুন। বিলে ছাড় থাকলে ফেরতের দামও সেই অনুপাতে।", style = MaterialTheme.typography.bodySmall) }
                items(s.items, key = { it.saleItemId }) { i ->
                    val left = i.qty - i.returnedQty
                    Section {
                        Text(i.name, fontWeight = FontWeight.Medium)
                        Text("বিক্রি ${qty(i.qty)} ${i.unit}" + (if (i.returnedQty > 0) ", আগে ফেরত ${qty(i.returnedQty)}" else "") + " · প্রতিটা ${tk(Math.round(unit(i)))}", style = MaterialTheme.typography.bodySmall)
                        if (left > 0) MoneyField("ফেরত পরিমাণ (সর্বোচ্চ ${qty(left)})", qtys[i.saleItemId] ?: "", { v -> qtys = qtys + (i.saleItemId to v) }, Modifier.fillMaxWidth(), isError = Fmt.parseQty(qtys[i.saleItemId]) > left + 1e-9)
                        else Text("সব ফেরত হয়ে গেছে", color = Warn)
                    }
                }
                item {
                    Section {
                        KV("ফেরতের মোট", tk(total), strong = true)
                        Text("নগদে ফেরত দিলেন", style = MaterialTheme.typography.labelLarge)
                        PayRow(me?.paymentMethods ?: emptyList(), DPay(method, refund ?: ""), refund ?: Fmt.moneyInput(total), { method = it }, { refund = it }, null)
                        if (total - refundV > 0) KV(if (s.partyId != null) "বাকি থেকে কাটা" else "বাকি থেকে কাটা (কাস্টমার লাগবে)", tk(total - refundV), color = if (s.partyId == null) Danger else androidx.compose.ui.graphics.Color.Unspecified)
                    }
                }
                item { OutlinedTextField(note, { note = it.take(250) }, label = { Text("কারণ / নোট") }, modifier = Modifier.fillMaxWidth()) }
                item { Spacer(Modifier.height(16.dp)) }
            }
            Surface(tonalElevation = 3.dp) {
                Column(Modifier.fillMaxWidth().padding(12.dp)) {
                    err?.let { Text(it, color = MaterialTheme.colorScheme.error) }
                    Button(modifier = Modifier.fillMaxWidth().height(52.dp), enabled = total > 0, onClick = {
                        err = null
                        val items = s.items.mapNotNull { i -> val q = Fmt.parseQty(qtys[i.saleItemId]); if (q <= 0 || i.productId == null) null else ReturnItemReq(i.productId, i.saleItemId, q, Math.round(unit(i))) }
                        if (s.items.any { Fmt.parseQty(qtys[it.saleItemId]) > it.qty - it.returnedQty + 1e-9 }) { err = "ফেরতের পরিমাণ বিক্রির চেয়ে বেশি"; return@Button }
                        if (refundV > total) { err = "ফেরতের টাকা মোটের চেয়ে বেশি"; return@Button }
                        if (total - refundV > 0 && s.partyId == null) { err = "কাস্টমার ছাড়া পুরো টাকা নগদে ফেরত দিতে হবে"; return@Button }
                        val req = ReturnReq(key, todayDhaka(), saleId, s.partyId, items, refundV, method, note.trim().ifEmpty { null })
                        scope.launch {
                            repo.queue("return", key, json.encodeToString(ReturnReq.serializer(), req), s.customerName ?: "নগদ বিক্রি", total, -(total - refundV), req.date, s.partyId)
                            withContext(Dispatchers.Main) { nav.popBackStack(); nav.go("out/$key") }
                        }
                    }) { Text("ফেরত সেভ করুন") }
                }
            }
        }
    }
}

@Composable
fun ReturnsScreen(repo: Repo, nav: NavHostController) {
    var range by remember { mutableStateOf(rangeFor("month")) }
    val l = loadOp(range) { repo.op("returns", rangeBody(range), ListSerializer(ReturnRow.serializer())) }
    Column(Modifier.fillMaxSize()) {
        Top("বিক্রি ফেরতের তালিকা", nav)
        RangeBar(range) { range = it }
        LoadBox(l) { rows ->
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp)) {
                if (rows.isEmpty()) item { Empty("এই সময়ে কোনো ফেরত নেই") }
                item { if (rows.isNotEmpty()) Text("মোট ${bn(rows.size)}টা · ${tk(rows.sumOf { it.total })}", modifier = Modifier.padding(vertical = 6.dp)) }
                items(rows, key = { it.id }) { r ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 10.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text("ফেরত #${bn(r.no)}" + (r.invoiceNo?.let { " · বিক্রি #${bn(it)}" } ?: ""), fontWeight = FontWeight.Medium)
                            Text(Fmt.date(r.date) + " · " + (r.party ?: "নগদ"), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Column(horizontalAlignment = Alignment.End) { Text(tk(r.total), fontWeight = FontWeight.SemiBold); Text("নগদে ${tk(r.refund)}", style = MaterialTheme.typography.bodySmall) }
                    }
                    HorizontalDivider()
                }
            }
        }
    }
}

// ---------------- কেনা ----------------
@Composable
fun PurchasesScreen(repo: Repo, nav: NavHostController) {
    val out by repo.outbox.collectAsState(initial = emptyList())
    var range by remember { mutableStateOf(rangeFor("month")) }
    var q by remember { mutableStateOf("") }
    val sync by repo.sync.collectAsState()
    val l = loadOp(range, q, sync.lastOk) { repo.op("purchases", rangeBody(range) { put("q", q) }, PurchaseList.serializer()) }
    val pending = out.filter { it.kind in setOf("purchase", "preturn") && it.state != "done" }
    Column(Modifier.fillMaxSize()) {
        Top("কেনার তালিকা", nav) { androidx.compose.material3.TextButton(onClick = { nav.go("purchase/new") }) { Text("+ নতুন কেনা") } }
        RangeBar(range) { range = it }
        OutlinedTextField(q, { q = it }, singleLine = true, placeholder = { Text("সাপ্লায়ার বা বিল নং") }, modifier = Modifier.fillMaxWidth().padding(12.dp, 4.dp))
        LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp)) {
            if (pending.isNotEmpty()) {
                item { Text("ফোনে জমা, এখনো সার্ভারে যায়নি", style = MaterialTheme.typography.titleSmall) }
                items(pending, key = { it.clientKey }) { o -> OutRow(o) { nav.go("out/${o.clientKey}") } }
            }
            item {
                LoadBox(l) { d ->
                    Column {
                        Row(Modifier.padding(vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Stat("মোট কেনা (${bn(d.count)}টা)", tk(d.total), Modifier.weight(1f))
                            Stat("বাকি", tk(d.due), Modifier.weight(1f), color = Warn)
                        }
                        if (d.items.isEmpty()) Empty("এই সময়ে কোনো কেনা নেই")
                        d.items.forEach { r ->
                            Row(Modifier.fillMaxWidth().clickable { nav.go("purchase/${r.id}") }.padding(vertical = 10.dp)) {
                                Column(Modifier.weight(1f)) {
                                    Text(r.party, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text("#${bn(r.no)} · ${Fmt.date(r.date)}" + if (r.voided) " · বাতিল" else "", style = MaterialTheme.typography.bodySmall, color = if (r.voided) Danger else MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Column(horizontalAlignment = Alignment.End) {
                                    Text(tk(r.total), fontWeight = FontWeight.SemiBold)
                                    if (r.due > 0) Text("বাকি ${tk(r.due)}", style = MaterialTheme.typography.bodySmall, color = Warn)
                                }
                            }
                            HorizontalDivider()
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun PurchaseDetailScreen(repo: Repo, nav: NavHostController, id: String, saved: Boolean = false) {
    val me by repo.me.collectAsState()
    val scope = rememberCoroutineScope()
    val l = loadOp(id) { repo.op("purchaseGet", buildJsonObject { put("id", id) }, PurchaseDetail.serializer()) }
    var ask by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf<String?>(null) }
    val brand = MaterialTheme.colorScheme.primary
    Column(Modifier.fillMaxSize()) {
        Top(l.data?.let { "কেনা #${bn(it.no)}" } ?: "কেনা", nav) {
            l.data?.let { p -> if (!p.voided) IconButton(onClick = { nav.go("print/purchases/${p.id}") }) { Icon(Icons.Filled.Print, "প্রিন্ট") } }
        }
        LoadBox(l) { p ->
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (saved && !p.voided) item {
                    Surface(color = brand.copy(alpha = 0.14f), shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth()) {
                        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text("কেনা #${bn(p.no)} সেভ হয়েছে", color = brand, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                            Button(onClick = { nav.navigate("purchase/new") { popUpTo("purchase-saved/{id}") { inclusive = true }; launchSingleTop = true } }) { Text("+ নতুন কেনা") }
                        }
                    }
                }
                item {
                    Section {
                        Text(p.party.name, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        val sub = listOfNotNull(Fmt.date(p.date), p.createdAt?.let { isoTime(it).substringAfter(", ") }, p.by, p.supplierBillNo?.takeIf { it.isNotBlank() }?.let { "মেমো $it" }).joinToString(" · ")
                        Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        p.party.balance?.let { b -> if (b != 0L) Text(if (b < 0) "সাপ্লায়ারের এখনকার দেনা ${tk(-b)}" else "সাপ্লায়ারের কাছে পাওনা ${tk(b)}", color = if (b < 0) Danger else brand, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 4.dp)) }
                        if (p.voided) Text("এই কেনা বাতিল করা হয়েছে", color = Danger, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 4.dp))
                    }
                }
                itemsIndexed(p.items) { i, it2 ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = Alignment.Top) {
                        Text("${bn(i + 1)}.", color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(end = 8.dp))
                        Column(Modifier.weight(1f)) {
                            Text(it2.name, fontWeight = FontWeight.Medium)
                            Text("${qty(it2.qty)} ${it2.unit ?: ""} × ${tk(it2.price)}".replace("  ", " ") + if (it2.salePrice > 0) " · বিক্রি দাম ${tk(it2.salePrice)}" else "", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Text(tk(it2.total), fontWeight = FontWeight.SemiBold)
                    }
                    HorizontalDivider()
                }
                item {
                    Section {
                        KV("মোট পরিমাণ", qty(p.items.sumOf { it.qty }))
                        KV("মোট", tk(p.subtotal))
                        if (p.discount > 0) KV("ছাড়", "-" + tk(p.discount))
                        KV("সর্বমোট", tk(p.total), strong = true)
                        p.payments.forEach { KV("দেওয়া (${me?.methodLabel(it.method) ?: it.method})", tk(it.amount)) }
                        if (p.payments.isEmpty()) KV("দেওয়া", tk(0))
                        if (p.due > 0) KV("দেনা থাকল", tk(p.due), color = Danger)
                        p.note?.takeIf { it.isNotBlank() }?.let { Text("নোট: $it", style = MaterialTheme.typography.bodySmall) }
                    }
                }
                if (!p.voided) item {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = { nav.go("print/purchases/${p.id}") }, modifier = Modifier.weight(1f)) { Icon(Icons.Filled.Print, null); Text(" প্রিন্ট") }
                            if (p.canEdit) OutlinedButton(onClick = { nav.go("purchase-edit/${p.id}") }, modifier = Modifier.weight(1f)) { Icon(Icons.Filled.Edit, null); Text(" এডিট") }
                        }
                        if (p.canVoid) OutlinedButton(onClick = { ask = true }, modifier = Modifier.fillMaxWidth()) { Text("কেনা বাতিল", color = Danger) }
                        if (!saved) TextButton(onClick = { nav.go("purchase/new") }, modifier = Modifier.fillMaxWidth()) { Text("+ নতুন কেনা") }
                    }
                }
                msg?.let { item { Text(it, color = MaterialTheme.colorScheme.error) } }
                item { Spacer(Modifier.height(16.dp)) }
            }
        }
    }
    if (ask) Confirm("কেনা বাতিল করবেন?", "স্টক, টাকা আর দেনা উল্টো এন্ট্রি দিয়ে আগের মতো হবে।", "বাতিল করুন", onDismiss = { ask = false }, onYes = {
        ask = false
        scope.launch {
            val r = repo.op("purchaseVoid", buildJsonObject { put("id", id) }, JsonElement.serializer())
            if (r is Out.Ok) { repo.syncNow(); l.reload() } else msg = errText(r)
        }
    })
}

// ---------------- পার্টি যোগ / বদল ----------------
@Composable
fun PartyFormScreen(repo: Repo, nav: NavHostController, type0: String, id: String?) {
    val scope = rememberCoroutineScope()
    val ex = if (id != null) loadOp(id) { repo.op("partyGet", buildJsonObject { put("id", id) }, PartyFull.serializer()) } else null
    var type by remember { mutableStateOf(type0) }
    var name by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var address by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var cat by remember { mutableStateOf("") }
    var opening by remember { mutableStateOf("") }
    var filled by remember { mutableStateOf(id == null) }
    var err by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    ex?.data?.let { p -> if (!filled) { filled = true; type = p.type; name = p.name; phone = p.phone ?: ""; address = p.address ?: ""; email = p.email ?: ""; cat = p.category ?: "" } }
    Column(Modifier.fillMaxSize().imePadding()) {
        Top(if (id == null) (if (type == "supplier") "নতুন সাপ্লায়ার" else "নতুন কাস্টমার") else "তথ্য বদলান", nav)
        if (id != null && !filled) { LoadBox(ex!!) { }; return@Column }
        LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (id == null) item {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FilterChip(type == "customer", { type = "customer" }, { Text("কাস্টমার") })
                    FilterChip(type == "supplier", { type = "supplier" }, { Text("সাপ্লায়ার") })
                }
            }
            item { OutlinedTextField(name, { name = it.take(120) }, label = { Text("নাম *") }, singleLine = true, modifier = Modifier.fillMaxWidth()) }
            item { OutlinedTextField(phone, { phone = it.take(20) }, label = { Text("মোবাইল") }, singleLine = true, keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = androidx.compose.ui.text.input.KeyboardType.Phone), modifier = Modifier.fillMaxWidth()) }
            item { OutlinedTextField(address, { address = it.take(250) }, label = { Text("ঠিকানা") }, modifier = Modifier.fillMaxWidth()) }
            item { OutlinedTextField(email, { email = it.take(120) }, label = { Text("ইমেইল") }, singleLine = true, modifier = Modifier.fillMaxWidth()) }
            item { OutlinedTextField(cat, { cat = it.take(40) }, label = { Text("ধরন (যেমন: মেকানিক, পাইকার)") }, singleLine = true, modifier = Modifier.fillMaxWidth()) }
            if (id == null) item {
                Section {
                    Text("আগের বাকি (ইচ্ছা হলে)", style = MaterialTheme.typography.labelLarge)
                    Text(if (type == "supplier") "সাপ্লায়ার আগে থেকে যত টাকা পায় (আমাদের দেনা)" else "কাস্টমারের কাছে আগে থেকে যত টাকা পাওনা", style = MaterialTheme.typography.bodySmall)
                    MoneyField("টাকা ৳", opening, { opening = it }, Modifier.fillMaxWidth())
                }
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
        Surface(tonalElevation = 3.dp) {
            Column(Modifier.fillMaxWidth().padding(12.dp)) {
                err?.let { Text(it, color = MaterialTheme.colorScheme.error) }
                Button(enabled = !busy, modifier = Modifier.fillMaxWidth().height(52.dp), onClick = {
                    if (name.isBlank()) { err = "নাম লিখুন"; return@Button }
                    val op = Fmt.parseMoney(opening).takeIf { it > 0 }
                    val input = PartyInput(type, name.trim(), phone.trim().ifEmpty { null }, address.trim().ifEmpty { null }, email.trim().ifEmpty { null }, cat.trim().ifEmpty { null }, if (id == null) op else null)
                    busy = true
                    scope.launch {
                        val r = repo.op("partySave", buildJsonObject { if (id != null) put("id", id); put("input", json.encodeToJsonElement(PartyInput.serializer(), input)) }, com.nexastock.app.data.IdOnly.serializer())
                        busy = false
                        if (r is Out.Ok) { repo.syncNow(); withContext(Dispatchers.Main) { nav.popBackStack() } } else err = errText(r)
                    }
                }) { Text(if (busy) "সেভ হচ্ছে..." else "সেভ করুন") }
            }
        }
    }
}
