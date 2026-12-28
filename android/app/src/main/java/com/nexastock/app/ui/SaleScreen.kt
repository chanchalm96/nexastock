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

@Composable
fun SaleScreen(repo: Repo, nav: NavHostController, editKey: String?) {
    val me by repo.me.collectAsState()
    val products by repo.products.collectAsState(initial = emptyList())
    val parties by repo.parties.collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()

    var d by remember { mutableStateOf(DraftStore.load(repo, editKey) ?: Draft()) }
    var loaded by remember { mutableStateOf(editKey == null || DraftStore.load(repo, editKey) != null) }
    // ব্যর্থ বিক্রি ঠিক করতে: outbox থেকে আগের লেখা আনা (একই client_key, তাই দুইবার সেভ হবে না)
    LaunchedEffect(editKey, products.isNotEmpty()) {
        if (!loaded && editKey != null && products.isNotEmpty()) {
            val o = repo.outItem(editKey)
            if (o != null) {
                val r = json.decodeFromString(SaleReq.serializer(), o.payload)
                val names = products.associate { it.e.id to (it.e.name to it.e.unit) }
                d = Draft.fromReq(r, parties.firstOrNull { it.e.id == r.partyId }?.name, names)
            }
            loaded = true
        }
    }
    fun set(nd: Draft) {
        d = nd
        DraftStore.save(repo, editKey, nd)
    }

    var q by remember { mutableStateOf("") }
    var pickParty by remember { mutableStateOf(false) }
    var pickDate by remember { mutableStateOf(false) }
    var confirmClear by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }
    var lastKey by rememberSaveable { mutableStateOf<String?>(null) }
    val outbox by repo.outbox.collectAsState(initial = emptyList())

    val byId = remember(products) { products.associateBy { it.e.id } }
    val results = remember(q, products) { if (q.isBlank()) emptyList() else Search.search(products, q, 25) }
    val t = d.totals()
    val seeCost = me?.seeCost == true
    val ruleLines = d.lines.map { l ->
        val p = byId[l.productId]
        RuleLine(l.productId, l.name, l.q, l.p, if (seeCost) p?.e?.purchasePrice else null, p?.stock ?: 0.0, p?.e?.isService ?: false)
    }
    val over = SaleRules.overStock(ruleLines).toSet()
    val below = SaleRules.belowCost(ruleLines, me?.rules?.allowBelowCost == true).toSet()
    val profit = if (seeCost && d.lines.isNotEmpty()) SaleMath.profit(t.total, Fmt.parseMoney(d.delivery), d.lines.map { it.q to (byId[it.productId]?.e?.purchasePrice ?: 0L) }) else null
    val canBackdate = me?.can("viewCost") == true

    fun save() {
        error = null
        val m = me ?: return
        if (m.subscription.status == "expired") { error = "সাবস্ক্রিপশনের মেয়াদ শেষ। নতুন এন্ট্রি দিতে পেমেন্ট করুন।"; return }
        if (d.lines.isEmpty()) { error = "অন্তত একটা প্রোডাক্ট যোগ করুন"; return }
        if (d.lines.any { it.q <= 0 }) { error = "পরিমাণ শূন্যের বেশি হতে হবে"; return }
        if (d.lines.any { byId[it.productId] == null }) { error = "কিছু প্রোডাক্ট এখন তালিকায় নেই, সেই লাইন মুছে দিন"; return }
        if (Fmt.parseMoney(d.billDisc) > t.subtotal + Fmt.parseMoney(d.delivery)) { error = "ছাড় বিলের চেয়ে বেশি হতে পারে না"; return }
        if (below.isNotEmpty()) { error = "কেনা দামের চেয়ে কমে বিক্রি করা যাবে না: ${below.take(5).joinToString(", ")}। কম দিতে হলে ছাড় হিসেবে দিন।"; return }
        if (m.rules.blockNoStock && over.isNotEmpty()) { error = "স্টকে নেই বা কম আছে: ${over.take(5).joinToString(", ")}"; return }
        if (t.due > 0 && d.partyId == null) { error = "বাকিতে বিক্রি করতে কাস্টমার বেছে নিন"; return }
        val amounts = d.payAmounts()
        val req = SaleReq(
            clientKey = d.clientKey,
            date = if (canBackdate && d.date != null) d.date else todayDhaka(),
            partyId = d.partyId,
            customerName = d.customerName.trim().ifEmpty { null },
            items = d.lines.map { SaleItemReq(it.productId, it.q, it.p, it.d) },
            discount = Fmt.parseMoney(d.billDisc),
            deliveryFee = Fmt.parseMoney(d.delivery),
            payments = d.pays.mapIndexed { i, p -> PaymentReq(p.method, amounts.getOrElse(i) { 0 }) }.filter { it.amount > 0 },
            note = d.note.trim().ifEmpty { null },
        )
        saving = true
        scope.launch {
            repo.queueSale(req, d.partyName ?: d.customerName.trim().ifEmpty { "নগদ বিক্রি" }, t.total, t.due)
            DraftStore.save(repo, editKey, null)
            if (editKey == null) d = Draft()
            withContext(Dispatchers.Main) {
                saving = false
                q = ""
                // নতুন বিক্রি: এই পাতাতেই উপরে সেভের খবর, সাথে সাথে পরের বিক্রি করা যায়
                if (editKey == null) lastKey = req.clientKey else nav.popBackStack()
            }
        }
    }

    Column(Modifier.fillMaxSize().imePadding()) {
        TopAppBar(
            title = { Text(if (editKey == null) "নতুন বিক্রি" else "বিক্রি ঠিক করুন") },
            actions = { if (d.lines.isNotEmpty()) TextButton(onClick = { confirmClear = true }) { Text("সব মুছুন") } },
        )
        lastKey?.let { k -> outbox.firstOrNull { it.clientKey == k } }?.let { o ->
            Surface(color = if (o.state == "failed") MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.primaryContainer, modifier = Modifier.fillMaxWidth()) {
                Row(Modifier.padding(horizontal = 12.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(
                            when (o.state) {
                                "done" -> "বিক্রি #${bn(o.number ?: 0)} সার্ভারে সেভ হয়েছে"
                                "failed" -> "আগের বিক্রি সার্ভার নেয়নি"
                                else -> "আগের বিক্রি ফোনে সেভ হয়েছে, নেট এলে যাবে"
                            },
                            fontWeight = FontWeight.SemiBold,
                        )
                        Text("${o.title} · ${tk(o.amount)}" + (if (o.state == "failed") " · ${o.error ?: ""}" else ""), style = MaterialTheme.typography.bodySmall, maxLines = 2)
                    }
                    TextButton(onClick = { nav.go("out/${o.clientKey}") }) { Text(if (o.state == "failed") "ঠিক করুন" else "দেখুন") }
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
                // কাস্টমার
                Row(
                    Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceVariant, MaterialTheme.shapes.medium).clickable { pickParty = true }.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text("কাস্টমার", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(d.partyName ?: "নগদ বিক্রি", fontWeight = FontWeight.SemiBold)
                        d.partyId?.let { id -> parties.firstOrNull { it.e.id == id }?.let { p -> if (p.balance != 0L) Text("আগের বাকি ${tk(p.balance)}", style = MaterialTheme.typography.bodySmall, color = Warn) } }
                    }
                    if (d.partyId != null) TextButton(onClick = { set(d.copy(partyId = null, partyName = null)) }) { Text("নগদ") } else Text("বদলান", color = MaterialTheme.colorScheme.primary)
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
            items(d.lines, key = { it.uid }) { l ->
                LineCard(
                    l = l,
                    stock = byId[l.productId]?.let { if (it.e.isService) null else it.stock },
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
                    Spacer(Modifier.height(8.dp))
                    Text("টাকা নেওয়া", style = MaterialTheme.typography.labelLarge)
                    d.pays.forEachIndexed { i, pay ->
                        PayRow(
                            methods = me?.paymentMethods ?: emptyList(),
                            pay = pay,
                            shown = if (i == 0 && !d.paidTouched) Fmt.moneyInput(t.total) else pay.amount,
                            onMethod = { m -> set(d.copy(pays = d.pays.mapIndexed { j, p -> if (j == i) p.copy(method = m) else p })) },
                            onAmount = { a ->
                                val base = if (!d.paidTouched) d.pays.mapIndexed { j, p -> if (j == 0) p.copy(amount = Fmt.moneyInput(t.total)) else p } else d.pays
                                set(d.copy(paidTouched = true, pays = base.mapIndexed { j, p -> if (j == i) p.copy(amount = a) else p }))
                            },
                            onRemove = if (i > 0) ({ set(d.copy(pays = d.pays.filterIndexed { j, _ -> j != i })) }) else null,
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if ((me?.paymentMethods?.size ?: 1) > 1) TextButton(onClick = {
                            val base = if (!d.paidTouched) d.pays.mapIndexed { j, p -> if (j == 0) p.copy(amount = Fmt.moneyInput(t.total)) else p } else d.pays
                            set(d.copy(paidTouched = true, pays = base + DPay(method = me?.paymentMethods?.firstOrNull { it.id != "cash" }?.id ?: "cash")))
                        }) { Text("+ আরেক মাধ্যম") }
                        Spacer(Modifier.weight(1f))
                        TextButton(onClick = { set(d.copy(paidTouched = false, pays = listOf(d.pays.first().copy(amount = "")))) }) { Text("পুরো টাকা") }
                        if (d.partyId != null) TextButton(onClick = { set(d.copy(paidTouched = true, pays = listOf(d.pays.first().copy(amount = "0")))) }) { Text("সব বাকি") }
                    }
                    HorizontalDivider(Modifier.padding(vertical = 6.dp))
                    KV("মোট দাম", tk(t.subtotal))
                    if (Fmt.parseMoney(d.billDisc) > 0) KV("বিলে ছাড়", "-" + tk(Fmt.parseMoney(d.billDisc)))
                    if (Fmt.parseMoney(d.delivery) > 0) KV("ডেলিভারি", "+" + tk(Fmt.parseMoney(d.delivery)))
                    KV("সর্বমোট", tk(t.total), strong = true)
                    KV("জমা", tk(t.paid))
                    if (t.due > 0) KV("বাকি", tk(t.due), color = Danger, strong = true)
                    if (t.change > 0) KV("ফেরত দিন", tk(t.change), color = Warn)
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
                    Button(onClick = { save() }, enabled = !saving && d.lines.isNotEmpty(), modifier = Modifier.height(52.dp).width(160.dp)) { Text("সেভ করুন") }
                }
            }
        }
    }

    if (pickParty) PartyPicker(repo, parties.filter { it.e.type == "customer" }, onDismiss = { pickParty = false }) { p ->
        set(d.copy(partyId = p.e.id, partyName = p.e.name))
        pickParty = false
    }
    if (confirmClear) Confirm("সব মুছবেন?", "এই বিক্রির সব লাইন মুছে যাবে।", "মুছুন", { set(Draft(clientKey = if (editKey != null) d.clientKey else Repo.newKey())) }) { confirmClear = false }
    if (pickDate) {
        val init = runCatching { LocalDate.parse(d.date ?: todayDhaka()).atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli() }.getOrNull()
        val st = rememberDatePickerState(initialSelectedDateMillis = init)
        DatePickerDialog(
            onDismissRequest = { pickDate = false },
            confirmButton = {
                TextButton(onClick = {
                    st.selectedDateMillis?.let { ms ->
                        val day = Instant.ofEpochMilli(ms).atZone(ZoneOffset.UTC).toLocalDate().toString()
                        if (day > todayDhaka()) error = "আগামী দিনের তারিখ দেওয়া যাবে না" else set(d.copy(date = day))
                    }
                    pickDate = false
                }) { Text("ঠিক আছে") }
            },
            dismissButton = { TextButton(onClick = { pickDate = false }) { Text("বাতিল") } },
        ) { DatePicker(state = st) }
    }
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
private fun PayRow(methods: List<com.nexastock.app.data.MethodJ>, pay: DPay, shown: String, onMethod: (String) -> Unit, onAmount: (String) -> Unit, onRemove: (() -> Unit)?) {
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
fun PartyPicker(repo: Repo, list: List<Party>, onDismiss: () -> Unit, onPick: (Party) -> Unit) {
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
        title = { Text(if (adding) "নতুন কাস্টমার" else "কাস্টমার বাছুন") },
        text = {
            if (adding) Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("নাম") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = phone, onValueChange = { phone = it }, label = { Text("মোবাইল (ইচ্ছা হলে)") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), modifier = Modifier.fillMaxWidth())
                err?.let { Text(it, color = MaterialTheme.colorScheme.error) }
                Text("নতুন কাস্টমার যোগ করতে নেট লাগে।", style = MaterialTheme.typography.bodySmall)
            } else Column {
                OutlinedTextField(value = q, onValueChange = { q = it }, singleLine = true, placeholder = { Text("নাম বা ফোন") }, modifier = Modifier.fillMaxWidth())
                LazyColumn(Modifier.heightIn(max = 380.dp)) {
                    items(shown, key = { it.e.id }) { p ->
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
                    when (val r = repo.newCustomer(name.trim(), phone.trim().ifEmpty { null })) {
                        is Out.Ok -> onPick(Party(com.nexastock.app.data.db.PartyE(r.data.id, r.data.type, r.data.name, r.data.phone, r.data.address, r.data.category, r.data.balance, r.data.s), r.data.balance))
                        is Out.Fail -> err = r.message
                        is Out.Offline -> err = "নেট সংযোগ নেই। নেট এলে আবার চেষ্টা করুন।"
                        Out.NeedLogin -> err = "আবার লগইন করুন"
                    }
                    busy = false
                }
            }) { Text("যোগ করুন") }
            else TextButton(onClick = { adding = true }) { Text("+ নতুন কাস্টমার") }
        },
        dismissButton = { TextButton(onClick = { if (adding) adding = false else onDismiss() }) { Text(if (adding) "পেছনে" else "বন্ধ") } },
    )
}
