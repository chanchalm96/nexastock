@file:OptIn(ExperimentalMaterial3Api::class)

package com.nexastock.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.outlined.DarkMode
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.runtime.collectAsState
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.nexastock.app.data.Out
import com.nexastock.app.data.todayDhaka
import com.nexastock.app.ui.theme.Warn
import com.nexastock.core.Fmt
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

// নেট থেকে আনা কিছু: লোড হচ্ছে / ভুল / ডাটা, আর আবার আনার উপায়
class Loaded<T>(val data: T?, val error: String?, val loading: Boolean, val reload: () -> Unit)

@Composable
fun <T> loadOp(vararg keys: Any?, block: suspend () -> Out<T>): Loaded<T> {
    var data by remember { mutableStateOf<T?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(true) }
    var tick by remember { mutableIntStateOf(0) }
    LaunchedEffect(*keys, tick) {
        loading = true
        when (val r = block()) {
            is Out.Ok -> { data = r.data; error = null }
            is Out.Fail -> error = r.message
            is Out.Offline -> error = "নেট নেই। এই পাতা দেখতে নেট লাগে।"
            Out.NeedLogin -> error = "আবার লগইন করুন"
        }
        loading = false
    }
    return Loaded(data, error, loading) { tick++ }
}

@Composable
fun <T> LoadBox(l: Loaded<T>, content: @Composable (T) -> Unit) {
    val d = l.data
    when {
        d != null -> {
            l.error?.let { Text(it, color = Warn, modifier = Modifier.padding(16.dp)) }
            content(d)
        }
        l.loading -> Box(Modifier.fillMaxWidth().padding(40.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
        else -> Column(Modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(l.error ?: "", color = MaterialTheme.colorScheme.onSurfaceVariant)
            TextButton(onClick = l.reload) { Text("আবার চেষ্টা") }
        }
    }
}

@Composable
fun Top(title: String, nav: NavHostController?, actions: @Composable () -> Unit = {}) {
    TopAppBar(
        title = { Text(title, maxLines = 1) },
        navigationIcon = { if (nav != null) IconButton(onClick = { nav.popBackStack() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "পেছনে") } },
        actions = { actions() },
    )
}

// গোল রঙিন আইকন (ড্যাশবোর্ড আর মেনুতে)
@Composable
fun Bubble(icon: ImageVector, tint: Color, size: Int = 40) {
    Box(Modifier.size(size.dp).background(tint.copy(alpha = 0.14f), CircleShape), contentAlignment = Alignment.Center) {
        Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size((size * 0.55).dp))
    }
}

data class Range(val from: String, val to: String)

fun rangeFor(key: String): Range {
    val t = LocalDate.parse(todayDhaka())
    return when (key) {
        "today" -> Range(t.toString(), t.toString())
        "7" -> Range(t.minusDays(6).toString(), t.toString())
        "year" -> Range("${t.year}-01-01", t.toString())
        else -> Range(t.withDayOfMonth(1).toString(), t.toString())
    }
}

// সময় বাছাই: আজ / ৭ দিন / এই মাস / এই বছর / নিজের তারিখ
@Composable
fun RangeBar(range: Range, onChange: (Range) -> Unit) {
    var key by remember { mutableStateOf("month") }
    var pick by remember { mutableStateOf<Int?>(null) } // 0 = শুরু, 1 = শেষ
    Column(Modifier.padding(horizontal = 12.dp)) {
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf("today" to "আজ", "7" to "৭ দিন", "month" to "এই মাস", "year" to "এই বছর").forEach { (k, l) ->
                FilterChip(key == k, { key = k; onChange(rangeFor(k)) }, { Text(l) })
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            OutlinedButton(onClick = { pick = 0 }) { Text(Fmt.date(range.from)) }
            Text("থেকে")
            OutlinedButton(onClick = { pick = 1 }) { Text(Fmt.date(range.to)) }
        }
    }
    pick?.let { which ->
        DatePick(if (which == 0) range.from else range.to, onDismiss = { pick = null }) { d ->
            key = "custom"
            onChange(if (which == 0) Range(d, maxOf(d, range.to)) else Range(minOf(range.from, d), d))
            pick = null
        }
    }
}

@Composable
fun DatePick(initial: String, onDismiss: () -> Unit, onPick: (String) -> Unit) {
    val init = runCatching { LocalDate.parse(initial).atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli() }.getOrNull()
    val st = rememberDatePickerState(initialSelectedDateMillis = init)
    DatePickerDialog(
        onDismissRequest = onDismiss,
        confirmButton = {
            TextButton(onClick = {
                st.selectedDateMillis?.let { ms ->
                    val d = Instant.ofEpochMilli(ms).atZone(ZoneOffset.UTC).toLocalDate().toString()
                    onPick(if (d > todayDhaka()) todayDhaka() else d)
                } ?: onDismiss()
            }) { Text("ঠিক আছে") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("বাতিল") } },
    ) { DatePicker(state = st) }
}

fun methodLabel(id: String) = when (id) {
    "cash" -> "ক্যাশ"; "bkash" -> "বিকাশ"; "nagad" -> "নগদ"; "rocket" -> "রকেট"; "card" -> "কার্ড"; "bank" -> "ব্যাংক"; "advance" -> "অগ্রিম"; else -> id
}

// ভাষা (বাংলা/English) আর আলো/অন্ধকার বদলের ছোট বোতাম, ওয়েবের মতো: লগইন পাতা আর মেনুর মাথায়
@Composable
fun PrefToggles(repo: com.nexastock.app.data.Repo, tint: Color = MaterialTheme.colorScheme.onSurface, border: Color = MaterialTheme.colorScheme.outlineVariant) {
    val lang by repo.lang.collectAsState()
    val theme by repo.theme.collectAsState()
    val darkNow = when (theme) { "dark" -> true; "system" -> androidx.compose.foundation.isSystemInDarkTheme(); else -> false }
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Box(
            Modifier.size(40.dp).border(1.dp, border, RoundedCornerShape(12.dp)).clickable { repo.setLang(if (lang == "en") "bn" else "en") },
            contentAlignment = Alignment.Center,
        ) { androidx.compose.material3.Text(if (lang == "en") "বাং" else "EN", color = tint, fontWeight = FontWeight.Bold) }
        Box(
            Modifier.size(40.dp).border(1.dp, border, RoundedCornerShape(12.dp)).clickable { repo.setTheme(if (darkNow) "light" else "dark") },
            contentAlignment = Alignment.Center,
        ) { Icon(if (darkNow) Icons.Outlined.LightMode else Icons.Outlined.DarkMode, contentDescription = if (darkNow) "আলো" else "অন্ধকার", tint = tint) }
    }
}
