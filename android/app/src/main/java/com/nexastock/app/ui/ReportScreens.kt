package com.nexastock.app.ui

import android.annotation.SuppressLint
import android.content.Context
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Print
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.navigation.NavHostController
import com.nexastock.app.BuildConfig
import com.nexastock.app.data.Api
import com.nexastock.app.data.CashInfo
import com.nexastock.app.data.DayBook
import com.nexastock.app.data.DocDetail
import com.nexastock.app.data.DocRow
import com.nexastock.app.data.Member
import com.nexastock.app.data.Out
import com.nexastock.app.data.ProfitLoss
import com.nexastock.app.data.Repo
import com.nexastock.app.data.ReportItem
import com.nexastock.app.data.ReportTable
import com.nexastock.app.data.ShopInfo
import com.nexastock.app.data.todayDhaka
import com.nexastock.app.ui.theme.Danger
import com.nexastock.app.ui.theme.Warn
import com.nexastock.core.Fmt
import kotlinx.coroutines.launch
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

// ---------------- রিপোর্টের তালিকা ----------------
@Composable
fun ReportsScreen(repo: Repo, nav: NavHostController) {
    val l = loadOp("list") { repo.op("reportList", buildJsonObject { }, ListSerializer(ReportItem.serializer())) }
    Column(Modifier.fillMaxSize()) {
        Top("রিপোর্ট", nav)
        LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item { Text("টাকার হিসাব", style = MaterialTheme.typography.titleSmall, modifier = Modifier.padding(top = 4.dp)) }
            item { ReportLink("লাভ-ক্ষতি", "বিক্রি, কেনা দাম, খরচ আর নিট লাভ") { nav.go("pl") } }
            item { ReportLink("Day Book", "একদিনের সব টাকা ঢোকা-বের হওয়া") { nav.go("daybook") } }
            item { ReportLink("ক্যাশ ও মাধ্যমের ব্যালান্স", "হাতে নগদ, বিকাশ, ব্যাংক; সমন্বয়") { nav.go("cash") } }
            item { Text("বিস্তারিত রিপোর্ট", style = MaterialTheme.typography.titleSmall, modifier = Modifier.padding(top = 8.dp)) }
            item { LoadBox(l) { list -> Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { list.forEach { r -> ReportLink(r.title, null) { nav.go("report/${r.kind}") } } } } }
            item { Spacer(Modifier.height(24.dp)) }
        }
    }
}

@Composable
private fun ReportLink(title: String, sub: String?, onClick: () -> Unit) {
    Section(Modifier.clickable(onClick = onClick)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(title, fontWeight = FontWeight.SemiBold)
                sub?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            }
            Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null)
        }
    }
}

private fun cellText(v: String, type: String): String = when (type) {
    "money" -> v.toDoubleOrNull()?.let { Fmt.money(Math.round(it)) } ?: v
    "qty", "count" -> v.toDoubleOrNull()?.let { Fmt.qty(it) } ?: Fmt.bn(v)
    "date" -> if (v.length >= 10) Fmt.date(v.take(10)) else v
    else -> Fmt.bn(v)
}

@Composable
fun ReportTableScreen(repo: Repo, nav: NavHostController, kind: String) {
    var range by remember { mutableStateOf(rangeFor("month")) }
    val l = loadOp(kind, range) { repo.op("report", rangeBody(range) { put("kind", kind) }, ReportTable.serializer()) }
    Column(Modifier.fillMaxSize()) {
        Top(l.data?.title ?: "রিপোর্ট", nav)
        RangeBar(range) { range = it }
        LoadBox(l) { t ->
            if (t.rows.isEmpty()) { Empty("এই সময়ে কিছু নেই"); return@LoadBox }
            // প্রথম কলাম নাম, বাকিগুলো ছোট করে নিচে
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp)) {
                t.total?.let { tot ->
                    item {
                        Section {
                            Text("মোট", fontWeight = FontWeight.Bold)
                            t.columns.forEachIndexed { i, c -> val v = tot.getOrNull(i); if (!v.isNullOrBlank() && i > 0) KV(c.label, cellText(v, c.type), strong = c.type == "money") }
                        }
                        Spacer(Modifier.height(8.dp))
                    }
                }
                items(t.rows) { r ->
                    Column(Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
                        Text(cellText(r.cells.firstOrNull() ?: "", t.columns.firstOrNull()?.type ?: "text"), fontWeight = if (r.strong) FontWeight.Bold else FontWeight.Medium)
                        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                            t.columns.drop(1).forEachIndexed { i, c ->
                                val v = r.cells.getOrNull(i + 1) ?: ""
                                if (v.isNotBlank()) Column {
                                    Text(c.label, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    Text(cellText(v, c.type), style = MaterialTheme.typography.bodyMedium, fontWeight = if (r.strong) FontWeight.Bold else null)
                                }
                            }
                        }
                    }
                    HorizontalDivider()
                }
                item { Spacer(Modifier.height(24.dp)) }
            }
        }
    }
}

@Composable
fun ProfitLossScreen(repo: Repo, nav: NavHostController) {
    var range by remember { mutableStateOf(rangeFor("month")) }
    val l = loadOp(range) { repo.op("profitLoss", rangeBody(range), ProfitLoss.serializer()) }
    Column(Modifier.fillMaxSize()) {
        Top("লাভ-ক্ষতি", nav)
        RangeBar(range) { range = it }
        LoadBox(l) { p ->
            LazyColumn(Modifier.fillMaxSize().padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                item {
                    Section {
                        Text("নিট লাভ", style = MaterialTheme.typography.labelLarge)
                        Text(tk(p.net), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold, color = if (p.net < 0) Danger else MaterialTheme.colorScheme.primary)
                        Text("${bn(p.count)}টা বিক্রি", style = MaterialTheme.typography.bodySmall)
                    }
                }
                item {
                    Section {
                        KV("বিক্রি (ডেলিভারি বাদে)", tk(p.total - p.delivery))
                        if (p.returns > 0) KV("ফেরত", "-" + tk(p.returns))
                        KV("নিট বিক্রি", tk(p.netSales), strong = true)
                        KV("বিক্রি মালের কেনা দাম", "-" + tk(p.cogs))
                        KV("মোট লাভ", tk(p.gross), strong = true, color = if (p.gross < 0) Danger else Color.Unspecified)
                        KV("খরচ", "-" + tk(p.expenses))
                        if (p.collectionDiscount > 0) KV("বাকি আদায়ে ছাড়", "-" + tk(p.collectionDiscount))
                        HorizontalDivider(Modifier.padding(vertical = 4.dp))
                        KV("নিট লাভ", tk(p.net), strong = true, color = if (p.net < 0) Danger else MaterialTheme.colorScheme.primary)
                    }
                }
                if (p.expenseRows.isNotEmpty()) item {
                    Section {
                        Text("খাত অনুযায়ী খরচ", fontWeight = FontWeight.SemiBold)
                        p.expenseRows.forEach { KV(it.category ?: "অন্যান্য", tk(it.total)) }
                    }
                }
            }
        }
    }
}

fun cashKindLabel(k: String) = when (k) {
    "sale" -> "বিক্রি"; "collect", "due_collect" -> "বাকি আদায়"; "purchase" -> "কেনা"; "supplier_payment" -> "সাপ্লায়ারকে শোধ"; "expense" -> "খরচ"
    "adjust" -> "সমন্বয়"; "return", "sale_return" -> "বিক্রি ফেরত"; "purchase_return" -> "সাপ্লায়ার ফেরত দিল"; "order_advance" -> "অর্ডারের অগ্রিম"
    "opening" -> "শুরুর টাকা"; "reverse", "void" -> "বাতিল (উল্টো)"; else -> k
}

@Composable
fun DayBookScreen(repo: Repo, nav: NavHostController) {
    var date by remember { mutableStateOf(todayDhaka()) }
    var pick by remember { mutableStateOf(false) }
    val l = loadOp(date) { repo.op("dayBook", buildJsonObject { put("date", date) }, DayBook.serializer()) }
    Column(Modifier.fillMaxSize()) {
        Top("Day Book", nav) { TextButton(onClick = { pick = true }) { Text(Fmt.date(date)) } }
        LoadBox(l) { d ->
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Stat("বিক্রি (${bn(d.sales.count)}টা)", tk(d.sales.total), Modifier.weight(1f))
                        Stat("কেনা (${bn(d.purchases.count)}টা)", tk(d.purchases.total), Modifier.weight(1f))
                    }
                }
                items(d.perMethod) { m ->
                    Section {
                        Text(methodLabel(m.method), fontWeight = FontWeight.SemiBold)
                        KV("শুরুতে", tk(m.opening)); KV("ঢুকেছে", "+" + tk(m.`in`), color = MaterialTheme.colorScheme.primary); KV("বের হয়েছে", "-" + tk(m.out), color = Danger)
                        KV("দিনের শেষে", tk(m.closing), strong = true)
                    }
                }
                item { Text("লেনদেন", style = MaterialTheme.typography.titleSmall) }
                if (d.entries.isEmpty()) item { Empty("এই দিনে কোনো লেনদেন নেই") }
                items(d.entries, key = { it.id }) { e ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text(cashKindLabel(e.kind) + (e.ref?.let { " $it" } ?: ""), fontWeight = FontWeight.Medium)
                            Text(listOfNotNull(methodLabel(e.method), e.party, e.note, isoTime(e.createdAt).substringAfter(", ").ifEmpty { null }).joinToString(" · "), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        }
                        Text((if (e.direction == "in") "+" else "-") + tk(e.amount), color = if (e.direction == "in") MaterialTheme.colorScheme.primary else Danger, fontWeight = FontWeight.SemiBold)
                    }
                    HorizontalDivider()
                }
                item { Spacer(Modifier.height(24.dp)) }
            }
        }
    }
    if (pick) DatePick(date, { pick = false }) { date = it; pick = false }
}

@Composable
fun CashScreen(repo: Repo, nav: NavHostController) {
    val me by repo.me.collectAsState()
    val scope = rememberCoroutineScope()
    val l = loadOp("cash") { repo.op("cash", buildJsonObject { }, CashInfo.serializer()) }
    var adj by remember { mutableStateOf(false) }
    var countTick by remember { mutableStateOf(0) }
    Column(Modifier.fillMaxSize()) {
        Top("ক্যাশ ও মাধ্যম", nav) { TextButton(onClick = { adj = true }) { Text("+ সমন্বয়") } }
        LoadBox(l) { c ->
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    Section {
                        Text("এখনকার ব্যালান্স", fontWeight = FontWeight.SemiBold)
                        c.balances.forEach { (m, v) -> KV(methodLabel(m), tk(v), strong = m == "cash", color = if (v < 0) Danger else Color.Unspecified) }
                        if (c.balances.isEmpty()) Text("কোনো লেনদেন নেই")
                    }
                }
                item { CashCountBlock(repo, c.balances["cash"] ?: 0.0) { countTick++; l.reload(); repo.syncNow() } }
                item { CashCountHistory(repo, countTick) }
                item { Text("হাতে গুনে মিল না পেলে \"+ সমন্বয়\" দিয়ে ঠিক করুন। এতে লাভ-ক্ষতি বদলায় না।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                item { Text("আগের সমন্বয়", style = MaterialTheme.typography.titleSmall) }
                if (c.recent.isEmpty()) item { Empty("কোনো সমন্বয় নেই") }
                items(c.recent, key = { it.id }) { r ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                        Column(Modifier.weight(1f)) { Text(methodLabel(r.method), fontWeight = FontWeight.Medium); Text(Fmt.date(r.date) + (r.note?.let { " · $it" } ?: ""), style = MaterialTheme.typography.bodySmall) }
                        Text((if (r.direction == "in") "+" else "-") + tk(r.amount), color = if (r.direction == "in") MaterialTheme.colorScheme.primary else Danger)
                    }
                    HorizontalDivider()
                }
            }
        }
    }
    if (adj) {
        var method by remember { mutableStateOf("cash") }
        var dir by remember { mutableStateOf("in") }
        var amt by remember { mutableStateOf("") }
        var note by remember { mutableStateOf("") }
        var err by remember { mutableStateOf<String?>(null) }
        var busy by remember { mutableStateOf(false) }
        AlertDialog(
            onDismissRequest = { adj = false },
            title = { Text("ক্যাশ সমন্বয়") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) { (me?.paymentMethods ?: emptyList()).forEach { m -> FilterChip(method == m.id, { method = m.id }, { Text(m.label) }) } }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        FilterChip(dir == "in", { dir = "in" }, { Text("বাড়ান (+)") })
                        FilterChip(dir == "out", { dir = "out" }, { Text("কমান (−)") })
                    }
                    MoneyField("টাকা ৳", amt, { amt = it }, Modifier.fillMaxWidth())
                    OutlinedTextField(note, { note = it.take(200) }, label = { Text("কারণ") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    err?.let { Text(it, color = MaterialTheme.colorScheme.error) }
                }
            },
            confirmButton = {
                TextButton(enabled = !busy, onClick = {
                    val a = Fmt.parseMoney(amt)
                    if (a <= 0) { err = "টাকার পরিমাণ লিখুন"; return@TextButton }
                    busy = true
                    scope.launch {
                        val r = repo.op("cashAdjust", buildJsonObject { put("method", method); put("direction", dir); put("amount", a); put("note", note); put("date", todayDhaka()) }, JsonElement.serializer())
                        busy = false
                        if (r is Out.Ok) { adj = false; l.reload(); repo.syncNow() } else err = errText(r)
                    }
                }) { Text("সেভ করুন") }
            },
            dismissButton = { TextButton(onClick = { adj = false }) { Text("বাতিল") } },
        )
    }
}

// ---------------- কোটেশন আর অর্ডার ----------------
fun statusLabel(s: String) = when (s) {
    "open" -> "খোলা"; "partial" -> "কিছু দেওয়া"; "done" -> "সম্পূর্ণ"; "cancelled" -> "বাতিল"; "converted" -> "বিক্রি হয়েছে"; else -> s
}

@Composable
fun DocsScreen(repo: Repo, nav: NavHostController, kind: String) {
    val out by repo.outbox.collectAsState(initial = emptyList())
    var status by remember { mutableStateOf(if (kind == "quote") "open" else "pending") }
    val sync by repo.sync.collectAsState()
    val l = loadOp(kind, status, sync.lastOk) {
        if (kind == "quote") repo.op("quotations", buildJsonObject { put("status", status) }, ListSerializer(DocRow.serializer()))
        else repo.op("orders", buildJsonObject { put("kind", kind); put("status", status) }, ListSerializer(DocRow.serializer()))
    }
    val title = when (kind) { "quote" -> "কোটেশন"; "purchase" -> "পারচেজ অর্ডার"; else -> "সেলস অর্ডার" }
    val newRoute = when (kind) { "quote" -> "quote/new"; "purchase" -> "purchase/order"; else -> "order/new" }
    val pending = out.filter { it.state != "done" && (if (kind == "quote") it.kind == "quote" else it.kind == "order" && it.payload.contains("\"kind\":\"$kind\"")) }
    Column(Modifier.fillMaxSize()) {
        Top(title, nav) { TextButton(onClick = { nav.go(newRoute) }) { Text("+ নতুন") } }
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            val opts = if (kind == "quote") listOf("open" to "খোলা", "converted" to "বিক্রি হয়েছে", "cancelled" to "বাতিল", "" to "সব")
            else listOf("pending" to "বাকি আছে", "done" to "সম্পূর্ণ", "cancelled" to "বাতিল", "" to "সব")
            opts.forEach { (k, lb) -> FilterChip(status == k, { status = k }, { Text(lb) }) }
        }
        LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp)) {
            if (pending.isNotEmpty()) {
                item { Text("ফোনে জমা, এখনো সার্ভারে যায়নি", style = MaterialTheme.typography.titleSmall) }
                items(pending, key = { it.clientKey }) { o -> OutRow(o) { nav.go("out/${o.clientKey}") } }
            }
            item {
                LoadBox(l) { rows ->
                    Column {
                        if (rows.isEmpty()) Empty("কিছু নেই")
                        rows.forEach { r ->
                            Row(Modifier.fillMaxWidth().clickable { nav.go("doc/$kind/${r.id}") }.padding(vertical = 10.dp)) {
                                Column(Modifier.weight(1f)) {
                                    Text(r.party ?: "নাম নেই", fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text("#${bn(r.no)} · ${Fmt.date(r.date)} · ${statusLabel(r.status)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Column(horizontalAlignment = Alignment.End) {
                                    Text(tk(r.total), fontWeight = FontWeight.SemiBold)
                                    if (r.advance > 0) Text("অগ্রিম ${tk(r.advance)}", style = MaterialTheme.typography.bodySmall)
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
fun DocDetailScreen(repo: Repo, nav: NavHostController, kind: String, id: String) {
    val me by repo.me.collectAsState()
    val scope = rememberCoroutineScope()
    val l = loadOp(id) { repo.op(if (kind == "quote") "quotationGet" else "orderGet", buildJsonObject { put("id", id) }, DocDetail.serializer()) }
    var ask by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf<String?>(null) }
    val title = when (kind) { "quote" -> "কোটেশন"; "purchase" -> "পারচেজ অর্ডার"; else -> "সেলস অর্ডার" }
    Column(Modifier.fillMaxSize()) {
        Top(l.data?.let { "$title #${bn(it.no)}" } ?: title, nav) { if (kind == "quote" && l.data != null) IconButton(onClick = { nav.go("print/quotations/$id") }) { Icon(Icons.Filled.Print, "প্রিন্ট") } }
        LoadBox(l) { d ->
            val open = d.status == "open" || d.status == "partial"
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    Section {
                        KV(if (kind == "purchase") "সাপ্লায়ার" else "কাস্টমার", d.party?.name ?: d.customerName ?: "নাম নেই")
                        KV("তারিখ", Fmt.date(d.date))
                        d.dueDate?.let { KV(if (kind == "purchase") "মাল আসার তারিখ" else "মাল দেওয়ার তারিখ", Fmt.date(it)) }
                        KV("অবস্থা", statusLabel(d.status))
                        d.saleNo?.let { KV("বিক্রি", "#${bn(it)}") }
                    }
                }
                items(d.items) { i ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text(i.name, fontWeight = FontWeight.Medium)
                            Text("${qty(i.qty)} ${i.unit} × ${tk(i.price)}" + (if (kind != "quote" && i.doneQty > 0) " · ${if (kind == "purchase") "এসেছে" else "দেওয়া"} ${qty(i.doneQty)}" else ""), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Text(tk(i.total), fontWeight = FontWeight.SemiBold)
                    }
                    HorizontalDivider()
                }
                item {
                    Section {
                        if (d.discount > 0) KV("ছাড়", "-" + tk(d.discount))
                        if (d.deliveryFee > 0) KV("ডেলিভারি", "+" + tk(d.deliveryFee))
                        KV("সর্বমোট", tk(d.total), strong = true)
                        if (d.advance > 0) KV("অগ্রিম", tk(d.advance))
                        if (d.advanceLeft > 0) KV("অগ্রিম বাকি আছে", tk(d.advanceLeft))
                        d.note?.let { Text("নোট: $it", style = MaterialTheme.typography.bodySmall) }
                    }
                }
                if (d.links.isNotEmpty()) item {
                    Section {
                        Text(if (kind == "purchase") "এই অর্ডারের কেনা" else "এই অর্ডারের বিক্রি", fontWeight = FontWeight.SemiBold)
                        d.links.forEach { lk -> Row(Modifier.fillMaxWidth().clickable { nav.go(if (kind == "purchase") "purchase/${lk.id}" else "sale/${lk.id}") }.padding(vertical = 4.dp)) { Text("#${bn(lk.no)} · ${Fmt.date(lk.date)}" + if (lk.voided) " (বাতিল)" else "", Modifier.weight(1f)); Text(tk(lk.total)) } }
                    }
                }
                if (open) item {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = { nav.go(if (kind == "purchase") "purchase-from/$id" else "from/${if (kind == "quote") "quote" else "order"}/$id") }, modifier = Modifier.fillMaxWidth().height(50.dp)) {
                            Text(when (kind) { "quote" -> "বিক্রিতে নিন"; "purchase" -> "মাল এসেছে: কেনায় নিন"; else -> "মাল দিন: বিক্রিতে নিন" })
                        }
                        OutlinedButton(onClick = { ask = true }, modifier = Modifier.fillMaxWidth()) { Text("বাতিল করুন", color = Danger) }
                    }
                }
                msg?.let { item { Text(it, color = MaterialTheme.colorScheme.error) } }
                item { Spacer(Modifier.height(24.dp)) }
            }
            if (ask) {
                val adv = d.advanceLeft
                AlertDialog(
                    onDismissRequest = { ask = false },
                    title = { Text("$title বাতিল করবেন?") },
                    text = { Text(if (adv > 0) "অগ্রিম ${tk(adv)} বাকি আছে। নগদে ফেরত দিলে টাকা ক্যাশ থেকে কমবে, না দিলে খাতায় জমা থাকবে।" else "এটা আর ফেরানো যাবে না।") },
                    confirmButton = {
                        TextButton(onClick = {
                            ask = false
                            scope.launch {
                                val r = repo.op(if (kind == "quote") "quotationCancel" else "orderCancel", buildJsonObject { put("id", id); if (adv > 0) put("refundMethod", "cash") }, JsonElement.serializer())
                                if (r is Out.Ok) { repo.syncNow(); l.reload() } else msg = errText(r)
                            }
                        }) { Text(if (adv > 0) "বাতিল, নগদে ফেরত" else "বাতিল করুন") }
                    },
                    dismissButton = {
                        Row {
                            if (adv > 0) TextButton(onClick = {
                                ask = false
                                scope.launch {
                                    val r = repo.op("orderCancel", buildJsonObject { put("id", id) }, JsonElement.serializer())
                                    if (r is Out.Ok) { repo.syncNow(); l.reload() } else msg = errText(r)
                                }
                            }) { Text("বাতিল, খাতায় জমা") }
                            TextButton(onClick = { ask = false }) { Text("না") }
                        }
                    },
                )
            }
        }
    }
}

// ---------------- সেটিংস ----------------
@Composable
fun SettingsScreen(repo: Repo, nav: NavHostController) {
    val me by repo.me.collectAsState()
    val scope = rememberCoroutineScope()
    val l = loadOp("shop") { repo.op("shop", buildJsonObject { }, ShopInfo.serializer()) }
    var msg by remember { mutableStateOf<String?>(null) }
    val lang by repo.lang.collectAsState()
    val theme by repo.theme.collectAsState()
    Column(Modifier.fillMaxSize().imePadding()) {
        Top("সেটিংস", nav)
        // এটা ফোনেই থাকে, নেট লাগে না
        Section(Modifier.padding(horizontal = 12.dp)) {
            Text("অ্যাপের ভাষা ও চেহারা", fontWeight = FontWeight.SemiBold)
            Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FilterChip(lang == "bn", { repo.setLang("bn") }, { androidx.compose.material3.Text("বাংলা") })
                FilterChip(lang == "en", { repo.setLang("en") }, { androidx.compose.material3.Text("English") })
            }
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FilterChip(theme == "light", { repo.setTheme("light") }, { Text("আলো") })
                FilterChip(theme == "dark", { repo.setTheme("dark") }, { Text("অন্ধকার") })
                FilterChip(theme == "system", { repo.setTheme("system") }, { Text("ফোনের মতো") })
            }
        }
        Spacer(Modifier.height(8.dp))
        LoadBox(l) { s ->
            fun b(k: String, def: Boolean) = s.settings[k]?.jsonPrimitive?.booleanOrNull ?: def
            fun str(k: String) = s.settings[k]?.jsonPrimitive?.contentOrNull ?: ""
            var name by remember { mutableStateOf(s.name) }
            var phone by remember { mutableStateOf(s.phone ?: "") }
            var address by remember { mutableStateOf(s.address ?: "") }
            var footer by remember { mutableStateOf(str("invoiceFooter")) }
            var size by remember { mutableStateOf(str("printSize").ifEmpty { "80mm" }) }
            var low by remember { mutableStateOf(str("defaultLowStock")) }
            var below by remember { mutableStateOf(b("allowBelowCost", false)) }
            var noStock by remember { mutableStateOf(b("blockNoStock", false)) }
            var staffCost by remember { mutableStateOf(b("staffSeeCost", true)) }
            var sig by remember { mutableStateOf(b("showSignature", false)) }
            var terms by remember { mutableStateOf(str("invoiceTerms")) }
            var methods by remember {
                val saved = (s.settings["paymentMethods"] as? kotlinx.serialization.json.JsonArray)?.mapNotNull { it.jsonPrimitive.contentOrNull }?.toSet()
                mutableStateOf((if (saved.isNullOrEmpty()) s.methods.map { it.id }.toSet() else saved) + "cash")
            }
            var busy by remember { mutableStateOf(false) }
            val ed = s.canEdit
            LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                item { Text("দোকান", style = MaterialTheme.typography.titleSmall) }
                item { OutlinedTextField(name, { name = it.take(100) }, enabled = ed, label = { Text("দোকানের নাম") }, singleLine = true, modifier = Modifier.fillMaxWidth()) }
                item { OutlinedTextField(phone, { phone = it.take(30) }, enabled = ed, label = { Text("ফোন") }, singleLine = true, modifier = Modifier.fillMaxWidth()) }
                item { OutlinedTextField(address, { address = it.take(250) }, enabled = ed, label = { Text("ঠিকানা") }, modifier = Modifier.fillMaxWidth()) }
                item { Text("রসিদ", style = MaterialTheme.typography.titleSmall) }
                item {
                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("58mm", "80mm", "a5", "a4").forEach { z -> FilterChip(size == z, { if (ed) size = z }, { Text(z.uppercase()) }) }
                    }
                }
                item { OutlinedTextField(footer, { footer = it.take(200) }, enabled = ed, label = { Text("রসিদের নিচের লেখা") }, modifier = Modifier.fillMaxWidth()) }
                item { Toggle("রসিদে স্বাক্ষরের জায়গা", sig, ed) { sig = it } }
                item { Text("স্টক", style = MaterialTheme.typography.titleSmall) }
                item { MoneyField("কম স্টকের সীমা (প্রোডাক্টে আলাদা না দিলে)", low, { if (ed) low = it }, Modifier.fillMaxWidth()) }
                item { Text("নিয়ম (শুধু মালিক বদলাতে পারেন)", style = MaterialTheme.typography.titleSmall) }
                item { Toggle("কেনা দামের চেয়ে কমে বিক্রি চলবে", below, s.isOwner) { below = it } }
                item { Toggle("স্টকের চেয়ে বেশি বিক্রি আটকাবে", noStock, s.isOwner) { noStock = it } }
                item { Toggle("কর্মচারী কেনা দাম দেখতে পারবে", staffCost, s.isOwner) { staffCost = it } }
                item { Text("পেমেন্টের মাধ্যম", style = MaterialTheme.typography.titleSmall) }
                item {
                    Text("বিক্রি-কেনায় কোন কোন মাধ্যম দেখাবে। ক্যাশ সবসময় থাকে।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Row(Modifier.horizontalScroll(rememberScrollState()).padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        s.methods.forEach { mm -> FilterChip(mm.id in methods, { if (ed && mm.id != "cash") methods = if (mm.id in methods) methods - mm.id else methods + mm.id }, { Text(mm.label) }) }
                    }
                }
                item { OutlinedTextField(terms, { terms = it.take(600) }, enabled = ed, label = { Text("রসিদের শর্ত (ইচ্ছা হলে)") }, modifier = Modifier.fillMaxWidth()) }
                item { Text("আরও", style = MaterialTheme.typography.titleSmall) }
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (ed) OutlinedButton(onClick = { nav.go("logo") }, modifier = Modifier.fillMaxWidth()) { Text("দোকানের লোগো") }
                        if (ed) OutlinedButton(onClick = { nav.go("catalog-setup") }, modifier = Modifier.fillMaxWidth()) { Text("ক্যাটাগরি ও বাড়তি ঘর") }
                        if (me?.can("users") == true) OutlinedButton(onClick = { nav.go("users") }, modifier = Modifier.fillMaxWidth()) { Text("ইউজার") }
                        if (me?.can("subscription") == true) OutlinedButton(onClick = { nav.go("subscription") }, modifier = Modifier.fillMaxWidth()) { Text("সাবস্ক্রিপশন") }
                    }
                }
                msg?.let { item { Text(it, color = MaterialTheme.colorScheme.primary) } }
                item { Spacer(Modifier.height(16.dp)) }
            }
            if (ed) Button(enabled = !busy, modifier = Modifier.fillMaxWidth().padding(12.dp).height(50.dp), onClick = {
                busy = true; msg = null
                scope.launch {
                    val body = buildJsonObject {
                        put("name", name.trim()); put("phone", phone.trim()); put("address", address.trim())
                        put("settings", buildJsonObject {
                            put("printSize", size); put("invoiceFooter", footer); put("showSignature", sig); put("invoiceTerms", terms)
                            put("paymentMethods", kotlinx.serialization.json.JsonArray(s.methods.map { it.id }.filter { it in methods }.map { kotlinx.serialization.json.JsonPrimitive(it) }))
                            if (low.isBlank()) put("defaultLowStock", kotlinx.serialization.json.JsonNull) else put("defaultLowStock", Fmt.parseQty(low))
                            put("allowBelowCost", below); put("blockNoStock", noStock); put("staffSeeCost", staffCost)
                        })
                    }
                    val r = repo.op("shopSave", body, JsonElement.serializer())
                    busy = false
                    msg = if (r is Out.Ok) { repo.syncNow(); "সেভ হয়েছে" } else errText(r)
                }
            }) { Text(if (busy) "সেভ হচ্ছে..." else "সেভ করুন") }
        }
    }
}

@Composable
private fun Toggle(label: String, value: Boolean, enabled: Boolean, onChange: (Boolean) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, Modifier.weight(1f))
        Switch(value, onChange, enabled = enabled)
    }
}

// ---------------- প্রিন্ট ----------------
// সাইটের রসিদের পাতা লগইনসহ খুলে Android-এর প্রিন্ট (প্রিন্টার বা PDF) দিয়ে ছাপায়
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun PrintScreen(repo: Repo, nav: NavHostController, kind: String, id: String) {
    val ctx = LocalContext.current
    val me by repo.me.collectAsState()
    var size by remember { mutableStateOf("80mm") }
    var web by remember { mutableStateOf<WebView?>(null) }
    var loading by remember { mutableStateOf(true) }
    val base = (Api.baseOverride ?: BuildConfig.BASE_URL).trimEnd('/')
    val url = "$base/$kind/$id/print?size=$size"
    Column(Modifier.fillMaxSize()) {
        Top("প্রিন্ট", nav) {
            TextButton(onClick = {
                val w = web ?: return@TextButton
                val pm = ctx.getSystemService(Context.PRINT_SERVICE) as PrintManager
                val attrs = PrintAttributes.Builder().setMediaSize(when (size) { "a4" -> PrintAttributes.MediaSize.ISO_A4; "a5" -> PrintAttributes.MediaSize.ISO_A5; else -> PrintAttributes.MediaSize.UNKNOWN_PORTRAIT }).build()
                pm.print("NexaStock ${me?.shop?.name ?: ""}", w.createPrintDocumentAdapter("nexastock-$id"), attrs)
            }) { Icon(Icons.Filled.Print, null); Text(" প্রিন্ট") }
        }
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("58mm", "80mm", "a5", "a4").forEach { z -> FilterChip(size == z, { size = z }, { Text(z.uppercase()) }) }
        }
        if (loading) Text("লোড হচ্ছে... (নেট লাগে)", Modifier.padding(12.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
        Box(Modifier.fillMaxSize()) {
            AndroidView(factory = { c ->
                WebView(c).apply {
                    settings.javaScriptEnabled = true
                    settings.loadWithOverviewMode = true
                    settings.useWideViewPort = true
                    webViewClient = object : WebViewClient() {
                        override fun onPageFinished(view: WebView, u: String?) {
                            loading = false
                            view.evaluateJavascript("document.querySelectorAll('.no-print,button').forEach(e=>e.style.display='none')", null)
                        }
                    }
                    val cm = CookieManager.getInstance()
                    cm.setAcceptCookie(true)
                    repo.token?.let { cm.setCookie(base, "nx_session=$it; path=/") }
                    cm.setCookie(base, "nx_lang=${if (I18n.en) "en" else "bn"}; path=/")
                    cm.setCookie(base, "nx_theme=light; path=/")
                    web = this
                }
            }, update = { w -> if (w.url != url) { loading = true; w.loadUrl(url) } }, modifier = Modifier.fillMaxSize())
        }
    }
}
