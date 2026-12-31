@file:OptIn(ExperimentalMaterial3Api::class)

package com.nexastock.app.ui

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
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material.icons.filled.Print
import kotlinx.coroutines.launch
import kotlinx.serialization.json.put
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.nexastock.app.data.Out
import com.nexastock.app.data.Repo
import com.nexastock.app.data.SaleDetail
import com.nexastock.app.data.SaleReq
import com.nexastock.app.data.SalesList
import com.nexastock.app.data.db.OutE
import com.nexastock.app.data.json
import com.nexastock.app.data.todayDhaka
import com.nexastock.app.ui.theme.Danger
import com.nexastock.app.ui.theme.Warn
import com.nexastock.core.Fmt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate

@Composable
fun SalesScreen(repo: Repo, nav: NavHostController) {
    val me by repo.me.collectAsState()
    val out by repo.outbox.collectAsState(initial = emptyList())
    val sync by repo.sync.collectAsState()
    var range by rememberSaveable { mutableStateOf("today") }
    var list by remember { mutableStateOf<SalesList?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var reload by remember { mutableStateOf(0) }
    val today = todayDhaka()
    val from = when (range) {
        "7" -> LocalDate.parse(today).minusDays(6).toString()
        "month" -> today.substring(0, 8) + "01"
        else -> today
    }
    LaunchedEffect(range, reload, sync.lastOk) {
        busy = true
        when (val r = repo.salesList(from, today)) {
            is Out.Ok -> { list = r.data; err = null }
            is Out.Offline -> err = "নেট নেই, সার্ভারের তালিকা দেখা যাচ্ছে না। ফোনে করা বিক্রি নিচে আছে।"
            is Out.Fail -> err = r.message
            Out.NeedLogin -> err = "আবার লগইন করুন"
        }
        busy = false
    }
    val local = out.filter { it.kind == "sale" && it.state != "done" }
    Column(Modifier.fillMaxSize()) {
        TopAppBar(
            title = { Text("বিক্রির তালিকা") },
            actions = { if (busy) CircularProgressIndicator(Modifier.padding(12.dp)) else IconButton(onClick = { repo.syncNow(); reload++ }) { Icon(Icons.Filled.Refresh, contentDescription = "আবার আনুন") } },
        )
        Row(Modifier.padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(range == "today", { range = "today" }, { Text("আজ") })
            FilterChip(range == "7", { range = "7" }, { Text("৭ দিন") })
            FilterChip(range == "month", { range = "month" }, { Text("এই মাস") })
        }
        LazyColumn(Modifier.fillMaxSize()) {
            if (local.isNotEmpty()) {
                item { Text("ফোনে জমা, এখনো সার্ভারে যায়নি", style = MaterialTheme.typography.titleSmall, modifier = Modifier.padding(16.dp, 12.dp, 16.dp, 4.dp)) }
                items(local, key = { it.clientKey }) { o ->
                    OutRow(o) { nav.go("out/${o.clientKey}") }
                    HorizontalDivider()
                }
            }
            list?.let { l ->
                item {
                    Row(Modifier.fillMaxWidth().padding(16.dp, 12.dp, 16.dp, 4.dp)) {
                        Text("${bn(l.count)}টা বিক্রি · ${tk(l.total)}", fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                        if (l.due > 0) Text("বাকি ${tk(l.due)}", color = Danger)
                    }
                }
                if (l.items.isEmpty()) item { Empty("এই সময়ে কোনো বিক্রি নেই") }
                items(l.items, key = { it.id }) { s ->
                    Row(Modifier.fillMaxWidth().clickable { nav.go("sale/${s.id}") }.padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text("#${bn(s.invoiceNo)} · ${s.party ?: s.customerName ?: "নগদ বিক্রি"}", fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("${Fmt.date(s.date)} · ${isoTime(s.createdAt).substringAfter(", ")} · ${bn(s.itemCount)}টা মাল" + (s.seller?.let { " · $it" } ?: ""), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text(tk(s.total - s.returnedTotal), fontWeight = FontWeight.SemiBold)
                            when {
                                s.voided -> Text("বাতিল", color = Danger, style = MaterialTheme.typography.bodySmall)
                                s.due > 0 -> Text("বাকি ${tk(s.due)}", color = Danger, style = MaterialTheme.typography.bodySmall)
                                else -> Text("পরিশোধ", color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                    HorizontalDivider()
                }
                if (l.items.size < l.count) item { Text("আরও পুরোনো বিক্রি nexastock.com-এ দেখুন", style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(16.dp)) }
            }
            err?.let { item { Text(it, color = Warn, modifier = Modifier.padding(16.dp)) } }
        }
    }
}

@Composable
fun OutRow(o: OutE, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(o.title, fontWeight = FontWeight.Medium, maxLines = 1)
            Text(timeText(o.createdAt), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            if (o.state == "failed") Text(o.error ?: "সার্ভার নেয়নি", color = Danger, style = MaterialTheme.typography.bodySmall)
        }
        Column(horizontalAlignment = Alignment.End) {
            Text(tk(o.amount), fontWeight = FontWeight.SemiBold)
            Text(
                when (o.state) { "failed" -> "ঠিক করতে হবে"; "done" -> "সার্ভারে গেছে"; else -> "নেট এলে যাবে" },
                style = MaterialTheme.typography.bodySmall,
                color = when (o.state) { "failed" -> Danger; "done" -> MaterialTheme.colorScheme.primary; else -> Warn },
            )
        }
    }
}

// ফোনে করা একটা কাজের অবস্থা: সার্ভারে গেলে নম্বর দেখায়; আটকে গেলে কারণ, ঠিক করা বা বাদ দেওয়া
@Composable
fun OutScreen(repo: Repo, nav: NavHostController, key: String) {
    val out by repo.outbox.collectAsState(initial = emptyList())
    val o = out.firstOrNull { it.clientKey == key }
    var confirm by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    Column(Modifier.fillMaxSize()) {
        TopAppBar(
            title = { Text(Repo.KIND_LABEL[o?.kind] ?: "বিক্রি") },
            navigationIcon = { IconButton(onClick = { nav.popBackStack() }) { Icon(Icons.Filled.ArrowBack, contentDescription = "পেছনে") } },
        )
        if (o == null) { Empty("পাওয়া যায়নি (সিঙ্ক হয়ে ৭ দিন পেরোলে এখান থেকে সরে যায়)"); return@Column }
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Section {
                when (o.state) {
                    "done" -> {
                        Text((Repo.KIND_LABEL[o.kind] ?: "") + (o.number?.let { " #${bn(it)}" } ?: "") + " সার্ভারে সেভ হয়েছে", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
                        val sid = o.serverId
                        val route = when (o.kind) { "sale" -> "sale/$sid"; "purchase" -> "purchase/$sid"; "quote" -> "doc/quote/$sid"; "order" -> "doc/${if (o.payload.contains("\"kind\":\"purchase\"")) "purchase" else "sale"}/$sid"; else -> null }
                        if (sid != null && route != null) TextButton(onClick = { nav.go(route) }) { Text("বিস্তারিত দেখুন") }
                    }
                    "failed" -> {
                        Text("সার্ভার নেয়নি", color = Danger, fontWeight = FontWeight.Bold)
                        Text(o.error ?: "")
                    }
                    else -> {
                        Text("ফোনে সেভ হয়েছে", color = Warn, fontWeight = FontWeight.Bold)
                        Text("নেট এলে নিজে থেকেই সার্ভারে যাবে, অ্যাপ বন্ধ থাকলেও।")
                    }
                }
                HorizontalDivider(Modifier.padding(vertical = 8.dp))
                KV(if (o.kind == "sale") "কাস্টমার" else "নাম", o.title)
                KV("তারিখ", Fmt.date(o.date))
                KV("টাকা", tk(o.amount), strong = true)
                if (o.kind == "sale" && o.due > 0) KV("বাকি", tk(o.due), color = Danger)
                if (o.kind == "sale") {
                    val r = runCatching { json.decodeFromString(SaleReq.serializer(), o.payload) }.getOrNull()
                    r?.let { Text("${bn(it.items.size)}টা লাইন", style = MaterialTheme.typography.bodySmall) }
                }
            }
            when (o.state) {
                "done" -> {
                    if (o.kind == "sale" && o.serverId != null) OutlinedButton(onClick = { nav.go("sale/${o.serverId}") }, modifier = Modifier.fillMaxWidth()) { Text("বিস্তারিত দেখুন") }
                    if (o.kind == "sale") Button(onClick = { if (!nav.popBackStack("sale", inclusive = false)) nav.tab("sale") }, modifier = Modifier.fillMaxWidth()) { Text("+ নতুন বিক্রি") }
                }
                "failed" -> {
                    if (o.kind == "sale") Button(onClick = { nav.go("sale-edit/${o.clientKey}") }, modifier = Modifier.fillMaxWidth()) { Text("ঠিক করে আবার পাঠান") }
                    OutlinedButton(onClick = { scope.launch { repo.retry(o.clientKey) } }, modifier = Modifier.fillMaxWidth()) { Text("যেমন আছে আবার পাঠান") }
                    TextButton(onClick = { confirm = true }, modifier = Modifier.fillMaxWidth()) { Text("বাদ দিন", color = Danger) }
                }
                else -> {
                    OutlinedButton(onClick = { repo.syncNow() }, modifier = Modifier.fillMaxWidth()) { Text("এখনই পাঠানোর চেষ্টা") }
                    if (o.kind == "sale") Button(onClick = { if (!nav.popBackStack("sale", inclusive = false)) nav.tab("sale") }, modifier = Modifier.fillMaxWidth()) { Text("+ নতুন বিক্রি") }
                }
            }
        }
    }
    if (confirm && o != null) Confirm("বাদ দেবেন?", "এটা সার্ভারে যায়নি। বাদ দিলে হিসাবে থাকবে না।", "বাদ দিন", { scope.launch { repo.discard(o.clientKey); withContext(Dispatchers.Main) { nav.popBackStack() } } }) { confirm = false }
}

@Composable
fun SaleDetailScreen(repo: Repo, nav: NavHostController, id: String) {
    var s by remember { mutableStateOf<SaleDetail?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    val me by repo.me.collectAsState()
    var reloadTick by remember { mutableStateOf(0) }
    LaunchedEffect(id, reloadTick) {
        when (val r = repo.saleDetail(id)) {
            is Out.Ok -> s = r.data
            is Out.Offline -> err = "নেট নেই। বিস্তারিত দেখতে নেট লাগে।"
            is Out.Fail -> err = r.message
            Out.NeedLogin -> err = "আবার লগইন করুন"
        }
    }
    Column(Modifier.fillMaxSize()) {
        TopAppBar(
            title = { Text(s?.let { "বিক্রি #${bn(it.invoiceNo)}" } ?: "বিক্রি") },
            navigationIcon = { IconButton(onClick = { nav.popBackStack() }) { Icon(Icons.Filled.ArrowBack, contentDescription = "পেছনে") } },
            actions = { if (s != null) IconButton(onClick = { nav.go("print/sales/$id") }) { Icon(Icons.Filled.Print, "প্রিন্ট") } },
        )
        err?.let { Empty(it) }
        val x = s ?: return@Column
        LazyColumn(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            item {
                Section {
                    KV("কাস্টমার", x.party?.name ?: x.customerName ?: "নগদ বিক্রি")
                    KV("তারিখ", Fmt.date(x.date) + (x.createdAt?.let { " · " + isoTime(it).substringAfter(", ") } ?: ""))
                    x.seller?.let { KV("বিক্রেতা", it) }
                    if (x.voided) Text("এই বিক্রি বাতিল করা হয়েছে", color = Danger, fontWeight = FontWeight.Bold)
                }
            }
            items(x.items) { i ->
                Row(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                    Column(Modifier.weight(1f)) {
                        Text(i.name, fontWeight = FontWeight.Medium)
                        Text("${qty(i.qty)} ${i.unit} × ${tk(i.price)}" + (if (i.discount > 0) " − ছাড় ${tk(i.discount)}" else ""), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text(tk(i.total), fontWeight = FontWeight.SemiBold)
                        i.profit?.let { Text("লাভ ${tk(it)}", style = MaterialTheme.typography.bodySmall, color = if (it < 0) Danger else MaterialTheme.colorScheme.primary) }
                    }
                }
                HorizontalDivider()
            }
            item {
                Section {
                    KV("মোট দাম", tk(x.subtotal))
                    if (x.discount > 0) KV("বিলে ছাড়", "-" + tk(x.discount))
                    if (x.deliveryFee > 0) KV("ডেলিভারি", "+" + tk(x.deliveryFee))
                    KV("সর্বমোট", tk(x.total), strong = true)
                    x.payments.forEach { KV("জমা (${me?.methodLabel(it.method) ?: it.method})", tk(it.amount)) }
                    if (x.due > 0) KV("বাকি", tk(x.due), color = Danger, strong = true)
                    if (x.returnedTotal > 0) KV("ফেরত", tk(x.returnedTotal), color = Warn)
                    x.profit?.let { KV("বিলের লাভ", tk(it), color = if (it < 0) Danger else MaterialTheme.colorScheme.primary) }
                    x.note?.let { Text("নোট: $it", style = MaterialTheme.typography.bodySmall) }
                }
            }
            if (!x.voided) item { SaleShareRow(repo, id) }
            if (!x.voided) item { BtPrintButton(repo, nav, x) }
            if (!x.voided) item { SaleActions(repo, nav, id) { s = null; reloadTick++ } }
            item { androidx.compose.foundation.layout.Spacer(Modifier.padding(16.dp)) }
        }
    }
}

// বিক্রির পাতার বোতাম: প্রিন্ট, মাল ফেরত, এডিট (মালিক), বাতিল (মালিক)
@Composable
fun SaleActions(repo: Repo, nav: NavHostController, id: String, onChanged: () -> Unit) {
    val me by repo.me.collectAsState()
    val scope = androidx.compose.runtime.rememberCoroutineScope()
    val ed = loadOp(id) { repo.op("saleEditable", kotlinx.serialization.json.buildJsonObject { put("id", id) }, com.nexastock.app.data.SaleEditable.serializer()) }
    var ask by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf<String?>(null) }
    val e = ed.data
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            androidx.compose.material3.OutlinedButton(onClick = { nav.go("print/sales/$id") }, modifier = Modifier.weight(1f)) { Icon(Icons.Filled.Print, null); Text(" প্রিন্ট") }
            if (me?.can("sell") == true && e != null && e.items.any { it.qty - it.returnedQty > 0 }) androidx.compose.material3.OutlinedButton(onClick = { nav.go("return/$id") }, modifier = Modifier.weight(1f)) { Text("মাল ফেরত") }
        }
        if (e != null && (e.canEdit || e.canVoid)) Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (e.canEdit) androidx.compose.material3.OutlinedButton(onClick = { nav.go("sale-mod/$id") }, modifier = Modifier.weight(1f)) { Text("এডিট") }
            if (e.canVoid) androidx.compose.material3.OutlinedButton(onClick = { ask = true }, modifier = Modifier.weight(1f)) { Text("বিক্রি বাতিল", color = Danger) }
        }
        msg?.let { Text(it, color = MaterialTheme.colorScheme.error) }
    }
    if (ask) Confirm("বিক্রি বাতিল করবেন?", "স্টক, টাকা আর বাকি উল্টো এন্ট্রি দিয়ে আগের মতো হবে। এটা ফেরানো যায় না।", "বাতিল করুন", onDismiss = { ask = false }, onYes = {
        ask = false
        scope.launch {
            val r = repo.op("saleVoid", kotlinx.serialization.json.buildJsonObject { put("id", id) }, kotlinx.serialization.json.JsonElement.serializer())
            if (r is Out.Ok) { repo.syncNow(); onChanged() } else msg = errText(r)
        }
    })
}
