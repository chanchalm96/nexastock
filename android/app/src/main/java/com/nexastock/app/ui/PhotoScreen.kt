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
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Box
import androidx.compose.material.icons.filled.PhotoCamera
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material3.Checkbox
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.FileProvider
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import kotlinx.serialization.json.putJsonArray
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.UUID

// খাতার ছবির একটা লাইন: AI-র পড়া লেখা, কাছের প্রোডাক্ট, মালিক যা বাছল
data class PhotoCand(val id: String, val name: String, val score: Double?)
data class PhotoRow(
    val key: String = UUID.randomUUID().toString(),
    val text: String,
    val raw: String?,
    val include: Boolean = true,
    val qty: String,
    val amount: String,
    val cands: List<PhotoCand>,
    val productId: String?,
    val via: String,
    val touched: Boolean = false,
)

// কাছাকাছি কয়েকটা প্রায় সমান মিললে আগে থেকে বাছি না (ওয়েবের মতো)
private fun firstPick(cands: List<PhotoCand>, via: String): String? {
    val a = cands.firstOrNull() ?: return null
    if (via == "alias" || via == "ai") return a.id
    val sa = a.score ?: 0.0
    if (sa < 0.75) return null
    val b = cands.getOrNull(1)
    if (b != null && sa - (b.score ?: 0.0) < 0.04) return null
    return a.id
}

// ছবি ফোনেই ছোট করা (১৮০০px, JPEG): নেট খরচ আর সময় কম
fun shrinkPhoto(ctx: Context, uri: Uri, max: Int = 1800): String {
    val bmp: Bitmap = if (Build.VERSION.SDK_INT >= 28) {
        ImageDecoder.decodeBitmap(ImageDecoder.createSource(ctx.contentResolver, uri)) { dec, info, _ ->
            val w = info.size.width; val h = info.size.height
            val sc = minOf(1.0, max.toDouble() / maxOf(w, h))
            dec.setTargetSize(maxOf(1, (w * sc).toInt()), maxOf(1, (h * sc).toInt()))
            dec.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        }
    } else {
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        ctx.contentResolver.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, o) }
        var sample = 1
        while (maxOf(o.outWidth, o.outHeight) / (sample * 2) >= max) sample *= 2
        val b = ctx.contentResolver.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = sample }) } ?: error("ছবিটা খোলা গেল না")
        val sc = minOf(1.0, max.toDouble() / maxOf(b.width, b.height))
        if (sc < 1.0) Bitmap.createScaledBitmap(b, (b.width * sc).toInt(), (b.height * sc).toInt(), true) else b
    }
    val out = ByteArrayOutputStream()
    bmp.compress(Bitmap.CompressFormat.JPEG, 85, out)
    return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
}

@Composable
fun PhotoScreen(repo: Repo, nav: NavHostController, kind: String) {
    val buy = kind == "purchase"
    val ctx = LocalContext.current
    val me by repo.me.collectAsState()
    val products by repo.products.collectAsState(initial = emptyList())
    val byId = remember(products) { products.associateBy { it.e.id } }
    val scope = rememberCoroutineScope()
    var rows by remember { mutableStateOf<List<PhotoRow>>(emptyList()) }
    var shots by remember { mutableStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var waited by remember { mutableStateOf(0) }
    var error by remember { mutableStateOf<String?>(null) }
    var note by remember { mutableStateOf<String?>(null) }
    var date by remember { mutableStateOf<String?>(null) }
    var chooseFor by remember { mutableStateOf<String?>(null) }
    var askReplace by remember { mutableStateOf(false) }
    val canBackdate = me?.can("viewCost") == true

    fun learn(pairs: List<Pair<String, String>>) {
        if (pairs.isEmpty()) return
        scope.launch {
            repo.op("saveAliases", buildJsonObject { putJsonArray("pairs") { pairs.forEach { (t, id) -> addJsonObject { put("text", t); put("productId", id) } } } }, JsonElement.serializer())
        }
    }

    // একটা ছবি পড়া: সার্ভার কাজের নম্বর দেয়, তারপর আড়াই সেকেন্ড পর পর খোঁজ (৩ মিনিট পর্যন্ত)
    fun read(uri: Uri) {
        if (busy) return
        busy = true; error = null; note = null; waited = 0
        val existing = rows
        scope.launch {
            try {
                val img = withContext(Dispatchers.Default) { shrinkPhoto(ctx, uri) }
                shots += 1
                val body = buildJsonObject {
                    put("image", img); put("mime", "image/jpeg"); put("kind", kind)
                    putJsonArray("prev") { existing.takeLast(6).forEach { r -> addJsonObject { put("text", r.text); put("amount", Fmt.parseMoney(r.amount)) } } }
                }
                val start = repo.api.postJson("/api/photo-sales", body.toString(), JsonObject.serializer())
                val job = when (start) {
                    is Out.Ok -> start.data["job"]?.jsonPrimitive?.contentOrNull
                    is Out.Fail -> { error = start.message; null }
                    else -> { error = errText(start); null }
                } ?: return@launch
                val until = System.currentTimeMillis() + 180_000
                var misses = 0
                var done: JsonObject? = null
                while (System.currentTimeMillis() < until) {
                    kotlinx.coroutines.delay(2500)
                    val st = repo.api.get("/api/photo-sales?job=" + Uri.encode(job), JsonObject.serializer())
                    if (st !is Out.Ok) {
                        if (st is Out.Offline && ++misses < 6) continue
                        error = errText(st); return@launch
                    }
                    misses = 0
                    when (st.data["status"]?.jsonPrimitive?.contentOrNull) {
                        "working" -> waited = st.data["seconds"]?.jsonPrimitive?.doubleOrNull?.toInt() ?: (waited + 2)
                        "done" -> { done = st.data["result"]?.jsonObject; break }
                        "error" -> { error = st.data["error"]?.jsonPrimitive?.contentOrNull ?: "ছবি পড়া গেল না"; return@launch }
                        else -> { error = "ছবি পড়ার কাজটা হারিয়ে গেছে (সার্ভার নতুন করে চালু হয়েছে), আবার ছবি দিন"; return@launch }
                    }
                }
                val r = done ?: run { error = "AI অনেকক্ষণ ধরে উত্তর দিচ্ছে না, একটু পরে আবার চেষ্টা করুন"; return@launch }
                val dt = r["date"]?.jsonPrimitive?.contentOrNull
                if (dt != null && existing.isEmpty()) date = dt
                val lines = (r["lines"] as? JsonArray ?: JsonArray(emptyList())).map { el ->
                    val o = el.jsonObject
                    val cands = (o["candidates"] as? JsonArray ?: JsonArray(emptyList())).map { c -> val co = c.jsonObject; PhotoCand(co["id"]!!.jsonPrimitive.content, co["name"]?.jsonPrimitive?.contentOrNull ?: "", co["score"]?.jsonPrimitive?.doubleOrNull) }
                    val via = o["via"]?.jsonPrimitive?.contentOrNull ?: "none"
                    val q = o["qty"]?.jsonPrimitive?.doubleOrNull ?: 1.0
                    PhotoRow(
                        text = o["text"]?.jsonPrimitive?.contentOrNull ?: "", raw = o["raw"]?.jsonPrimitive?.contentOrNull,
                        qty = Fmt.qty(q, false), amount = Fmt.moneyInput(o["amount"]?.jsonPrimitive?.longOrNull ?: 0),
                        cands = cands, productId = firstPick(cands, via), via = via,
                    )
                }
                if (existing.isNotEmpty() && lines.isEmpty()) note = "এই ছবিতে নতুন লাইন পাওয়া যায়নি (আগের ছবির লাইনই আবার এসেছে)"
                if (existing.isEmpty() && lines.isEmpty()) note = "ছবিতে কোনো লাইন পড়া গেল না। আলো ভালো রেখে পাতা সোজা করে আবার তুলুন।"
                rows = existing + lines
            } catch (e: Exception) {
                error = "ছবিটা খোলা গেল না"
            } finally {
                busy = false
            }
        }
    }

    val shotFile = remember { File(ctx.cacheDir, "photos").apply { mkdirs() }.let { File(it, "page.jpg") } }
    val shotUri = remember { runCatching { FileProvider.getUriForFile(ctx, ctx.packageName + ".files", shotFile) }.getOrNull() }
    val camera = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok -> if (ok && shotUri != null) read(shotUri) }
    val gallery = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri -> if (uri != null) read(uri) }

    val chosen = rows.filter { it.include && it.productId != null && byId[it.productId] != null && Fmt.parseQty(it.qty) > 0 }
    val missing = rows.count { it.include && it.productId == null }
    val total = chosen.sumOf { Fmt.parseMoney(it.amount) }

    fun toDraft(replace: Boolean) {
        val key = if (buy) "pdraft:new" else "draft:new"
        if (!replace) {
            val has = if (buy) repo.loadText(key)?.let { runCatching { json.decodeFromString(PDraft.serializer(), it) }.getOrNull() }?.lines?.isNotEmpty() == true
            else DraftStore.load(repo, key)?.lines?.isNotEmpty() == true
            if (has) { askReplace = true; return }
        }
        learn(chosen.map { it.text to it.productId!! })
        // একই প্রোডাক্ট কয়েকবার থাকলে এক লাইনে যোগ
        val merged = LinkedHashMap<String, Pair<Double, Long>>()
        chosen.forEach { r -> val cur = merged[r.productId!!] ?: (0.0 to 0L); merged[r.productId] = (cur.first + Fmt.parseQty(r.qty)) to (cur.second + Fmt.parseMoney(r.amount)) }
        val dt = if (canBackdate) date?.takeIf { it <= todayDhaka() } else null
        if (buy) {
            val lines = merged.mapNotNull { (id, qa) ->
                val p = byId[id] ?: return@mapNotNull null
                val price = if (qa.second > 0) Math.round(qa.second / qa.first) else (p.e.purchasePrice ?: 0)
                PLine(productId = id, name = p.e.name, unit = p.e.unit, qty = Fmt.qty(qa.first, false), price = Fmt.moneyInput(price), salePrice = Fmt.moneyInput(p.e.salePrice))
            }
            repo.saveText(key, json.encodeToString(PDraft.serializer(), PDraft(date = dt, lines = lines, note = "খাতার ছবি থেকে")))
        } else {
            val base = Draft()
            val lines = merged.mapNotNull { (id, qa) ->
                val p = byId[id] ?: return@mapNotNull null
                val l0 = base.lineFor(p).copy(qty = Fmt.qty(qa.first, false))
                if (qa.second <= 0) return@mapNotNull l0.withAuto()
                val unit = Math.round(qa.second / qa.first)
                val diff = Math.round(unit * qa.first) - qa.second
                l0.copy(price = Fmt.moneyInput(unit), disc = if (diff > 0) Fmt.moneyInput(diff) else "", discTouched = true)
            }
            DraftStore.save(repo, key, base.copy(date = dt, lines = lines, note = "খাতার ছবি থেকে"))
        }
        val target = if (buy) "purchase/new" else "sale"
        nav.popBackStack()
        if (nav.currentDestination?.route != target) { if (buy) nav.go(target) else nav.tab(target) }
    }

    val cf = chooseFor
    if (cf != null) {
        val row = rows.firstOrNull { it.key == cf }
        if (row == null) { chooseFor = null; return }
        ChooseProduct(products, row, seeCost = me?.seeCost == true, onCancel = { chooseFor = null }) { id ->
            rows = rows.map { if (it.key == cf) it.copy(productId = id, touched = true, include = true) else it }
            if (id != null) learn(listOf(row.text to id))
            chooseFor = null
        }
        return
    }

    Column(Modifier.fillMaxSize().imePadding()) {
        Top(if (buy) "খাতার ছবি থেকে কেনা" else "খাতার ছবি থেকে বিক্রি", nav) {
            if (rows.isNotEmpty() && !busy) TextButton(onClick = { rows = emptyList(); shots = 0; date = null; note = null; error = null }) { Text("নতুন পাতা") }
        }
        LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            item {
                Text(
                    if (buy) "কেনার খাতা বা সাপ্লায়ারের মেমোর ছবি তুলুন। AI লাইন পড়ে প্রোডাক্ট মেলাবে, আপনি দেখে ঠিক করে কেনার পাতায় নেবেন। কিছুই নিজে থেকে সেভ হয় না।"
                    else "খাতার পাতার ছবি তুলুন। AI লাইন পড়ে প্রোডাক্ট মেলাবে, আপনি দেখে ঠিক করে বিক্রির পাতায় নেবেন। কিছুই নিজে থেকে সেভ হয় না।",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = { if (shotUri != null) runCatching { camera.launch(shotUri) }.onFailure { error = "ক্যামেরা খোলা গেল না" } }, enabled = !busy, modifier = Modifier.weight(1f).height(52.dp)) {
                        Icon(Icons.Filled.PhotoCamera, null); Text(if (rows.isEmpty()) "  ছবি তুলুন" else "  আরেকটা ছবি")
                    }
                    OutlinedButton(onClick = { runCatching { gallery.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }.onFailure { error = "গ্যালারি খোলা গেল না" } }, enabled = !busy, modifier = Modifier.weight(1f).height(52.dp)) {
                        Icon(Icons.Filled.PhotoLibrary, null); Text("  গ্যালারি থেকে")
                    }
                }
                if (rows.isNotEmpty()) Text("একই পাতার পরের অংশের ছবি দিলে লাইনগুলো নিচে যোগ হবে।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(top = 4.dp))
            }
            if (busy) item {
                Section {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        CircularProgressIndicator(Modifier.size(22.dp), strokeWidth = 2.dp)
                        Text("  AI ছবি পড়ছে" + (if (waited > 0) " · ${bn(waited)} সেকেন্ড" else "") + "…", fontWeight = FontWeight.SemiBold)
                    }
                    Text("সাধারণত ২০-৬০ সেকেন্ড লাগে। এই পাতা খোলা রাখুন।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            error?.let { item { Text(it, color = MaterialTheme.colorScheme.error) } }
            note?.let { item { Text(it, color = Warn) } }
            if (rows.isNotEmpty()) item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("${bn(rows.size)}টা লাইন" + (if (shots > 1) " · ${bn(shots)}টা ছবি" else ""), fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                    if (date != null) Text("খাতার তারিখ: " + Fmt.date(date!!), style = MaterialTheme.typography.bodySmall)
                }
                if (missing > 0) Text("${bn(missing)}টা লাইনে প্রোডাক্ট বাছা বাকি। বাছুন বা টিক তুলে দিন।", color = Warn, style = MaterialTheme.typography.bodySmall)
            }
            itemsIndexed(rows, key = { _, r -> r.key }) { i, r ->
                val p = r.productId?.let { byId[it] }
                Section {
                    Row(verticalAlignment = Alignment.Top) {
                        Checkbox(r.include, { v -> rows = rows.map { if (it.key == r.key) it.copy(include = v) else it } })
                        Column(Modifier.weight(1f).padding(top = 10.dp)) {
                            Text("${bn(i + 1)}. ${r.text}", fontWeight = FontWeight.SemiBold)
                            if (!r.raw.isNullOrBlank() && r.raw != r.text) Text("খাতায়: ${r.raw}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    if (r.include) {
                        Surface(color = if (p == null) Warn.copy(alpha = 0.12f) else MaterialTheme.colorScheme.primary.copy(alpha = 0.08f), shape = MaterialTheme.shapes.small, modifier = Modifier.fillMaxWidth().clickable { chooseFor = r.key }) {
                            Column(Modifier.padding(10.dp)) {
                                Text(p?.e?.name ?: "প্রোডাক্ট বাছুন", fontWeight = FontWeight.SemiBold, color = if (p == null) Warn else MaterialTheme.colorScheme.onSurface)
                                val score = r.cands.firstOrNull { it.id == r.productId }?.score
                                val badge = when {
                                    p == null -> if (r.cands.isNotEmpty()) "কয়েকটা মেলে, বেছে দিন" else "মেলেনি, প্রোডাক্ট বাছুন"
                                    r.touched -> "আপনি বেছেছেন"
                                    r.via == "alias" -> "আগে আপনি এভাবে মিলিয়েছিলেন"
                                    r.via == "ai" -> "AI বেছেছে"
                                    (score ?: 0.0) >= 0.85 -> "ভালো মিল"
                                    else -> "মিল কম, দেখে নিন"
                                } + (if (p != null && !r.touched && score != null && score > 0) " · ${bn(Math.round(score * 100).toInt())}%" else "")
                                Text(badge + " · বদলাতে চাপুন", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                        Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            MoneyField("পরিমাণ", r.qty, { v -> rows = rows.map { if (it.key == r.key) it.copy(qty = v) else it } }, Modifier.weight(0.8f))
                            MoneyField("মোট টাকা ৳", r.amount, { v -> rows = rows.map { if (it.key == r.key) it.copy(amount = v) else it } }, Modifier.weight(1.2f))
                        }
                        val q = Fmt.parseQty(r.qty); val a = Fmt.parseMoney(r.amount)
                        if (q > 0 && a > 0) Text("প্রতিটা ${tk(Math.round(a / q))}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
        if (rows.isNotEmpty()) Surface(tonalElevation = 3.dp) {
            Column(Modifier.fillMaxWidth().padding(12.dp)) {
                Text("${bn(chosen.size)}টা লাইন · মোট ${tk(total)}", style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(bottom = 6.dp))
                Button(onClick = { toDraft(false) }, enabled = !busy && chosen.isNotEmpty(), modifier = Modifier.fillMaxWidth().height(54.dp)) {
                    Text(if (buy) "কেনার পাতায় নিন" else "বিক্রির পাতায় নিন", style = MaterialTheme.typography.titleMedium)
                }
            }
        }
    }
    if (askReplace) Confirm(
        if (buy) "আগের অসম্পূর্ণ কেনা মুছবেন?" else "আগের অসম্পূর্ণ বিক্রি মুছবেন?",
        if (buy) "কেনার পাতায় একটা অসম্পূর্ণ কেনা আছে। সেটা মুছে এগুলো বসাবেন?" else "বিক্রির পাতায় একটা অসম্পূর্ণ বিক্রি আছে। সেটা মুছে এগুলো বসাবেন?",
        "মুছে বসান",
        { askReplace = false; toDraft(true) },
        { askReplace = false },
    )
}

// লাইনের প্রোডাক্ট বাছা: আগে AI-র কাছের প্রোডাক্টগুলো, তারপর পুরো তালিকায় খোঁজা
@Composable
private fun ChooseProduct(products: List<Product>, row: PhotoRow, seeCost: Boolean, onCancel: () -> Unit, onPick: (String?) -> Unit) {
    var q by remember { mutableStateOf("") }
    val byId = remember(products) { products.associateBy { it.e.id } }
    val near = row.cands.mapNotNull { c -> byId[c.id]?.let { it to c.score } }
    val results = remember(q, products) { if (q.isBlank()) emptyList() else Search.search(products.filter { it.e.active }, q, 50) }
    androidx.activity.compose.BackHandler(onBack = onCancel)
    Column(Modifier.fillMaxSize().imePadding()) {
        TopAppBar(
            title = { Text("প্রোডাক্ট বাছুন") },
            navigationIcon = { IconButton(onClick = onCancel) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "পেছনে") } },
        )
        Text("খাতায়: " + (row.raw ?: row.text), modifier = Modifier.padding(horizontal = 16.dp), style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
        OutlinedTextField(
            value = q, onValueChange = { q = it }, singleLine = true,
            label = { Text("পুরো তালিকায় খুঁজুন") }, leadingIcon = { Icon(Icons.Filled.Search, null) },
            trailingIcon = { if (q.isNotEmpty()) IconButton(onClick = { q = "" }) { Icon(Icons.Filled.Clear, "মুছুন") } },
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 4.dp),
        )
        LazyColumn(Modifier.weight(1f)) {
            if (q.isBlank()) {
                if (near.isEmpty()) item { Text("কাছাকাছি কিছু পাওয়া যায়নি, উপরে খুঁজুন", color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(16.dp)) }
                else item { Text("কাছের প্রোডাক্ট", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(start = 16.dp, top = 8.dp)) }
                items(near, key = { "n" + it.first.e.id }) { (p, sc) ->
                    Box {
                        PickRow(p, seeCost) { onPick(p.e.id) }
                        if (sc != null && sc > 0) Text("${bn(Math.round(sc * 100).toInt())}%", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary, modifier = Modifier.align(Alignment.TopEnd).padding(8.dp))
                    }
                    HorizontalDivider()
                }
                if (row.productId != null) item { TextButton(onClick = { onPick(null) }, modifier = Modifier.padding(8.dp)) { Text("বাছা প্রোডাক্ট সরান", color = Danger) } }
            } else {
                if (results.isEmpty()) item { Text("কিছু পাওয়া যায়নি", color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(16.dp)) }
                items(results, key = { "r" + it.e.id }) { p -> PickRow(p, seeCost) { onPick(p.e.id) }; HorizontalDivider() }
            }
        }
    }
}
