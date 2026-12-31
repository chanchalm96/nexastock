@file:OptIn(ExperimentalMaterial3Api::class)

package com.nexastock.app.ui

import android.annotation.SuppressLint
import android.content.Context
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AddCircleOutline
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.DateRange
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Print
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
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
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.navigation.NavHostController
import com.nexastock.app.BuildConfig
import com.nexastock.app.data.Api
import com.nexastock.app.data.CashInfo
import com.nexastock.app.data.DayBook
import com.nexastock.app.data.DocDetail
import com.nexastock.app.data.OrderReq
import com.nexastock.app.data.Out
import com.nexastock.app.data.Party
import com.nexastock.app.data.PaymentReq
import com.nexastock.app.data.Product
import com.nexastock.app.data.QuoteReq
import com.nexastock.app.data.Repo
import com.nexastock.app.data.SaleEditable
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
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import android.net.Uri
import android.provider.OpenableColumns
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.material.icons.filled.UploadFile
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.ui.platform.LocalContext
import com.nexastock.app.data.ImportPreview
import com.nexastock.app.data.ImportRunRes
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive

private val SOURCE_NAME = mapOf("hishabpati" to "HishabPati", "loyverse" to "Loyverse", "square" to "Square", "nexastock" to "NexaStock")

// Excel/CSV থেকে প্রোডাক্ট বা কাস্টমার/সাপ্লায়ার আনা: ফাইল বাছুন, সার্ভার কলাম মিলিয়ে আগে দেখায়, তারপর ৫০০ সারি করে ইমপোর্ট
@Composable
fun ImportScreen(repo: Repo, nav: NavHostController, kind: String) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val products = kind != "parties"
    var fileName by remember { mutableStateOf<String?>(null) }
    var data by remember { mutableStateOf<String?>(null) }
    var pv by remember { mutableStateOf<ImportPreview?>(null) }
    var map by remember { mutableStateOf<List<String>>(emptyList()) }
    var defType by remember { mutableStateOf("customer") }
    var busy by remember { mutableStateOf(false) }
    var progress by remember { mutableStateOf<String?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var result by remember { mutableStateOf<String?>(null) }

    fun body(extra: kotlinx.serialization.json.JsonObjectBuilder.() -> Unit) = buildJsonObject {
        put("kind", kind); put("fileName", fileName ?: "file.xlsx"); put("data", data ?: "")
        if (map.isNotEmpty()) put("map", JsonArray(map.map { JsonPrimitive(it) }))
        put("defType", defType)
        extra()
    }
    fun preview() {
        if (data == null) return
        busy = true; err = null
        scope.launch {
            val r = repo.op("importPreview", body { }, ImportPreview.serializer())
            busy = false
            if (r is Out.Ok) { pv = r.data; map = r.data.map } else { err = errText(r); if (pv == null) { fileName = null; data = null } }
        }
    }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        err = null; result = null; pv = null; map = emptyList()
        scope.launch {
            val got = withContext(Dispatchers.IO) {
                runCatching {
                    val name = ctx.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c -> if (c.moveToFirst()) c.getString(0) else null } ?: "file.xlsx"
                    val bytes = ctx.contentResolver.openInputStream(uri)!!.use { it.readBytes() }
                    name to bytes
                }.getOrNull()
            }
            when {
                got == null -> err = "ফাইল পড়া যায়নি। Excel (.xlsx) বা CSV ফাইল দিন।"
                got.second.size > 10_000_000 -> err = "ফাইলটা অনেক বড়, ছোট ফাইল দিন"
                !got.first.lowercase().let { it.endsWith(".xlsx") || it.endsWith(".csv") } -> err = "শুধু Excel (.xlsx) বা CSV ফাইল চলে। পুরোনো .xls হলে Excel-এ খুলে .xlsx হিসেবে সেভ করে দিন।"
                else -> { fileName = got.first; data = Base64.encodeToString(got.second, Base64.NO_WRAP); preview() }
            }
        }
    }
    fun doImport() {
        val p = pv ?: return
        busy = true; err = null; result = null
        scope.launch {
            var offset = 0
            var created = 0; var updated = 0; var skipped = 0
            val errors = ArrayList<String>()
            while (true) {
                progress = "${bn(minOf(offset + 500, p.total))} / ${bn(p.total)} সারি..."
                val r = repo.op("importRun", body { put("offset", offset) }, ImportRunRes.serializer())
                if (r !is Out.Ok) { err = "${bn(offset)}টা সারির পর থেমে গেছে: " + errText(r); break }
                created += r.data.created; updated += r.data.updated; skipped += r.data.skipped; errors += r.data.errors
                offset = r.data.next ?: run {
                    result = (if (products) "${bn(created)}টা নতুন প্রোডাক্ট যোগ হয়েছে, ${bn(updated)}টা আপডেট হয়েছে।" else "${bn(created)}টা নতুন কাস্টমার/সাপ্লায়ার যোগ হয়েছে।") +
                        (if (skipped > 0) " ${bn(skipped)}টা সারি বাদ গেছে।" else "") +
                        (if (errors.isNotEmpty()) "\n" + errors.take(10).joinToString("\n") else "")
                    pv = null; data = null; fileName = null; map = emptyList()
                    repo.syncNow()
                    -1
                }
                if (offset < 0) break
            }
            progress = null; busy = false
        }
    }

    Column(Modifier.fillMaxSize().imePadding()) {
        Top(if (products) "Excel থেকে প্রোডাক্ট আনা" else "Excel থেকে কাস্টমার/সাপ্লায়ার আনা", nav)
        LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            item {
                Section {
                    Text("কীভাবে করবেন", fontWeight = FontWeight.SemiBold)
                    Text(
                        if (products) "HishabPati, Loyverse, Square বা অন্য সফটওয়্যার থেকে নামানো প্রোডাক্টের Excel বা CSV ফাইল দিন, কলাম নিজে থেকে মিলে যাবে। একই কোড, আর কোড না থাকলে একই নামের প্রোডাক্ট আগে থাকলে সেটা আপডেট হবে (স্টক বদলাবে না), তাই একই ফাইল আবার দিলেও দুইবার যোগ হবে না।"
                        else "HishabPati বা অন্য সফটওয়্যার থেকে কাস্টমার/সাপ্লায়ারের তালিকা Excel বা CSV-তে দিন, কলাম নিজে থেকে মিলে যাবে। আগের বাকির কলাম থাকলে সেটা খাতায় \"আগের বাকি\" হিসেবে বসবে। একই ফোন, আর ফোন না থাকলে একই নাম আগে থেকে থাকলে সেই সারি বাদ যাবে।",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
            item {
                Button(enabled = !busy, onClick = { runCatching { pick.launch(arrayOf("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "text/csv", "text/comma-separated-values", "text/plain", "application/octet-stream")) }.onFailure { err = "ফাইল বাছার জায়গা খোলা গেল না" } }, modifier = Modifier.fillMaxWidth().height(52.dp)) {
                    Icon(Icons.Filled.UploadFile, null); Text(if (fileName == null) "  ফাইল বাছুন (.xlsx বা .csv)" else "  অন্য ফাইল বাছুন")
                }
                fileName?.let { Text(it, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 4.dp)) }
            }
            if (busy && pv == null) item { Row(verticalAlignment = Alignment.CenterVertically) { CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp); Text("  ফাইল পড়া হচ্ছে…") } }
            err?.let { item { Text(it, color = MaterialTheme.colorScheme.error) } }
            result?.let { r ->
                item {
                    Surface(color = MaterialTheme.colorScheme.primaryContainer, shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(12.dp)) {
                            Text(r)
                            TextButton(onClick = { nav.go(if (products) "products" else "parties") }) { Text(if (products) "প্রোডাক্ট দেখুন" else "তালিকা দেখুন") }
                        }
                    }
                }
            }
            pv?.let { p ->
                item {
                    Section {
                        p.source?.let { s -> Text("ফাইল চেনা গেছে: ${SOURCE_NAME[s] ?: s}। কলাম নিজে থেকে মেলানো হয়েছে।", color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.bodySmall) }
                        KV("মোট সারি", bn(p.total))
                        KV(if (products) "নাম আছে এমন প্রোডাক্ট" else "ইমপোর্ট হবে", bn(p.valid), strong = true)
                        if (p.existing > 0) KV(if (products) "আগে থেকে আছে (আপডেট হবে)" else "আগে থেকে আছে (বাদ যাবে)", bn(p.existing))
                        val iss = p.issues
                        if ((iss["noName"] ?: 0) > 0) Text("${bn(iss["noName"]!!)}টা সারিতে নাম নেই, বাদ যাবে।", color = Warn, style = MaterialTheme.typography.bodySmall)
                        if ((iss["dup"] ?: 0) > 0) Text("${bn(iss["dup"]!!)}টা সারি একই কোড/নাম বা ফোনে দুইবার আছে।", color = Warn, style = MaterialTheme.typography.bodySmall)
                        if ((iss["zeroPrice"] ?: 0) > 0) Text("${bn(iss["zeroPrice"]!!)}টা প্রোডাক্টের বিক্রি দাম শূন্য।", color = Warn, style = MaterialTheme.typography.bodySmall)
                        if ((iss["walkIn"] ?: 0) > 0) Text("${bn(iss["walkIn"]!!)}টা \"Cash Sale\" ধরনের সারি বাদ যাবে।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        if (!products) Text("কাস্টমার ${bn(iss["customers"] ?: 0)} · সাপ্লায়ার ${bn(iss["suppliers"] ?: 0)} · আগের বাকি আছে ${bn(iss["withDue"] ?: 0)}", style = MaterialTheme.typography.bodySmall)
                    }
                }
                if (!products) item {
                    Text("ধরনের কলাম না থাকলে সবাই:", style = MaterialTheme.typography.bodySmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        FilterChip(defType == "customer", { if (defType != "customer") { defType = "customer"; preview() } }, { Text("কাস্টমার") })
                        FilterChip(defType == "supplier", { if (defType != "supplier") { defType = "supplier"; preview() } }, { Text("সাপ্লায়ার") })
                    }
                }
                item { Text("কোন কলাম কোন ঘরে যাবে", style = MaterialTheme.typography.titleSmall) }
                itemsIndexed(p.header) { i, h ->
                    var open by remember { mutableStateOf(false) }
                    val cur = map.getOrElse(i) { "" }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(h.ifBlank { "(নাম নেই)" }, Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Box {
                            OutlinedButton(onClick = { open = true }, enabled = !busy, modifier = Modifier.width(170.dp)) { Text(p.targets.firstOrNull { it.id == cur }?.label ?: "— বাদ দিন —", maxLines = 1, overflow = TextOverflow.Ellipsis) }
                            DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
                                p.targets.forEach { tg ->
                                    DropdownMenuItem(text = { Text(tg.label) }, onClick = {
                                        open = false
                                        // একই ঘর আরেক কলামে থাকলে সেটা সরে যায়
                                        map = map.mapIndexed { j, x -> if (j == i) tg.id else if (tg.id.isNotEmpty() && x == tg.id) "" else x }
                                        preview()
                                    })
                                }
                            }
                        }
                    }
                }
                if (p.sample.isNotEmpty()) item {
                    Section {
                        Text("প্রথম কয়েকটা", style = MaterialTheme.typography.labelLarge)
                        p.sample.forEach { row ->
                            val s = row.map { (it as? JsonPrimitive)?.contentOrNull ?: "" }
                            Text(
                                if (products) s[0] + (if (s.getOrElse(1) { "" }.isNotBlank()) " · " + s[1] else "") + (s.getOrNull(2)?.toLongOrNull()?.let { " · " + tk(it) } ?: "") + (s.getOrNull(3)?.toDoubleOrNull()?.let { " · স্টক " + qty(it) } ?: "")
                                else s[0] + (if (s.getOrElse(1) { "" }.isNotBlank()) " · " + Fmt.bn(s[1]) else "") + (s.getOrNull(2)?.toLongOrNull()?.takeIf { it > 0 }?.let { " · বাকি " + tk(it) } ?: "") + " · " + (if (s.getOrNull(3) == "supplier") "সাপ্লায়ার" else "কাস্টমার"),
                                style = MaterialTheme.typography.bodySmall, maxLines = 1, overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
        pv?.let { p ->
            Surface(tonalElevation = 3.dp) {
                Column(Modifier.fillMaxWidth().padding(12.dp)) {
                    progress?.let { Text(it, modifier = Modifier.padding(bottom = 6.dp)) }
                    val hasName = "name" in map
                    if (!hasName) Text("নামের কলাম বাছুন", color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(bottom = 6.dp))
                    Button(enabled = !busy && hasName && p.valid > 0, onClick = { doImport() }, modifier = Modifier.fillMaxWidth().height(54.dp)) {
                        Text(if (busy) "ইমপোর্ট হচ্ছে…" else "ইমপোর্ট করুন (${bn(p.valid)}টা)", style = MaterialTheme.typography.titleMedium)
                    }
                }
            }
        }
    }
}
