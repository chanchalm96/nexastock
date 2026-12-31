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
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.util.Base64
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Column
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import com.nexastock.app.data.AccountJ
import com.nexastock.app.data.CatJ
import com.nexastock.app.data.ExistingJ
import com.nexastock.app.data.FieldFull
import com.nexastock.app.data.Member
import com.nexastock.app.data.ProductSetup
import com.nexastock.app.data.RecoveryJ
import com.nexastock.app.data.SubInfo
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.add
import java.io.ByteArrayOutputStream

private val ROLES = listOf("staff" to "কর্মচারী", "manager" to "ম্যানেজার", "owner" to "মালিক")
private fun roleLabel(r: String) = ROLES.firstOrNull { it.first == r }?.second ?: r

@Composable
internal fun PassField(label: String, value: String, onChange: (String) -> Unit, modifier: Modifier = Modifier) {
    var show by remember { mutableStateOf(false) }
    OutlinedTextField(
        value, { onChange(it.take(100)) }, label = { Text(label) }, singleLine = true,
        visualTransformation = if (show) VisualTransformation.None else PasswordVisualTransformation(),
        trailingIcon = { IconButton(onClick = { show = !show }) { Icon(if (show) Icons.Filled.VisibilityOff else Icons.Filled.Visibility, if (show) "লুকান" else "দেখুন") } },
        modifier = modifier.fillMaxWidth(),
    )
}

// ---------------- ইউজার (মালিক/ম্যানেজার) ----------------
@Composable
fun UsersScreen(repo: Repo, nav: NavHostController) {
    val me by repo.me.collectAsState()
    val scope = rememberCoroutineScope()
    val l = loadOp("members") { repo.op("members", buildJsonObject { }, ListSerializer(Member.serializer())) }
    var adding by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var pass by remember { mutableStateOf("") }
    var role by remember { mutableStateOf("staff") }
    var msg by remember { mutableStateOf<String?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var passFor by remember { mutableStateOf<String?>(null) }
    var newPass by remember { mutableStateOf("") }
    fun run(op: String, body: JsonObject, ok: String, after: () -> Unit = {}) {
        busy = true; err = null; msg = null
        scope.launch {
            val r = repo.op(op, body, JsonElement.serializer())
            busy = false
            if (r is Out.Ok) { msg = ok; after(); l.reload() } else err = errText(r)
        }
    }
    Column(Modifier.fillMaxSize().imePadding()) {
        Top("ইউজার", nav) { if (!adding) TextButton(onClick = { adding = true; msg = null }) { Icon(Icons.Filled.Add, null); Text(" নতুন ইউজার") } }
        LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item { Text("দোকানে কে কে কাজ করবে। মালিক সব পারে, ম্যানেজার কেনা-রিপোর্ট-সেটিংস পারে, কর্মচারী বিক্রি আর বাকি আদায় করে।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            if (adding) item {
                Section {
                    Text("নতুন ইউজার", fontWeight = FontWeight.SemiBold)
                    OutlinedTextField(name, { name = it.take(80) }, label = { Text("নাম") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(phone, { phone = it.take(20) }, label = { Text("মোবাইল নম্বর") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), modifier = Modifier.fillMaxWidth())
                    PassField("পাসওয়ার্ড (অন্তত ৬ অক্ষর)", pass, { pass = it })
                    Text("এই নম্বরে আগে থেকে NexaStock অ্যাকাউন্ট থাকলে পাসওয়ার্ড লাগবে না, সে নিজের পাসওয়ার্ডেই ঢুকবে।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Row(Modifier.horizontalScroll(rememberScrollState()).padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        ROLES.filter { me?.role == "owner" || it.first != "owner" }.forEach { (k, lab) -> FilterChip(role == k, { role = k }, { Text(lab) }) }
                    }
                    Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { adding = false }, modifier = Modifier.weight(1f)) { Text("বাতিল") }
                        Button(enabled = !busy, onClick = {
                            if (name.isBlank() || phone.isBlank()) { err = "নাম আর মোবাইল নম্বর দিন"; return@Button }
                            run("memberAdd", buildJsonObject { put("name", name.trim()); put("phone", phone.trim()); put("password", pass); put("role", role) }, "ইউজার যোগ হয়েছে") {
                                adding = false; name = ""; phone = ""; pass = ""; role = "staff"
                            }
                        }, modifier = Modifier.weight(1f)) { Text("যোগ করুন") }
                    }
                }
            }
            msg?.let { item { Text(it, color = MaterialTheme.colorScheme.primary) } }
            err?.let { item { Text(it, color = MaterialTheme.colorScheme.error) } }
            item {
                LoadBox(l) { list ->
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        list.forEach { u ->
                            val self = u.userId == me?.user?.id
                            Section {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Column(Modifier.weight(1f)) {
                                        Text(u.name + if (self) " (আপনি)" else "", fontWeight = FontWeight.SemiBold)
                                        Text(Fmt.bn(u.phone) + " · " + roleLabel(u.role) + if (!u.active) " · বন্ধ" else "", style = MaterialTheme.typography.bodySmall, color = if (u.active) MaterialTheme.colorScheme.onSurfaceVariant else Danger)
                                    }
                                    if (!self && u.role != "owner") Switch(u.active, { v -> run("memberUpdate", buildJsonObject { put("userId", u.userId); put("active", v) }, if (v) "চালু করা হয়েছে" else "বন্ধ করা হয়েছে") }, enabled = !busy)
                                }
                                if (!self && (u.role != "owner" || me?.role == "owner")) {
                                    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                        ROLES.filter { me?.role == "owner" || it.first != "owner" }.forEach { (k, lab) ->
                                            FilterChip(u.role == k, { if (u.role != k && !busy) run("memberUpdate", buildJsonObject { put("userId", u.userId); put("role", k) }, "রোল বদলানো হয়েছে") }, { Text(lab) })
                                        }
                                    }
                                    if (passFor == u.userId) {
                                        PassField("নতুন পাসওয়ার্ড", newPass, { newPass = it })
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            OutlinedButton(onClick = { passFor = null; newPass = "" }, modifier = Modifier.weight(1f)) { Text("বাতিল") }
                                            Button(enabled = !busy && newPass.length >= 6, onClick = { run("memberPassword", buildJsonObject { put("userId", u.userId); put("password", newPass) }, "পাসওয়ার্ড বদলানো হয়েছে, তার আগের সব লগইন বন্ধ") { passFor = null; newPass = "" } }, modifier = Modifier.weight(1f)) { Text("সেভ") }
                                        }
                                    } else TextButton(onClick = { passFor = u.userId; newPass = "" }) { Text("পাসওয়ার্ড বদলে দিন") }
                                }
                            }
                        }
                    }
                }
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}

// ---------------- আমার অ্যাকাউন্ট ----------------
@Composable
fun AccountScreen(repo: Repo, nav: NavHostController) {
    val me by repo.me.collectAsState()
    val scope = rememberCoroutineScope()
    val acc = loadOp("account") { repo.op("account", buildJsonObject { }, AccountJ.serializer()) }
    var cur by remember { mutableStateOf("") }
    var next by remember { mutableStateOf("") }
    var again by remember { mutableStateOf("") }
    var pw by remember { mutableStateOf("") }
    var code by remember { mutableStateOf<String?>(null) }
    var msg by remember { mutableStateOf<String?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().imePadding()) {
        Top("আমার অ্যাকাউন্ট", nav)
        LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item {
                Section {
                    KV("নাম", me?.user?.name ?: "")
                    KV("মোবাইল", Fmt.bn(me?.user?.phone ?: ""))
                    KV("দোকান", me?.shop?.name ?: "")
                    KV("রোল", me?.roleLabel ?: "")
                }
            }
            item { Text("পাসওয়ার্ড বদলান", style = MaterialTheme.typography.titleSmall) }
            item {
                Section {
                    PassField("এখনকার পাসওয়ার্ড", cur, { cur = it })
                    PassField("নতুন পাসওয়ার্ড (অন্তত ৬ অক্ষর)", next, { next = it })
                    PassField("নতুন পাসওয়ার্ড আবার", again, { again = it })
                    Button(enabled = !busy, modifier = Modifier.fillMaxWidth().padding(top = 6.dp), onClick = {
                        err = null; msg = null
                        if (next.length < 6) { err = "নতুন পাসওয়ার্ড অন্তত ৬ অক্ষর"; return@Button }
                        if (next != again) { err = "দুইবার লেখা নতুন পাসওয়ার্ড মেলেনি"; return@Button }
                        busy = true
                        scope.launch {
                            val r = repo.op("passwordChange", buildJsonObject { put("current", cur); put("next", next) }, JsonElement.serializer())
                            busy = false
                            if (r is Out.Ok) { msg = "পাসওয়ার্ড বদলানো হয়েছে। অন্য ফোন/কম্পিউটারের লগইন বন্ধ হয়েছে।"; cur = ""; next = ""; again = "" } else err = errText(r)
                        }
                    }) { Text("পাসওয়ার্ড বদলান") }
                }
            }
            item { Text("রিকভারি কোড", style = MaterialTheme.typography.titleSmall) }
            item {
                Section {
                    Text("পাসওয়ার্ড ভুলে গেলে এই কোড দিয়ে nexastock.com/forgot থেকে নতুন পাসওয়ার্ড দেওয়া যায়। কোড একবারই দেখানো হয়, লিখে নিরাপদ জায়গায় রাখুন।", style = MaterialTheme.typography.bodySmall)
                    acc.data?.let { a -> Text(if (a.hasRecovery) "আপনার একটা রিকভারি কোড আছে। নতুন বানালে আগেরটা আর চলবে না।" else "এখনো রিকভারি কোড বানানো হয়নি।", color = if (a.hasRecovery) MaterialTheme.colorScheme.primary else Warn, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 4.dp)) }
                    code?.let { c ->
                        Surface(color = MaterialTheme.colorScheme.primaryContainer, shape = MaterialTheme.shapes.medium, modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                            Column(Modifier.padding(12.dp)) {
                                Text("আপনার রিকভারি কোড", style = MaterialTheme.typography.labelMedium)
                                Text(c, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                                Text("এখনই লিখে রাখুন, পরে আর দেখা যাবে না।", style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                    PassField("এখনকার পাসওয়ার্ড", pw, { pw = it })
                    Button(enabled = !busy && pw.isNotEmpty(), modifier = Modifier.fillMaxWidth().padding(top = 6.dp), onClick = {
                        err = null; msg = null; busy = true
                        scope.launch {
                            val r = repo.op("recoveryCreate", buildJsonObject { put("password", pw) }, RecoveryJ.serializer())
                            busy = false
                            if (r is Out.Ok) { code = r.data.code; pw = ""; acc.reload() } else err = errText(r)
                        }
                    }) { Text("নতুন রিকভারি কোড বানান") }
                }
            }
            msg?.let { item { Text(it, color = MaterialTheme.colorScheme.primary) } }
            err?.let { item { Text(it, color = MaterialTheme.colorScheme.error) } }
            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}

// ---------------- সাবস্ক্রিপশন ----------------
@Composable
fun SubscriptionScreen(repo: Repo, nav: NavHostController) {
    val ctx = LocalContext.current
    val l = loadOp("subscription") { repo.op("subscription", buildJsonObject { }, SubInfo.serializer()) }
    Column(Modifier.fillMaxSize()) {
        Top("সাবস্ক্রিপশন", nav)
        LoadBox(l) { s ->
            LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    Section {
                        Text(when (s.status) { "trial" -> "ফ্রি ট্রায়াল চলছে"; "active" -> "চালু আছে"; "grace" -> "মেয়াদ শেষ (কয়েকদিন সময় আছে)"; else -> "মেয়াদ শেষ" }, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = when (s.status) { "active", "trial" -> MaterialTheme.colorScheme.primary; "grace" -> Warn; else -> Danger })
                        KV("প্যাকেজ", s.plan ?: "ফ্রি ট্রায়াল")
                        KV("চালু ইউজার", bn(s.users))
                        s.endsAt?.let { KV("মেয়াদ", Fmt.date(it) + " পর্যন্ত" + if (s.daysLeft > 0) " (আর ${bn(s.daysLeft)} দিন)" else "") }
                        if (s.status == "expired") Text("আগের সব হিসাব দেখা যাবে, কিন্তু নতুন বিক্রি-কেনা লেখা যাবে না।", color = Danger, style = MaterialTheme.typography.bodySmall)
                    }
                }
                item { Text("প্যাকেজ", style = MaterialTheme.typography.titleSmall) }
                items(s.plans, key = { it.id }) { p ->
                    Section {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(p.label, fontWeight = FontWeight.SemiBold)
                                Text("সর্বোচ্চ ${bn(p.maxUsers)} জন ইউজার, সব ফিচার", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Text(tk(p.monthly) + "/মাস", fontWeight = FontWeight.Bold)
                        }
                    }
                }
                item {
                    Text("নতুন দোকান প্রথম ${bn(s.trialDays)} দিন ফ্রি। প্যাকেজ নিতে বা মেয়াদ বাড়াতে আমাদের সাথে যোগাযোগ করুন।", style = MaterialTheme.typography.bodySmall)
                    s.support?.let { ph -> OutlinedButton(onClick = { runCatching { ctx.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$ph"))) } }, modifier = Modifier.fillMaxWidth().padding(top = 6.dp)) { Text("ফোন করুন: " + Fmt.bn(ph)) } }
                }
                item { Text("পেমেন্টের ইতিহাস", style = MaterialTheme.typography.titleSmall) }
                if (s.payments.isEmpty()) item { Text("এখনো কোনো পেমেন্ট নেই।", color = MaterialTheme.colorScheme.onSurfaceVariant) }
                items(s.payments, key = { it.id }) { p -> Section { KV(p.plan + " · ${bn(p.months)} মাস", tk(p.amount), strong = true); Text(Fmt.date(p.paidUntil) + " পর্যন্ত", style = MaterialTheme.typography.bodySmall) } }
                item { Spacer(Modifier.height(16.dp)) }
            }
        }
    }
}

// ---------------- সাপোর্ট ----------------
@Composable
fun SupportScreen(nav: NavHostController) {
    val ctx = LocalContext.current
    Column(Modifier.fillMaxSize().padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Top("সাপোর্ট", null)
        Text("কোনো সমস্যা হলে বা কিছু জানতে চাইলে যোগাযোগ করুন।")
        Button(onClick = { runCatching { ctx.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:01719854500"))) } }, modifier = Modifier.fillMaxWidth().height(52.dp)) { Text("ফোন: ০১৭১৯৮৫৪৫০০") }
        OutlinedButton(onClick = { runCatching { ctx.startActivity(Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:support@nexastock.com"))) } }, modifier = Modifier.fillMaxWidth().height(52.dp)) { Text("ইমেইল: support@nexastock.com") }
        TextButton(onClick = { nav.popBackStack() }) { Text("পেছনে") }
    }
}

// ---------------- দোকানের লোগো ----------------
private fun squareLogo(ctx: android.content.Context, uri: Uri): String {
    val src: Bitmap = if (Build.VERSION.SDK_INT >= 28) ImageDecoder.decodeBitmap(ImageDecoder.createSource(ctx.contentResolver, uri)) { dec, _, _ -> dec.allocator = ImageDecoder.ALLOCATOR_SOFTWARE }
    else ctx.contentResolver.openInputStream(uri).use { BitmapFactory.decodeStream(it) } ?: error("ছবিটা খোলা গেল না")
    val side = minOf(src.width, src.height)
    val sq = Bitmap.createBitmap(src, (src.width - side) / 2, (src.height - side) / 2, side, side)
    val small = Bitmap.createScaledBitmap(sq, minOf(300, side), minOf(300, side), true)
    var out = ByteArrayOutputStream().also { small.compress(Bitmap.CompressFormat.PNG, 100, it) }
    var mime = "image/png"
    if (out.size() > 140_000) { out = ByteArrayOutputStream().also { small.compress(Bitmap.CompressFormat.JPEG, 88, it) }; mime = "image/jpeg" }
    return "data:$mime;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
}

@Composable
fun LogoScreen(repo: Repo, nav: NavHostController) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var img by remember { mutableStateOf<Bitmap?>(null) }
    var tick by remember { mutableStateOf(0) }
    var loading by remember { mutableStateOf(true) }
    var msg by remember { mutableStateOf<String?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(tick) {
        loading = true
        val b = repo.api.bytes("/api/shop-logo?v=${System.currentTimeMillis()}")
        img = b?.let { runCatching { BitmapFactory.decodeByteArray(it, 0, it.size) }.getOrNull() }
        loading = false
    }
    fun save(data: String?) {
        busy = true; err = null; msg = null
        scope.launch {
            val r = repo.op("logoSave", buildJsonObject { if (data == null) put("data", kotlinx.serialization.json.JsonNull) else put("data", data) }, JsonElement.serializer())
            busy = false
            if (r is Out.Ok) { msg = if (data == null) "লোগো মুছে দেওয়া হয়েছে" else "লোগো সেভ হয়েছে"; tick++ } else err = errText(r)
        }
    }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) scope.launch {
            val d = runCatching { withContext(Dispatchers.Default) { squareLogo(ctx, uri) } }.getOrNull()
            if (d == null) err = "ছবিটা খোলা গেল না" else save(d)
        }
    }
    Column(Modifier.fillMaxSize().padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Top("দোকানের লোগো", nav)
        Text("এই লোগো রসিদে আর মেনুতে দোকানের ছবি হিসেবে দেখায়। ছবির মাঝের বর্গ অংশ নেওয়া হয়।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Box(Modifier.fillMaxWidth().height(180.dp), contentAlignment = Alignment.Center) {
            val b = img
            when {
                loading -> CircularProgressIndicator()
                b != null -> Image(b.asImageBitmap(), contentDescription = "লোগো", modifier = Modifier.size(160.dp))
                else -> Text("এখনো লোগো দেওয়া হয়নি", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Button(enabled = !busy, onClick = { runCatching { pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) } }, modifier = Modifier.fillMaxWidth().height(50.dp)) { Text(if (img == null) "লোগো বাছুন" else "নতুন লোগো দিন") }
        if (img != null) OutlinedButton(enabled = !busy, onClick = { save(null) }, modifier = Modifier.fillMaxWidth()) { Text("লোগো মুছুন", color = Danger) }
        msg?.let { Text(it, color = MaterialTheme.colorScheme.primary) }
        err?.let { Text(it, color = MaterialTheme.colorScheme.error) }
    }
}

// ---------------- ক্যাটাগরি আর বাড়তি ঘর ----------------
@Composable
fun CatalogSetupScreen(repo: Repo, nav: NavHostController) {
    val scope = rememberCoroutineScope()
    val setup = loadOp("setup") { repo.op("productSetup", buildJsonObject { }, ProductSetup.serializer()) }
    val fields = loadOp("fields") { repo.op("fieldsAll", buildJsonObject { }, ListSerializer(FieldFull.serializer())) }
    var cat by remember { mutableStateOf("") }
    var label by remember { mutableStateOf("") }
    var type by remember { mutableStateOf("text") }
    var options by remember { mutableStateOf("") }
    var msg by remember { mutableStateOf<String?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    fun run(op: String, body: JsonObject, ok: String, after: () -> Unit = {}) {
        busy = true; err = null; msg = null
        scope.launch {
            val r = repo.op(op, body, JsonElement.serializer())
            busy = false
            if (r is Out.Ok) { msg = ok; after(); setup.reload(); fields.reload(); repo.syncNow() } else err = errText(r)
        }
    }
    Column(Modifier.fillMaxSize().imePadding()) {
        Top("ক্যাটাগরি ও বাড়তি ঘর", nav)
        LazyColumn(Modifier.weight(1f).padding(horizontal = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item { Text("প্রোডাক্টের ক্যাটাগরি", style = MaterialTheme.typography.titleSmall) }
            item {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(cat, { cat = it.take(60) }, label = { Text("নতুন ক্যাটাগরি") }, singleLine = true, modifier = Modifier.weight(1f))
                    Button(enabled = !busy && cat.isNotBlank(), onClick = { run("categoryAdd", buildJsonObject { put("name", cat.trim()) }, "ক্যাটাগরি যোগ হয়েছে") { cat = "" } }) { Text("যোগ") }
                }
            }
            item {
                LoadBox(setup) { s ->
                    Section {
                        if (s.categories.isEmpty()) Text("কোনো ক্যাটাগরি নেই", color = MaterialTheme.colorScheme.onSurfaceVariant)
                        s.categories.forEach { c: CatJ ->
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(c.name, Modifier.weight(1f))
                                IconButton(enabled = !busy, onClick = { run("categoryDelete", buildJsonObject { put("id", c.id) }, "ক্যাটাগরি মুছে দেওয়া হয়েছে") }) { Icon(Icons.Filled.Delete, "মুছুন") }
                            }
                        }
                    }
                }
            }
            item { Text("প্রোডাক্টের বাড়তি ঘর", style = MaterialTheme.typography.titleSmall) }
            item { Text("যেমন পার্ট নম্বর, মডেল, সাইজ, রং। এগুলো প্রোডাক্টের ফর্মে আসে আর সার্চে খোঁজা যায়।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
            item {
                LoadBox(fields) { list ->
                    Section {
                        if (list.isEmpty()) Text("কোনো বাড়তি ঘর নেই", color = MaterialTheme.colorScheme.onSurfaceVariant)
                        list.forEach { f ->
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text(f.label)
                                    Text(when (f.type) { "number" -> "সংখ্যা"; "date" -> "তারিখ"; "select" -> "তালিকা: " + f.options.joinToString(", "); else -> "লেখা" }, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                IconButton(enabled = !busy, onClick = { run("fieldRemove", buildJsonObject { put("id", f.id) }, "ঘর সরানো হয়েছে") }) { Icon(Icons.Filled.Delete, "সরান") }
                            }
                        }
                    }
                }
            }
            item {
                Section {
                    Text("নতুন ঘর", fontWeight = FontWeight.SemiBold)
                    OutlinedTextField(label, { label = it.take(40) }, label = { Text("ঘরের নাম") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    Row(Modifier.horizontalScroll(rememberScrollState()).padding(top = 4.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("text" to "লেখা", "number" to "সংখ্যা", "date" to "তারিখ", "select" to "তালিকা থেকে বাছাই").forEach { (k, lab) -> FilterChip(type == k, { type = k }, { Text(lab) }) }
                    }
                    if (type == "select") OutlinedTextField(options, { options = it.take(400) }, label = { Text("বাছাইগুলো, কমা দিয়ে") }, modifier = Modifier.fillMaxWidth())
                    Button(enabled = !busy && label.isNotBlank(), modifier = Modifier.fillMaxWidth().padding(top = 6.dp), onClick = {
                        run("fieldAdd", buildJsonObject {
                            put("label", label.trim()); put("type", type); put("searchable", true)
                            if (type == "select") putJsonArray("options") { options.split(",").map { it.trim() }.filter { it.isNotEmpty() }.forEach { add(it) } }
                        }, "ঘর যোগ হয়েছে") { label = ""; options = ""; type = "text" }
                    }) { Text("ঘর যোগ করুন") }
                }
            }
            msg?.let { item { Text(it, color = MaterialTheme.colorScheme.primary) } }
            err?.let { item { Text(it, color = MaterialTheme.colorScheme.error) } }
            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}
