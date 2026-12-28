@file:OptIn(ExperimentalMaterial3Api::class)

package com.nexastock.app.ui

import androidx.compose.foundation.Canvas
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.TrendingUp
import androidx.compose.material.icons.filled.ArrowDownward
import androidx.compose.material.icons.filled.ArrowUpward
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.outlined.AccountBalanceWallet
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Groups
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.Payments
import androidx.compose.material.icons.outlined.PointOfSale
import androidx.compose.material.icons.outlined.Savings
import androidx.compose.material.icons.outlined.ShoppingCart
import androidx.compose.material.icons.outlined.Warehouse
import androidx.compose.material.icons.outlined.CallReceived
import androidx.compose.material.icons.outlined.CallMade
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import com.nexastock.app.data.Dashboard
import com.nexastock.app.data.Out
import com.nexastock.app.data.Repo
import com.nexastock.app.data.json
import com.nexastock.app.ui.theme.Brand
import com.nexastock.app.ui.theme.BrandDark
import com.nexastock.app.ui.theme.Danger
import com.nexastock.app.ui.theme.Warn
import com.nexastock.core.Fmt
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.time.LocalTime
import java.time.ZoneId

private val Blue = Color(0xFF2F80ED)
private val Purple = Color(0xFF8B5CF6)
private val Orange = Color(0xFFF59E0B)
private val Red = Color(0xFFEF4444)
private val Teal = Color(0xFF14B8A6)

@Composable
fun HomeScreen(repo: Repo, nav: NavHostController) {
    val me by repo.me.collectAsState()
    val sync by repo.sync.collectAsState()
    val out by repo.outbox.collectAsState(initial = emptyList())
    val openDrawer = LocalOpenDrawer.current
    var dash by remember { mutableStateOf<Dashboard?>(null) }
    var range by remember { mutableStateOf(rangeFor("month")) }
    var hide by remember { mutableStateOf(repo.loadText("hideMoney") == "1") }
    var loading by remember { mutableStateOf(false) }
    // আগে আনা ড্যাশবোর্ড ফোনে থাকে, তাই নেট ছাড়াও খোলে
    LaunchedEffect(Unit) { repo.meta("dash")?.let { dash = runCatching { json.decodeFromString(Dashboard.serializer(), it) }.getOrNull() } }
    LaunchedEffect(sync.lastOk, range) {
        loading = true
        val r = repo.op("dashboard", buildJsonObject { put("from", range.from); put("to", range.to) }, Dashboard.serializer())
        if (r is Out.Ok) { dash = r.data; repo.putMeta("dash", json.encodeToString(Dashboard.serializer(), r.data)) }
        loading = false
    }
    fun money(v: Double?) = if (hide) "৳ ••••" else if (v == null) "—" else tk(v)
    val pending = out.count { it.state == "pending" }
    val failed = out.count { it.state == "failed" }
    val hour = LocalTime.now(ZoneId.of("Asia/Dhaka")).hour
    val greet = when (hour) { in 5..11 -> "শুভ সকাল"; in 12..16 -> "শুভ দুপুর"; in 17..19 -> "শুভ সন্ধ্যা"; else -> "শুভ রাত্রি" }

    Column(Modifier.fillMaxSize()) {
        TopAppBar(
            navigationIcon = { IconButton(onClick = openDrawer) { Icon(Icons.Filled.Menu, contentDescription = "মেনু") } },
            title = {
                Column {
                    Text(me?.shop?.name ?: "NexaStock", fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text("$greet, ${me?.user?.name ?: ""}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
                }
            },
            actions = {
                if (sync.running || loading) CircularProgressIndicator(Modifier.size(22.dp).padding(end = 4.dp), strokeWidth = 2.dp)
                else IconButton(onClick = { repo.syncNow() }) { Icon(Icons.Filled.Refresh, contentDescription = "সিঙ্ক") }
            },
        )
        Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            val d = dash
            // হাতে নগদ (সবুজ কার্ড)
            Box(
                Modifier.fillMaxWidth().background(Brush.linearGradient(listOf(Brand, BrandDark)), RoundedCornerShape(20.dp)).padding(16.dp),
            ) {
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(if (d?.reports == false) "আজকের বিক্রি" else "হাতে নগদ", color = Color.White.copy(alpha = 0.9f), modifier = Modifier.weight(1f))
                        IconButton(onClick = { hide = !hide; repo.saveText("hideMoney", if (hide) "1" else null) }) {
                            Icon(if (hide) Icons.Filled.VisibilityOff else Icons.Filled.Visibility, contentDescription = "টাকা লুকান/দেখান", tint = Color.White)
                        }
                    }
                    Text(
                        money(if (d?.reports == false) d.today.total else d?.balances?.get("cash")),
                        color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.Bold,
                    )
                    if (d?.reports == true) {
                        val todayIn = d.series.lastOrNull()?.`in` ?: 0.0
                        val todayOut = d.series.lastOrNull()?.out ?: 0.0
                        Spacer(Modifier.height(10.dp))
                        Row(Modifier.fillMaxWidth().background(Color.White, RoundedCornerShape(14.dp)).padding(10.dp)) {
                            Flow("আজ ঢুকেছে", money(todayIn), Icons.Filled.ArrowDownward, Brand, Modifier.weight(1f))
                            Flow("আজ বের হয়েছে", money(todayOut), Icons.Filled.ArrowUpward, Red, Modifier.weight(1f))
                        }
                    }
                }
            }

            // সিঙ্কের অবস্থা (শুধু দরকার হলে)
            if (failed > 0 || pending > 0) {
                Card(onClick = { nav.tab("sales") }, colors = CardDefaults.cardColors(containerColor = if (failed > 0) MaterialTheme.colorScheme.errorContainer else Color(0xFFFFF4DB))) {
                    Text(
                        if (failed > 0) "${bn(failed)}টা কাজ সার্ভার নেয়নি। চাপ দিয়ে দেখুন।" else "${bn(pending)}টা কাজ ফোনে জমা, নেট এলে নিজে যাবে।",
                        modifier = Modifier.padding(12.dp), color = if (failed > 0) Danger else Warn, fontWeight = FontWeight.Medium,
                    )
                }
            }

            // দ্রুত কাজ
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Quick("নতুন বিক্রি", Icons.Outlined.PointOfSale, Brand, Modifier.weight(1f)) { nav.tab("sale") }
                if (me?.can("purchase") == true) Quick("কেনা", Icons.Outlined.ShoppingCart, Blue, Modifier.weight(1f)) { nav.go("purchase/new") }
                Quick("বাকি আদায়", Icons.Outlined.Savings, Orange, Modifier.weight(1f)) { nav.tab("dues") }
                if (me?.can("expense") == true) Quick("খরচ", Icons.Outlined.Payments, Red, Modifier.weight(1f)) { nav.go("expense") }
            }

            if (d != null) {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Kpi("আজকের বিক্রি · ${bn(d.today.count)}টা", money(d.today.total), Icons.AutoMirrored.Filled.TrendingUp, Brand, Modifier.weight(1f), change = d.today.change, sub = "গতকালের তুলনায়")
                    Kpi("এই মাসের বিক্রি", money(d.month.total), Icons.Outlined.CalendarMonth, Blue, Modifier.weight(1f), change = d.month.change, sub = "গত মাসের একই সময়ের তুলনায়")
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (d.month.profit != null) Kpi("এই মাসের লাভ", money(d.month.profit), Icons.Outlined.Savings, Purple, Modifier.weight(1f), sub = "খরচ বাদে")
                    Kpi("মোট পাওনা", money(d.parties.receivable), Icons.Outlined.CallReceived, Orange, Modifier.weight(1f), sub = "${bn(d.parties.customers)} কাস্টমার") { nav.tab("dues") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (me?.can("purchase") == true) Kpi("মোট দেনা", money(d.parties.payable), Icons.Outlined.CallMade, Red, Modifier.weight(1f), sub = "${bn(d.parties.suppliers)} সাপ্লায়ার") { nav.go("parties") }
                    Kpi("স্টকের দাম", money(d.stock.value ?: d.stock.saleValue), Icons.Outlined.Warehouse, Teal, Modifier.weight(1f), sub = if (d.stock.value != null) "গড় কেনা দামে" else "বিক্রি দামে")
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Kpi("প্রোডাক্ট", bn(d.stock.products), Icons.Outlined.Inventory2, Blue, Modifier.weight(1f), sub = "স্টক শেষ ${bn(d.stock.outOfStock)}টা") { nav.tab("products") }
                    Kpi("পার্টি", bn(d.parties.customers + d.parties.suppliers), Icons.Outlined.Groups, Purple, Modifier.weight(1f), sub = "কাস্টমার ও সাপ্লায়ার") { nav.go("parties") }
                }

                if (d.reports) {
                    // ৭ দিনের টাকা ঢোকা-বের
                    Section {
                        Text("গত ৭ দিনের টাকা ঢোকা ও বের", fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(8.dp))
                        CashChart(d)
                        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                            Legend(Brand, "ঢুকেছে"); Legend(Red, "বের হয়েছে")
                        }
                    }
                    // সময় অনুযায়ী হিসাব
                    Section {
                        Text("সময় অনুযায়ী হিসাব", fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(6.dp))
                        RangeBar(range) { range = it }
                        d.period?.let { p ->
                            Spacer(Modifier.height(6.dp))
                            KV("বিক্রি (${bn(p.sales.count)}টা)", money(p.sales.total), strong = true)
                            KV("লাভ (খরচ বাদে)", money(p.profit), color = if (p.profit < 0) Danger else MaterialTheme.colorScheme.primary)
                            KV("খরচ", money(p.expenses))
                            KV("কেনা", money(p.purchases.total))
                            KV("বাকিতে বিক্রি", money(p.sales.due))
                            KV("বাকি আদায়", money(p.collected))
                            KV("টাকা ঢুকেছে", money(p.cashIn))
                            KV("টাকা বের হয়েছে", money(p.cashOut))
                        }
                    }
                }

                if (d.recent.isNotEmpty()) Section {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("সাম্প্রতিক বিক্রি", fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                        TextButton(onClick = { nav.tab("sales") }) { Text("সব দেখুন") }
                    }
                    d.recent.forEach { s ->
                        Row(Modifier.fillMaxWidth().clickable { nav.go("sale/${s.id}") }.padding(vertical = 8.dp)) {
                            Column(Modifier.weight(1f)) {
                                Text("#${bn(s.invoiceNo)} · ${s.customer ?: "নগদ বিক্রি"}", maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(Fmt.date(s.date), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Column(horizontalAlignment = Alignment.End) {
                                Text(money((s.total - s.returnedTotal).toDouble()), fontWeight = FontWeight.SemiBold)
                                if (s.due > 0) Text("বাকি ${money(s.due.toDouble())}", color = Danger, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                        HorizontalDivider()
                    }
                }
                if (d.low.isNotEmpty()) Section {
                    Text("কম স্টক", fontWeight = FontWeight.SemiBold)
                    d.low.forEach { p ->
                        Row(Modifier.fillMaxWidth().clickable { nav.go("product/${p.id}") }.padding(vertical = 7.dp)) {
                            Text(p.name, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("${qty(p.stock)} ${p.unit}", color = if (p.stock <= 0) Danger else Warn)
                        }
                    }
                }
                if (d.topDue.isNotEmpty()) Section {
                    Text("বেশি পাওনা", fontWeight = FontWeight.SemiBold)
                    d.topDue.forEach { p ->
                        Row(Modifier.fillMaxWidth().clickable { nav.go("party/${p.id}") }.padding(vertical = 7.dp)) {
                            Text(p.name, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(money(p.balance.toDouble()), color = Warn)
                        }
                    }
                }
                if (d.top.isNotEmpty()) Section {
                    Text("এই মাসে বেশি বিক্রি", fontWeight = FontWeight.SemiBold)
                    d.top.forEach { p ->
                        Row(Modifier.fillMaxWidth().padding(vertical = 7.dp)) {
                            Text(p.name, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("${qty(p.qty)} · ${money(p.total)}")
                        }
                    }
                }
            } else if (!loading) {
                Empty("ড্যাশবোর্ড দেখতে একবার নেট লাগবে।")
            }
            Text(
                if (sync.lastOk > 0) "শেষ সিঙ্ক: ${timeText(sync.lastOk)}" else "এখনো সিঙ্ক হয়নি",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
private fun Flow(label: String, value: String, icon: ImageVector, tint: Color, modifier: Modifier) {
    Row(modifier, verticalAlignment = Alignment.CenterVertically) {
        Bubble(icon, tint, 34)
        Spacer(Modifier.width(8.dp))
        Column {
            Text(label, style = MaterialTheme.typography.labelSmall, color = Color(0xFF5F6B66))
            Text(value, fontWeight = FontWeight.Bold, color = Color(0xFF16201C), maxLines = 1)
        }
    }
}

@Composable
private fun Quick(label: String, icon: ImageVector, tint: Color, modifier: Modifier, onClick: () -> Unit) {
    Card(onClick = onClick, modifier = modifier, colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface), elevation = CardDefaults.cardElevation(1.dp)) {
        Column(Modifier.fillMaxWidth().padding(vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Bubble(icon, tint, 40)
            Spacer(Modifier.height(6.dp))
            Text(label, style = MaterialTheme.typography.labelMedium, maxLines = 1)
        }
    }
}

@Composable
private fun Kpi(label: String, value: String, icon: ImageVector, tint: Color, modifier: Modifier, change: Double? = null, sub: String? = null, onClick: (() -> Unit)? = null) {
    val content: @Composable () -> Unit = {
        Column(Modifier.padding(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Bubble(icon, tint, 30)
                Spacer(Modifier.width(8.dp))
                Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
            Spacer(Modifier.height(6.dp))
            Text(value, fontSize = 19.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Row(verticalAlignment = Alignment.CenterVertically) {
                change?.let {
                    Text((if (it >= 0) "▲ " else "▼ ") + Fmt.bn(Math.abs(Math.round(it))) + "%  ", style = MaterialTheme.typography.labelSmall, color = if (it >= 0) Brand else Danger, fontWeight = FontWeight.Bold)
                }
                sub?.let { Text(it, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis) }
            }
        }
    }
    val colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    if (onClick != null) Card(onClick = onClick, modifier = modifier, colors = colors, elevation = CardDefaults.cardElevation(1.dp)) { content() }
    else Card(modifier = modifier, colors = colors, elevation = CardDefaults.cardElevation(1.dp)) { content() }
}

@Composable
private fun Legend(c: Color, label: String) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(10.dp).background(c, RoundedCornerShape(3.dp)))
        Spacer(Modifier.width(4.dp))
        Text(label, style = MaterialTheme.typography.labelSmall)
    }
}

@Composable
private fun CashChart(d: Dashboard) {
    val max = (d.series.maxOfOrNull { maxOf(it.`in`, it.out) } ?: 0.0).coerceAtLeast(1.0)
    Canvas(Modifier.fillMaxWidth().height(110.dp)) {
        val n = d.series.size.coerceAtLeast(1)
        val slot = size.width / n
        val bw = slot * 0.28f
        d.series.forEachIndexed { i, s ->
            val x = i * slot + slot * 0.18f
            val hIn = (s.`in` / max * size.height * 0.95).toFloat()
            val hOut = (s.out / max * size.height * 0.95).toFloat()
            drawRoundRect(Brand, Offset(x, size.height - hIn), Size(bw, hIn), CornerRadius(6f, 6f))
            drawRoundRect(Red, Offset(x + bw + 4f, size.height - hOut), Size(bw, hOut), CornerRadius(6f, 6f))
        }
    }
    Row(Modifier.fillMaxWidth()) {
        d.series.forEach { s -> Text(Fmt.bn(s.date.takeLast(2)), style = MaterialTheme.typography.labelSmall, modifier = Modifier.weight(1f), color = MaterialTheme.colorScheme.onSurfaceVariant) }
    }
}
