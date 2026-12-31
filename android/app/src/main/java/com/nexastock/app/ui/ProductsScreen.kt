@file:OptIn(ExperimentalMaterial3Api::class)

package com.nexastock.app.ui

import androidx.compose.runtime.LaunchedEffect

import androidx.compose.foundation.lazy.rememberLazyListState

import androidx.compose.foundation.layout.size

import androidx.compose.ui.platform.testTag

import androidx.compose.material.icons.filled.SwapVert

import androidx.compose.material.icons.filled.ArrowDownward

import androidx.compose.material.icons.filled.ArrowUpward

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nexastock.app.data.Product
import com.nexastock.app.data.Repo
import com.nexastock.app.ui.theme.Danger
import com.nexastock.core.Search
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.UploadFile
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.runtime.rememberCoroutineScope
import androidx.navigation.NavHostController
import com.nexastock.app.data.IdOnly
import com.nexastock.app.data.Out
import com.nexastock.app.data.ProductDetail
import com.nexastock.app.data.ProductInput
import com.nexastock.app.data.ProductSetup
import com.nexastock.app.data.json
import com.nexastock.app.ui.theme.Warn
import com.nexastock.core.Fmt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

@Composable
fun ProductsScreen(repo: Repo, nav: NavHostController) {
    val me by repo.me.collectAsState()
    val all by repo.products.collectAsState(initial = emptyList())
    var q by rememberSaveable { mutableStateOf("") }
    var filter by rememberSaveable { mutableStateOf("all") }
    val hideMoney = remember { repo.loadText("hideMoney") == "1" }
    val base = remember(all, filter) { when (filter) { "low" -> all.filter { it.isLow && it.e.active }; "off" -> all.filter { !it.e.active }; else -> all.filter { it.e.active } } }
    // লিখতে লিখতেই ফল: পুরো তালিকা ফোনে আছে, নেট লাগে না
    // স্টকের তীর: "" নাম অনুযায়ী, "asc" কম স্টক আগে, "desc" বেশি স্টক আগে; সার্ভিস সবসময় শেষে (সাইটের মতো)
    var sort by rememberSaveable { mutableStateOf("") }
    val shown = remember(q, base, sort) {
        val m = if (q.isBlank()) base else Search.search(base, q, if (sort.isEmpty()) 300 else Int.MAX_VALUE)
        val s = when (sort) {
            "asc" -> m.sortedWith(compareBy<Product> { it.e.isService }.thenBy { it.stock })
            "desc" -> m.sortedWith(compareBy<Product> { it.e.isService }.thenByDescending { it.stock })
            else -> m
        }
        s.take(300)
    }
    val openDrawer = LocalOpenDrawer.current
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("প্রোডাক্ট (${bn(base.size)})") },
                navigationIcon = { IconButton(onClick = openDrawer) { Icon(Icons.Filled.Menu, "মেনু") } },
                actions = { if (me?.can("editProducts") == true) IconButton(onClick = { nav.go("import/products") }) { Icon(Icons.Filled.UploadFile, "Excel থেকে আনা") } },
            )
        },
        floatingActionButton = { if (me?.can("editProducts") == true) ExtendedFloatingActionButton(onClick = { nav.go("product-form/new") }, icon = { Icon(Icons.Filled.Add, null) }, text = { Text("নতুন প্রোডাক্ট") }) },
    ) { pad ->
        Column(Modifier.fillMaxSize().padding(pad)) {
            OutlinedTextField(
                value = q, onValueChange = { q = it }, singleLine = true,
                placeholder = { Text("নাম, কোড, মডেল লিখুন") },
                leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
                trailingIcon = { if (q.isNotEmpty()) IconButton(onClick = { q = "" }) { Icon(Icons.Filled.Clear, contentDescription = "মুছুন") } },
                modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp),
            )
            Row(Modifier.padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("all" to "সব চালু", "low" to "কম স্টক", "off" to "বন্ধ").forEach { (k, l) -> FilterChip(filter == k, { filter = k }, { Text(l) }) }
            }
            Row(Modifier.padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                FilterChip(sort.isNotEmpty(), { sort = when (sort) { "" -> "asc"; "asc" -> "desc"; else -> "" } },
                    { Text(when (sort) { "asc" -> "কম স্টক আগে"; "desc" -> "বেশি স্টক আগে"; else -> "স্টক অনুযায়ী সাজান" }) },
                    leadingIcon = { Icon(when (sort) { "asc" -> Icons.Filled.ArrowUpward; "desc" -> Icons.Filled.ArrowDownward; else -> Icons.Filled.SwapVert }, contentDescription = null, modifier = Modifier.size(18.dp)) },
                    modifier = Modifier.testTag("stockSort"))
            }
            if (all.isEmpty()) Empty("প্রোডাক্টের তালিকা এখনো আসেনি। নেট চালু করে সিঙ্ক করুন।")
            else if (shown.isEmpty()) Empty("কিছু পাওয়া যায়নি")
            // সাজানো, সার্চ বা ফিল্টার বদলালে তালিকা মাথা থেকে দেখায় (না হলে আগের প্রথম মালের জায়গায় থেকে যায়)
            val listState = rememberLazyListState()
            LaunchedEffect(sort, q, filter) { listState.scrollToItem(0) }
            LazyColumn(Modifier.fillMaxSize(), state = listState) {
                items(shown, key = { it.e.id }) { p ->
                    ProductRow(p, showCost = me?.seeCost == true && !hideMoney) { nav.go("product/${p.e.id}") }
                    HorizontalDivider()
                }
                item { Spacer(Modifier.height(80.dp)) }
            }
        }
    }
}

@Composable
fun ProductDetailScreen(repo: Repo, nav: NavHostController, id: String) {
    val me by repo.me.collectAsState()
    val all by repo.products.collectAsState(initial = emptyList())
    val local = all.firstOrNull { it.e.id == id }
    val scope = rememberCoroutineScope()
    val l = loadOp(id) { repo.op("productGet", buildJsonObject { put("id", id) }, ProductDetail.serializer()) }
    var adjust by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf<String?>(null) }
    val canEdit = me?.can("editProducts") == true
    Column(Modifier.fillMaxSize()) {
        Top(local?.name ?: l.data?.name ?: "প্রোডাক্ট", nav) { if (canEdit) IconButton(onClick = { nav.go("product-form/$id") }) { Icon(Icons.Filled.Edit, "বদলান") } }
        LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            msg?.let { item { Text(it, color = MaterialTheme.colorScheme.primary) } }
            if (local != null) item {
                Section {
                    Text(local.name, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    local.e.code?.let { Text("কোড: $it", color = MaterialTheme.colorScheme.onSurfaceVariant) }
                    if (local.e.info.isNotBlank()) Text(local.e.info, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Stat("বিক্রি দাম", tk(local.e.salePrice), Modifier.weight(1f))
                        if (!local.e.isService) Stat("স্টক", "${qty(local.stock)} ${local.e.unit}", Modifier.weight(1f), color = if (local.isLow) Danger else androidx.compose.ui.graphics.Color.Unspecified)
                    }
                    Spacer(Modifier.height(6.dp))
                    local.e.wholesalePrice?.let { KV("পাইকারি দাম", tk(it)) }
                    local.e.mrp?.let { KV("MRP", tk(it)) }
                    if (me?.seeCost == true) local.e.purchasePrice?.let { KV("গড় কেনা দাম", tk(it)) }
                    local.e.lowStock?.let { KV("কম স্টকের সীমা", qty(it)) }
                    if (!local.e.active) Text("এই প্রোডাক্ট বন্ধ আছে", color = Warn)
                    if (local.stock != local.e.stock) Text("সিঙ্ক না হওয়া কাজ ধরে স্টক দেখানো", style = MaterialTheme.typography.bodySmall)
                }
            }
            if (canEdit && local != null) item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (!local.e.isService) OutlinedButton(onClick = { adjust = true }, modifier = Modifier.weight(1f)) { Text("স্টক ঠিক করুন") }
                    OutlinedButton(onClick = {
                        scope.launch {
                            val r = repo.op("productActive", buildJsonObject { put("id", id); put("active", !local.e.active) }, kotlinx.serialization.json.JsonElement.serializer())
                            msg = if (r is Out.Ok) { repo.syncNow(); if (local.e.active) "বন্ধ করা হয়েছে" else "চালু করা হয়েছে" } else errText(r)
                        }
                    }, modifier = Modifier.weight(1f)) { Text(if (local.e.active) "বন্ধ করুন" else "চালু করুন") }
                }
            }
            item { Text("স্টকের ইতিহাস", style = MaterialTheme.typography.titleMedium) }
            item {
                LoadBox(l) { d ->
                    Section {
                        if (d.moves.isEmpty()) Text("কোনো বদল নেই")
                        d.moves.forEach { m ->
                            Row(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                                Column(Modifier.weight(1f)) {
                                    Text(moveLabel(m.kind), fontWeight = FontWeight.Medium)
                                    Text(listOfNotNull(isoTime(m.createdAt).ifEmpty { null }, m.note).joinToString(" · "), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Text((if (m.qty > 0) "+" else "") + qty(m.qty), color = if (m.qty < 0) Danger else MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold)
                            }
                            HorizontalDivider()
                        }
                    }
                }
            }
            item { Spacer(Modifier.height(24.dp)) }
        }
    }
    if (adjust && local != null) {
        var v by remember { mutableStateOf(Fmt.qty(local.e.stock, false)) }
        var note by remember { mutableStateOf("") }
        var busy by remember { mutableStateOf(false) }
        var err by remember { mutableStateOf<String?>(null) }
        AlertDialog(
            onDismissRequest = { adjust = false },
            title = { Text("স্টক ঠিক করুন") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("গুনে যা পেয়েছেন সেটা লিখুন। পার্থক্যটা স্টক সমন্বয় হিসেবে লেখা হবে, গড় কেনা দাম বদলাবে না।", style = MaterialTheme.typography.bodySmall)
                    MoneyField("আসল স্টক", v, { v = it }, Modifier.fillMaxWidth())
                    OutlinedTextField(note, { note = it.take(200) }, label = { Text("কারণ (ইচ্ছা হলে)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    err?.let { Text(it, color = MaterialTheme.colorScheme.error) }
                }
            },
            confirmButton = {
                TextButton(enabled = !busy, onClick = {
                    busy = true
                    scope.launch {
                        val r = repo.op("productAdjust", buildJsonObject { put("id", id); put("stock", Fmt.parseQty(v)); put("note", note) }, kotlinx.serialization.json.JsonElement.serializer())
                        busy = false
                        if (r is Out.Ok) { adjust = false; msg = "স্টক ঠিক করা হয়েছে"; repo.syncNow(); l.reload() } else err = errText(r)
                    }
                }) { Text("সেভ করুন") }
            },
            dismissButton = { TextButton(onClick = { adjust = false }) { Text("বাতিল") } },
        )
    }
}

fun moveLabel(k: String) = when (k) {
    "sale" -> "বিক্রি"; "sale_void" -> "বিক্রি বাতিল"; "sale_edit" -> "বিক্রি এডিট"; "purchase" -> "কেনা"; "purchase_void" -> "কেনা বাতিল"
    "return" -> "বিক্রি ফেরত"; "purchase_return" -> "সাপ্লায়ারকে ফেরত"; "adjust" -> "স্টক সমন্বয়"; "opening" -> "শুরুর স্টক"; "import" -> "ইমপোর্ট"; else -> k
}

fun errText(r: Out<*>): String = when (r) {
    is Out.Fail -> r.message
    is Out.Offline -> "নেট নেই। এই কাজে নেট লাগে।"
    Out.NeedLogin -> "আবার লগইন করুন"
    is Out.Ok -> ""
}

@Composable
fun ProductFormScreen(repo: Repo, nav: NavHostController, id: String?) {
    val me by repo.me.collectAsState()
    val scope = rememberCoroutineScope()
    val setup = loadOp("setup") { repo.op("productSetup", buildJsonObject { }, ProductSetup.serializer()) }
    val existing = if (id != null) loadOp(id) { repo.op("productGet", buildJsonObject { put("id", id) }, ProductDetail.serializer()) } else null
    var name by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var cat by remember { mutableStateOf<String?>(null) }
    var unit by remember { mutableStateOf("পিস") }
    var sale by remember { mutableStateOf("") }
    var cost by remember { mutableStateOf("") }
    var whole by remember { mutableStateOf("") }
    var mrp by remember { mutableStateOf("") }
    var disc by remember { mutableStateOf("") }
    var discPct by remember { mutableStateOf(false) }
    var low by remember { mutableStateOf("") }
    var opening by remember { mutableStateOf("") }
    var service by remember { mutableStateOf(false) }
    var attrs by remember { mutableStateOf(mapOf<String, String>()) }
    var filled by remember { mutableStateOf(id == null) }
    var err by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var catOpen by remember { mutableStateOf(false) }
    existing?.data?.let { p ->
        if (!filled) {
            filled = true
            name = p.name; code = p.code ?: ""; cat = p.categoryId; unit = p.unit; sale = Fmt.moneyInput(p.salePrice)
            cost = p.purchasePrice?.let { Fmt.moneyInput(it) } ?: ""; whole = p.wholesalePrice?.let { Fmt.moneyInput(it) } ?: ""
            mrp = p.mrp?.let { Fmt.moneyInput(it) } ?: ""; discPct = p.discountPct
            disc = p.discount?.let { if (p.discountPct) Fmt.qty(it / 100.0, false) else Fmt.moneyInput(it) } ?: ""
            low = p.lowStock?.let { Fmt.qty(it, false) } ?: ""; service = p.isService; attrs = p.attributes
        }
    }
    fun opt(s: String) = s.trim().takeIf { it.isNotEmpty() }?.let { Fmt.parseMoney(it) }
    Column(Modifier.fillMaxSize().imePadding()) {
        Top(if (id == null) "নতুন প্রোডাক্ট" else "প্রোডাক্ট বদলান", nav)
        LoadBox(setup) { st ->
            if (id != null && !filled) { LoadBox(existing!!) { } ; return@LoadBox }
            LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        FilterChip(!service, { service = false }, { Text("প্রোডাক্ট") })
                        FilterChip(service, { service = true }, { Text("সার্ভিস") })
                    }
                }
                item { OutlinedTextField(name, { name = it.take(200) }, label = { Text("নাম *") }, singleLine = true, modifier = Modifier.fillMaxWidth()) }
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        OutlinedTextField(code, { code = it.take(60) }, label = { Text("কোড") }, singleLine = true, modifier = Modifier.weight(1f))
                        OutlinedTextField(unit, { unit = it.take(20) }, label = { Text("একক") }, singleLine = true, modifier = Modifier.weight(0.7f))
                    }
                }
                item {
                    Box {
                        OutlinedButton(onClick = { catOpen = true }, modifier = Modifier.fillMaxWidth()) { Text("ক্যাটাগরি: " + (st.categories.firstOrNull { it.id == cat }?.name ?: "নেই")) }
                        DropdownMenu(catOpen, { catOpen = false }) {
                            DropdownMenuItem(text = { Text("নেই") }, onClick = { cat = null; catOpen = false })
                            st.categories.forEach { c -> DropdownMenuItem(text = { Text(c.name) }, onClick = { cat = c.id; catOpen = false }) }
                        }
                    }
                }
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        MoneyField("বিক্রি দাম ৳ *", sale, { sale = it }, Modifier.weight(1f))
                        if (me?.seeCost == true) MoneyField(if (id == null) "কেনা দাম ৳" else "গড় কেনা দাম ৳", cost, { cost = it }, Modifier.weight(1f))
                    }
                }
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        MoneyField("পাইকারি দাম ৳", whole, { whole = it }, Modifier.weight(1f))
                        MoneyField("MRP ৳", mrp, { mrp = it }, Modifier.weight(1f))
                    }
                }
                item {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        MoneyField(if (discPct) "প্রতি পিসে ছাড় %" else "প্রতি পিসে ছাড় ৳", disc, { disc = it }, Modifier.weight(1f))
                        FilterChip(!discPct, { discPct = false }, { Text("৳") })
                        FilterChip(discPct, { discPct = true }, { Text("%") })
                    }
                }
                if (!service) item {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (id == null) MoneyField("শুরুর স্টক", opening, { opening = it }, Modifier.weight(1f))
                        MoneyField("কম স্টকের সীমা", low, { low = it }, Modifier.weight(1f))
                    }
                }
                if (st.fields.isNotEmpty()) item { Text("বাড়তি ঘর", style = MaterialTheme.typography.titleSmall) }
                items(st.fields, key = { it.key }) { f ->
                    OutlinedTextField(attrs[f.key] ?: "", { v -> attrs = attrs + (f.key to v.take(200)) }, label = { Text(f.label) }, singleLine = true, modifier = Modifier.fillMaxWidth())
                }
                if (id != null) item { Text("স্টক বদলাতে প্রোডাক্টের পাতায় \"স্টক ঠিক করুন\" চাপুন।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                item { Spacer(Modifier.height(16.dp)) }
            }
            Surface(tonalElevation = 3.dp) {
                Column(Modifier.fillMaxWidth().padding(12.dp)) {
                    err?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(bottom = 6.dp)) }
                    Button(enabled = !busy, modifier = Modifier.fillMaxWidth().height(52.dp), onClick = {
                        err = null
                        if (name.isBlank()) { err = "নাম লিখুন"; return@Button }
                        val dv = disc.trim().takeIf { it.isNotEmpty() }?.let { if (discPct) Math.round(Fmt.parseQty(it) * 100) else Fmt.parseMoney(it) }
                        val input = ProductInput(
                            name = name.trim(), code = code.trim().ifEmpty { null }, categoryId = cat, unit = unit.trim().ifEmpty { "পিস" },
                            purchasePrice = if (me?.seeCost == true) opt(cost) else existing?.data?.purchasePrice, salePrice = Fmt.parseMoney(sale),
                            lowStock = low.trim().takeIf { it.isNotEmpty() }?.let { Fmt.parseQty(it) }, attributes = attrs.filterValues { it.isNotBlank() },
                            isService = service, openingStock = if (id == null) opening.trim().takeIf { it.isNotEmpty() }?.let { Fmt.parseQty(it) } else null,
                            wholesalePrice = opt(whole), mrp = opt(mrp), discount = dv, discountPct = discPct,
                        )
                        busy = true
                        scope.launch {
                            val body = buildJsonObject { if (id != null) put("id", id); put("input", json.encodeToJsonElement(ProductInput.serializer(), input)) }
                            val r = repo.op("productSave", body, IdOnly.serializer())
                            busy = false
                            if (r is Out.Ok) { repo.syncNow(); withContext(Dispatchers.Main) { nav.popBackStack(); if (id == null) nav.go("product/${r.data.id}") } } else err = errText(r)
                        }
                    }) { Text(if (busy) "সেভ হচ্ছে..." else "সেভ করুন") }
                }
            }
        }
    }
}
@Composable
fun ProductRow(p: Product, showCost: Boolean, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(p.name, fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis)
            val sub = listOfNotNull(p.e.code, p.e.info.takeIf { it.isNotBlank() }).joinToString(" · ")
            if (sub.isNotEmpty()) Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Column(horizontalAlignment = Alignment.End) {
            Text(tk(p.e.salePrice), fontWeight = FontWeight.SemiBold)
            // গড় কেনা দাম: যে কেনা দাম দেখতে পারে (মালিক/ম্যানেজার, বা মালিক চালু রাখলে কর্মচারী), টাকা লুকানো না থাকলে
            if (showCost && !p.e.isService) p.e.purchasePrice?.let { Text("কেনা দাম ${tk(it)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            if (!p.e.isService) Text("স্টক ${qty(p.stock)}", style = MaterialTheme.typography.bodySmall, color = if (p.isLow) Danger else MaterialTheme.colorScheme.onSurfaceVariant)
            else Text("সার্ভিস", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}
