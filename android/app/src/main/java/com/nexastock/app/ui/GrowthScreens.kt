@file:OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class, androidx.compose.foundation.layout.ExperimentalLayoutApi::class)

package com.nexastock.app.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.outlined.Circle
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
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
import androidx.navigation.NavHostController
import com.nexastock.app.data.Out
import com.nexastock.app.data.Repo
import com.nexastock.app.data.todayDhaka
import com.nexastock.app.ui.theme.Danger
import com.nexastock.app.ui.theme.Warn
import com.nexastock.core.Fmt
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.time.temporal.ChronoUnit

// ---------- সার্ভারের উত্তরের আকার ----------
@Serializable data class ShareJ(val text: String = "", val url: String? = null, val phone: String? = null, val whatsapp: String? = null, val promiseDate: String? = null)
@Serializable data class CashCountJ(val id: String = "", val date: String = "", val method: String = "cash", val expected: Double = 0.0, val counted: Double = 0.0, val diff: Double = 0.0, val adjusted: Boolean = false, val note: String? = null, val user: String? = null)
@Serializable data class CountResJ(val expected: Double = 0.0, val counted: Double = 0.0, val diff: Double = 0.0, val adjusted: Boolean = false)
@Serializable data class RestockJ(val id: String, val name: String, val code: String? = null, val unit: String? = null, val stock: Double = 0.0, val sold30: Double = 0.0, val need: Double = 0.0, val lastPrice: Double? = null, val supplierId: String? = null, val supplierName: String? = null, val supplierPhone: String? = null)
@Serializable data class ExpiryJ(val id: String, val name: String, val code: String? = null, val stock: Double = 0.0, val expiry: String = "", val batch: String? = null)
@Serializable data class ActivityJ(val id: String, val action: String = "", val summary: String = "", val createdAt: String? = null, val user: String? = null)
@Serializable data class StepJ(val key: String, val done: Boolean = false)

// ---------- WhatsApp আর শেয়ার (ফ্রি: দোকানদারের নিজের WhatsApp থেকে যায়) ----------
// বাংলাদেশের নম্বর -> 8801XXXXXXXXX, না মিললে null (তখন WhatsApp নিজে কাকে পাঠাবেন জিজ্ঞেস করে)
fun waNumber(phone: String?): String? {
    if (phone == null) return null
    val d = phone.map { c -> if (c in '০'..'৯') '0' + (c - '০') else c }.filter { it.isDigit() }.joinToString("")
    return when {
        d.startsWith("880") && d.length == 13 -> d
        d.startsWith("01") && d.length == 11 -> "88$d"
        d.startsWith("1") && d.length == 10 -> "880$d"
        else -> null
    }
}

fun openWhatsApp(ctx: Context, phone: String?, text: String) {
    val n = waNumber(phone)
    val uri = Uri.parse("https://wa.me/${n ?: ""}?text=" + Uri.encode(text))
    try {
        ctx.startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: Exception) {
        shareText(ctx, text)
    }
}

fun shareText(ctx: Context, text: String) {
    val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
    ctx.startActivity(Intent.createChooser(send, I18n.t("শেয়ার করুন")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
}

// বিক্রির পাতায়: রসিদ WhatsApp-এ বা অন্য অ্যাপে
@Composable
fun SaleShareRow(repo: Repo, saleId: String) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf<String?>(null) }
    fun go(wa: Boolean) {
        busy = true; msg = null
        scope.launch {
            val r = repo.op("saleShare", buildJsonObject { put("id", saleId) }, ShareJ.serializer())
            busy = false
            if (r is Out.Ok) { if (wa) openWhatsApp(ctx, r.data.phone, r.data.text) else shareText(ctx, r.data.text) } else msg = errText(r)
        }
    }
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Button(onClick = { go(true) }, enabled = !busy, modifier = Modifier.weight(1f)) { Icon(Icons.AutoMirrored.Filled.Send, null); Text(" WhatsApp-এ রসিদ") }
            OutlinedButton(onClick = { go(false) }, enabled = !busy) { Icon(Icons.Filled.Share, null); Text(" শেয়ার") }
        }
        msg?.let { Text(it, color = MaterialTheme.colorScheme.error) }
    }
}

// পার্টির পাতায়: তাগাদা/হিসাব পাঠানো আর কবে দেবে তার তারিখ
@Composable
fun PartyShareBlock(repo: Repo, partyId: String, isCustomer: Boolean, hasDue: Boolean) {
    val ctx = LocalContext.current
    val me by repo.me.collectAsState()
    val scope = rememberCoroutineScope()
    val info = loadOp("share", partyId) { repo.op("partyShare", buildJsonObject { put("id", partyId) }, ShareJ.serializer()) }
    var promise by remember(info.data) { mutableStateOf(info.data?.promiseDate) }
    var pick by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf<String?>(null) }
    if (me?.can("editParties") != true) return
    val d = info.data
    Column(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.padding(top = 8.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(enabled = d != null, onClick = { d?.let { openWhatsApp(ctx, it.phone, it.text) } }, modifier = Modifier.weight(1f)) {
                Icon(Icons.AutoMirrored.Filled.Send, null)
                Text(if (isCustomer && hasDue) " তাগাদা (WhatsApp)" else " হিসাব পাঠান")
            }
            OutlinedButton(enabled = d != null, onClick = { d?.let { shareText(ctx, it.text) } }) { Icon(Icons.Filled.Share, null) }
        }
        if (isCustomer && hasDue && me?.can("collectDue") == true) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                val p = promise
                Text(
                    if (p == null) "কবে দেবে বলেছে? তারিখ দিলে সেদিন মনে করিয়ে দেবে।" else "দেবে বলেছে: ${Fmt.date(p)}",
                    style = MaterialTheme.typography.bodySmall,
                    color = if (p != null && p <= todayDhaka()) Danger else MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.weight(1f),
                )
                TextButton(onClick = { pick = true }) { Text(if (p == null) "তারিখ দিন" else "বদলান") }
                if (p != null) IconButton(onClick = {
                    scope.launch {
                        val r = repo.op("promiseSet", buildJsonObject { put("partyId", partyId); put("date", JsonNull) }, JsonElement.serializer())
                        if (r is Out.Ok) promise = null else msg = errText(r)
                    }
                }) { Icon(Icons.Filled.Close, contentDescription = "তারিখ মুছুন") }
            }
        }
        msg?.let { Text(it, color = MaterialTheme.colorScheme.error) }
    }
    if (pick) FutureDatePick(promise ?: LocalDate.parse(todayDhaka()).plusDays(3).toString(), { pick = false }) { day ->
        pick = false
        scope.launch {
            val r = repo.op("promiseSet", buildJsonObject { put("partyId", partyId); put("date", day) }, JsonElement.serializer())
            if (r is Out.Ok) promise = day else msg = errText(r)
        }
    }
}

// সামনের তারিখও বাছা যায় (DatePick আজকের পরে যেতে দেয় না)
@Composable
fun FutureDatePick(initial: String, onDismiss: () -> Unit, onPick: (String) -> Unit) {
    val init = runCatching { LocalDate.parse(initial).atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli() }.getOrNull()
    val st = rememberDatePickerState(initialSelectedDateMillis = init)
    DatePickerDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(onClick = {
                st.selectedDateMillis?.let { ms -> onPick(Instant.ofEpochMilli(ms).atZone(ZoneOffset.UTC).toLocalDate().toString()) } ?: onDismiss()
            }) { Text("ঠিক আছে") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("বাতিল") } },
    ) { DatePicker(state = st) }
}

// ---------- দিনশেষে নগদ গোনা (ক্যাশ পাতার মাথায়) ----------
@Composable
fun CashCountBlock(repo: Repo, expected: Double, onSaved: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var counted by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var adjust by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf<String?>(null) }
    var done by remember { mutableStateOf<CountResJ?>(null) }
    val c = Fmt.parseMoney(counted)
    val diff = c - Math.round(expected)
    Section {
        Text("দিনশেষে নগদ গুনে মেলান", fontWeight = FontWeight.SemiBold)
        KV("হিসাবে হাতে নগদ", tk(expected))
        MoneyField("গুনে পেলাম ৳", counted, { counted = it; done = null }, Modifier.fillMaxWidth())
        if (counted.isNotBlank()) KV(
            "পার্থক্য",
            when { diff == 0L -> "মিলেছে"; diff > 0 -> "+" + tk(diff) + " বেশি"; else -> tk(-diff) + " কম" },
            strong = true,
            color = if (diff == 0L) MaterialTheme.colorScheme.primary else Danger,
        )
        if (counted.isNotBlank() && diff != 0L) Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.clickable { adjust = !adjust }) {
            Checkbox(adjust, { adjust = it })
            Text("হিসাবের নগদ গোনা টাকার সমান করে দিন (সমন্বয় হিসেবে বসবে)", style = MaterialTheme.typography.bodySmall)
        }
        OutlinedTextField(note, { note = it.take(200) }, label = { Text("নোট (ইচ্ছা হলে)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 6.dp)) {
            Button(enabled = !busy && counted.isNotBlank(), modifier = Modifier.weight(1f), onClick = {
                busy = true; msg = null
                scope.launch {
                    val r = repo.op("cashCount", buildJsonObject { put("counted", c); put("note", note); put("adjust", adjust) }, CountResJ.serializer())
                    busy = false
                    if (r is Out.Ok) { done = r.data; counted = ""; note = ""; adjust = false; onSaved() } else msg = errText(r)
                }
            }) { Text("গোনা সেভ করুন") }
            OutlinedButton(enabled = !busy, onClick = {
                busy = true; msg = null
                scope.launch {
                    val r = repo.op("dailySummary", buildJsonObject { }, ShareJ.serializer())
                    busy = false
                    if (r is Out.Ok) openWhatsApp(ctx, null, r.data.text) else msg = errText(r)
                }
            }) { Icon(Icons.AutoMirrored.Filled.Send, null); Text(" আজকের হিসাব") }
        }
        done?.let { Text(if (it.diff == 0.0) "সেভ হয়েছে, পুরো মিলেছে।" else "সেভ হয়েছে। পার্থক্য ${tk(it.diff)}" + (if (it.adjusted) ", হিসাব ঠিক করা হয়েছে।" else "।"), color = MaterialTheme.colorScheme.primary) }
        msg?.let { Text(it, color = MaterialTheme.colorScheme.error) }
    }
}

@Composable
fun CashCountHistory(repo: Repo, tick: Int) {
    val l = loadOp("counts", tick) { repo.op("cashCounts", buildJsonObject { }, ListSerializer(CashCountJ.serializer())) }
    val list = l.data ?: return
    if (list.isEmpty()) return
    Column {
        Text("আগের গোনা", style = MaterialTheme.typography.titleSmall, modifier = Modifier.padding(vertical = 6.dp))
        list.take(10).forEach { r ->
            Row(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
                Column(Modifier.weight(1f)) {
                    Text(Fmt.date(r.date) + (r.user?.let { " · $it" } ?: ""), fontWeight = FontWeight.Medium)
                    Text("হিসাবে ${tk(r.expected)}, গুনে ${tk(r.counted)}" + (if (r.adjusted) " · ঠিক করা" else ""), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Text(if (r.diff == 0.0) "মিলেছে" else (if (r.diff > 0) "+" else "") + tk(r.diff), color = if (r.diff == 0.0) MaterialTheme.colorScheme.primary else Danger)
            }
            HorizontalDivider()
        }
    }
}

// ---------- কী কিনতে হবে ----------
@Composable
fun RestockScreen(repo: Repo, nav: NavHostController) {
    val ctx = LocalContext.current
    val me by repo.me.collectAsState()
    val l = loadOp("restock") { repo.op("restock", buildJsonObject { }, ListSerializer(RestockJ.serializer())) }
    Column(Modifier.fillMaxSize()) {
        Top("কী কিনতে হবে", nav)
        LoadBox(l) { list ->
            if (list.isEmpty()) { Empty("এখন কেনার মতো কিছু নেই। কম স্টকের সীমা সেটিংসে বা প্রোডাক্টে দেওয়া থাকলে সেই হিসাবেও দেখাবে।"); return@LoadBox }
            val groups = list.groupBy { it.supplierId ?: "" }
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                item { Text("কম স্টক, শেষ হওয়া, বা গত ৩০ দিনের বিক্রির তুলনায় কম আছে এমন মাল। কতটা আনতে হবে সেটা আনুমানিক।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                groups.forEach { (k, items) ->
                    item(key = k.ifEmpty { "none" }) {
                        Section {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text(items.first().supplierName ?: "সাপ্লায়ার জানা নেই", fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text("${bn(items.size)}টা মাল", style = MaterialTheme.typography.bodySmall)
                                }
                                if (k.isNotEmpty()) TextButton(onClick = { openWhatsApp(ctx, items.first().supplierPhone, orderText(me?.shop?.name ?: "", items)) }) {
                                    Icon(Icons.AutoMirrored.Filled.Send, null); Text(" অর্ডার পাঠান")
                                }
                            }
                            items.forEach { r ->
                                HorizontalDivider(Modifier.padding(vertical = 4.dp))
                                Row(Modifier.fillMaxWidth().clickable { nav.go("product/${r.id}") }) {
                                    Column(Modifier.weight(1f)) {
                                        Text(r.name, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        Text("স্টক ${qty(r.stock)} · ৩০ দিনে বিক্রি ${qty(r.sold30)}" + (if (me?.seeCost == true && r.lastPrice != null) " · শেষ দাম ${tk(r.lastPrice)}" else ""), style = MaterialTheme.typography.bodySmall, color = if (r.stock <= 0) Danger else MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                    Text("আনুন ${qty(r.need)} ${r.unit ?: ""}".trim(), fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.primary)
                                }
                            }
                        }
                    }
                }
                item { Spacer(Modifier.padding(12.dp)) }
            }
        }
    }
}

private fun orderText(shop: String, items: List<RestockJ>): String {
    val lines = items.mapIndexed { n, i -> "${bn(n + 1)}. ${i.name}${i.code?.let { " ($it)" } ?: ""} – ${qty(i.need)} ${i.unit ?: ""}".trim() }
    return (listOf(I18n.t("আসসালামু আলাইকুম, {0} থেকে অর্ডার:").replace("{0}", shop), "") + lines + listOf("", I18n.t("দাম আর কবে দিতে পারবেন জানাবেন। ধন্যবাদ।"))).joinToString("\n")
}

// ---------- মেয়াদ শেষ হতে যাওয়া মাল ----------
@Composable
fun ExpiryScreen(repo: Repo, nav: NavHostController) {
    var days by remember { mutableStateOf(60) }
    val l = loadOp("expiry", days) { repo.op("expiring", buildJsonObject { put("days", days) }, ListSerializer(ExpiryJ.serializer())) }
    val today = LocalDate.parse(todayDhaka())
    Column(Modifier.fillMaxSize()) {
        Top("মেয়াদ শেষের মাল", nav)
        Row(Modifier.horizontalScroll(rememberScrollState()).padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf(30, 60, 90, 180).forEach { d -> FilterChip(days == d, { days = d }, { Text("${bn(d)} দিন") }) }
        }
        LoadBox(l) { list ->
            if (list.isEmpty()) { Empty("এই সময়ের মধ্যে মেয়াদ শেষ হবে এমন মাল নেই। প্রোডাক্টে \"মেয়াদ\" ঘরে তারিখ দিলে এখানে দেখাবে।"); return@LoadBox }
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp)) {
                items(list, key = { it.id }) { r ->
                    val left = runCatching { ChronoUnit.DAYS.between(today, LocalDate.parse(r.expiry)) }.getOrDefault(0)
                    Row(Modifier.fillMaxWidth().clickable { nav.go("product/${r.id}") }.padding(vertical = 8.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text(r.name, maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.Medium)
                            Text("স্টক ${qty(r.stock)}" + (r.batch?.let { " · ব্যাচ $it" } ?: ""), style = MaterialTheme.typography.bodySmall)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text(Fmt.date(r.expiry))
                            Text(if (left < 0) "মেয়াদ শেষ" else if (left == 0L) "আজ শেষ" else "${bn(left)} দিন বাকি", style = MaterialTheme.typography.bodySmall, color = if (left <= 7) Danger else Warn)
                        }
                    }
                    HorizontalDivider()
                }
            }
        }
    }
}

// ---------- কে কী বদলাল (মালিক) ----------
@Composable
fun ActivityScreen(repo: Repo, nav: NavHostController) {
    val l = loadOp("activity") { repo.op("activity", buildJsonObject { }, ListSerializer(ActivityJ.serializer())) }
    Column(Modifier.fillMaxSize()) {
        Top("কে কী বদলাল", nav)
        LoadBox(l) { list ->
            if (list.isEmpty()) { Empty("এখনো কিছু লেখা হয়নি। বিক্রি বাতিল/এডিট, দাম বা স্টক বদল, নগদ তোলা ইত্যাদি এখানে দেখাবে।"); return@LoadBox }
            LazyColumn(Modifier.fillMaxSize().padding(horizontal = 12.dp)) {
                items(list, key = { it.id }) { r ->
                    Column(Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
                        Text(r.summary)
                        Text(isoTime(r.createdAt) + (r.user?.let { " · $it" } ?: ""), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    HorizontalDivider()
                }
            }
        }
    }
}

// ---------- নতুন দোকানের শুরুর ধাপ (মালিক, হোমে) ----------
@Composable
fun SetupCard(repo: Repo, nav: NavHostController) {
    val me by repo.me.collectAsState()
    var hidden by remember { mutableStateOf(repo.loadText("setupHidden") == "1") }
    if (me?.role != "owner" || hidden) return
    val l = loadOp("setup") { repo.op("setup", buildJsonObject { }, ListSerializer(StepJ.serializer())) }
    val steps = l.data ?: return
    if (steps.isEmpty() || steps.all { it.done }) return
    val labels = mapOf(
        "products" to ("মাল যোগ করুন (Excel দিয়েও হয়)" to "products"),
        "cash" to ("হাতে কত নগদ আছে বসান" to "cash"),
        "sale" to ("প্রথম বিক্রি করুন" to "sale"),
        "logo" to ("রসিদের জন্য দোকানের লোগো দিন" to "logo"),
        "code" to ("পাসওয়ার্ড ভুললে লাগবে, রিকভারি কোড বানান" to "account"),
    )
    Section {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("শুরু করার ধাপ", fontWeight = FontWeight.SemiBold)
                Text("${bn(steps.count { it.done })}/${bn(steps.size)} হয়েছে", style = MaterialTheme.typography.bodySmall)
            }
            TextButton(onClick = { hidden = true; repo.saveText("setupHidden", "1") }) { Text("আর দেখাবেন না") }
        }
        steps.forEach { s ->
            val (label, route) = labels[s.key] ?: return@forEach
            Row(
                Modifier.fillMaxWidth().clickable(enabled = !s.done) { if (route == "sale") nav.tab("sale") else nav.go(route) }.padding(vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(if (s.done) Icons.Filled.CheckCircle else Icons.Outlined.Circle, null, tint = if (s.done) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outline, modifier = Modifier.size(20.dp))
                Spacer(Modifier.size(10.dp))
                Text(label, color = if (s.done) MaterialTheme.colorScheme.onSurfaceVariant else Color.Unspecified)
            }
        }
    }
}

// ---------- অ্যাপ লক ----------
@Composable
fun LockScreen(onUnlock: () -> Unit) {
    androidx.compose.foundation.layout.Box(Modifier.fillMaxSize().padding(32.dp), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Icon(Icons.Filled.Lock, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(56.dp))
            Text("NexaStock লক করা", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
            Text("ফোনের আঙুলের ছাপ, PIN বা প্যাটার্ন দিয়ে খুলুন", color = MaterialTheme.colorScheme.onSurfaceVariant)
            Button(onClick = onUnlock) { Text("খুলুন") }
        }
    }
}

// আরও পাতায়: অ্যাপ লক চালু/বন্ধ
@Composable
fun AppLockRow(repo: Repo) {
    val ctx = LocalContext.current
    var on by remember { mutableStateOf(repo.loadText("appLock") == "1") }
    var msg by remember { mutableStateOf<String?>(null) }
    Section {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("অ্যাপ লক", fontWeight = FontWeight.SemiBold)
                Text("অ্যাপ খুলতে ফোনের নিজের লক (আঙুলের ছাপ/PIN) লাগবে, যাতে অন্য কেউ হিসাব দেখতে না পারে", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            androidx.compose.material3.Switch(on, { v ->
                if (v && !com.nexastock.app.MainActivity.deviceSecure(ctx)) { msg = "আগে ফোনের সেটিংসে স্ক্রিন লক (PIN/প্যাটার্ন/আঙুলের ছাপ) চালু করুন"; return@Switch }
                on = v; msg = null
                repo.saveText("appLock", if (v) "1" else null)
            })
        }
        msg?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
    }
}
