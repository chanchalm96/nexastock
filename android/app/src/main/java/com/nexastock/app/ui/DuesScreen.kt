@file:OptIn(ExperimentalMaterial3Api::class)

package com.nexastock.app.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.filled.UploadFile
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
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
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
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
import com.nexastock.app.data.CollectReq
import com.nexastock.app.data.LedgerResp
import com.nexastock.app.data.Out
import com.nexastock.app.data.Party
import com.nexastock.app.data.Repo
import com.nexastock.app.data.todayDhaka
import com.nexastock.app.ui.theme.Danger
import com.nexastock.app.ui.theme.Warn
import com.nexastock.core.Fmt
import com.nexastock.core.Search
import kotlinx.coroutines.launch

// বাকির খাতা: কাস্টমারের কাছে পাওনা (আর অনুমতি থাকলে সাপ্লায়ারকে দেনা)
@Composable
fun DuesScreen(repo: Repo, nav: NavHostController, allParties: Boolean = false) {
    val me by repo.me.collectAsState()
    val all by repo.parties.collectAsState(initial = emptyList())
    var q by rememberSaveable { mutableStateOf("") }
    var type by rememberSaveable { mutableStateOf("customer") }
    var onlyDue by rememberSaveable { mutableStateOf(!allParties) }
    val list = remember(all, type, onlyDue, q) {
        val base = all.filter { it.e.type == type && (!onlyDue || it.balance != 0L) }
        if (q.isBlank()) base.sortedByDescending { kotlin.math.abs(it.balance) } else Search.search(base, q, 300)
    }
    val receivable = all.filter { it.e.type == "customer" && it.balance > 0 }.sumOf { it.balance }
    val payable = all.filter { it.e.type == "supplier" && it.balance < 0 }.sumOf { -it.balance }
    val openDrawer = LocalOpenDrawer.current
    val canAdd = me?.can(if (type == "supplier") "purchase" else "editParties") == true
    androidx.compose.material3.Scaffold(
        topBar = { TopAppBar(title = { Text(if (allParties) "কাস্টমার ও সাপ্লায়ার" else "বাকির খাতা") }, navigationIcon = { IconButton(onClick = openDrawer) { Icon(Icons.Filled.Menu, "মেনু") } }, actions = { if (allParties && me?.can("purchase") == true) IconButton(onClick = { nav.go("import/parties") }) { Icon(Icons.Filled.UploadFile, "Excel থেকে আনা") } }) },
        floatingActionButton = { if (canAdd) androidx.compose.material3.ExtendedFloatingActionButton(onClick = { nav.go("party-form/$type/new") }, icon = { Icon(Icons.Filled.Add, null) }, text = { Text(if (type == "supplier") "নতুন সাপ্লায়ার" else "নতুন কাস্টমার") }) },
    ) { pad ->
    Column(Modifier.fillMaxSize().padding(pad)) {
        Row(Modifier.padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Stat("মোট পাওনা", tk(receivable), Modifier.weight(1f), color = Warn)
            if (me?.can("purchase") == true) Stat("মোট দেনা", tk(payable), Modifier.weight(1f))
        }
        Row(Modifier.padding(horizontal = 12.dp, vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(type == "customer", { type = "customer" }, { Text("কাস্টমার") })
            if (me?.can("purchase") == true) FilterChip(type == "supplier", { type = "supplier" }, { Text("সাপ্লায়ার") })
            FilterChip(onlyDue, { onlyDue = !onlyDue }, { Text("শুধু বাকি আছে") })
        }
        OutlinedTextField(
            value = q, onValueChange = { q = it }, singleLine = true, placeholder = { Text("নাম বা ফোন") },
            leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
            trailingIcon = { if (q.isNotEmpty()) IconButton(onClick = { q = "" }) { Icon(Icons.Filled.Clear, contentDescription = "মুছুন") } },
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp),
        )
        if (list.isEmpty()) Empty(if (all.isEmpty()) "তালিকা এখনো আসেনি। নেট চালু করে সিঙ্ক করুন।" else "কেউ নেই")
        LazyColumn(Modifier.fillMaxSize()) {
            items(list, key = { it.e.id }) { p ->
                Row(Modifier.fillMaxWidth().clickable { nav.go("party/${p.e.id}") }.padding(horizontal = 16.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(p.name, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(listOfNotNull(p.e.phone, p.e.category).joinToString(" · "), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    BalanceText(p.balance)
                }
                HorizontalDivider()
            }
            item { androidx.compose.foundation.layout.Spacer(Modifier.padding(40.dp)) }
        }
    }
    }
}

@Composable
fun BalanceText(b: Long) {
    when {
        b > 0 -> Column(horizontalAlignment = Alignment.End) { Text(tk(b), fontWeight = FontWeight.SemiBold, color = Warn); Text("পাওনা", style = MaterialTheme.typography.bodySmall) }
        b < 0 -> Column(horizontalAlignment = Alignment.End) { Text(tk(-b), fontWeight = FontWeight.SemiBold); Text("দেনা", style = MaterialTheme.typography.bodySmall) }
        else -> Text("০", color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

private fun kindLabel(k: String) = when (k) {
    "sale" -> "বিক্রি"
    "collection" -> "বাকি আদায়"
    "purchase" -> "কেনা"
    "supplier_payment" -> "সাপ্লায়ারকে শোধ"
    "sale_return" -> "বিক্রি ফেরত"
    "purchase_return" -> "কেনা ফেরত"
    "opening" -> "আগের বাকি"
    "adjust" -> "সমন্বয়"
    "order_advance" -> "অর্ডারের অগ্রিম"
    "advance_used" -> "অগ্রিম থেকে কাটা"
    else -> k
}

@Composable
fun PartyScreen(repo: Repo, nav: NavHostController, id: String) {
    val me by repo.me.collectAsState()
    val all by repo.parties.collectAsState(initial = emptyList())
    val out by repo.outbox.collectAsState(initial = emptyList())
    val p = all.firstOrNull { it.e.id == id }
    var ledger by remember { mutableStateOf<LedgerResp?>(null) }
    var err by remember { mutableStateOf<String?>(null) }
    var collect by remember { mutableStateOf(false) }
    val sync by repo.sync.collectAsState()
    LaunchedEffect(id, sync.lastOk) {
        when (val r = repo.ledger(id)) {
            is Out.Ok -> { ledger = r.data; err = null }
            is Out.Offline -> err = "নেট নেই, খাতার বিস্তারিত দেখা যাচ্ছে না"
            is Out.Fail -> err = r.message
            Out.NeedLogin -> err = "আবার লগইন করুন"
        }
    }
    val pending = out.filter { it.partyId == id && it.state != "done" }
    Column(Modifier.fillMaxSize()) {
        TopAppBar(
            title = { Text(p?.name ?: ledger?.party?.name ?: "") },
            navigationIcon = { IconButton(onClick = { nav.popBackStack() }) { Icon(Icons.Filled.ArrowBack, contentDescription = "পেছনে") } },
            actions = { if (p != null && me?.can("editParties") == true) IconButton(onClick = { nav.go("party-form/${p.e.type}/${p.e.id}") }) { Icon(Icons.Filled.Edit, "বদলান") } },
        )
        if (p == null) { Empty("পাওয়া যায়নি"); return@Column }
        LazyColumn(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item {
                Section {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(if (p.e.type == "customer") "কাস্টমার" else "সাপ্লায়ার", style = MaterialTheme.typography.labelSmall)
                            p.e.phone?.let { Text(it) }
                            p.e.address?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
                        }
                        BalanceText(p.balance)
                    }
                    val can = if (p.e.type == "customer") me?.can("collectDue") == true else me?.can("purchase") == true
                    if (can) Button(onClick = { collect = true }, modifier = Modifier.fillMaxWidth().padding(top = 8.dp)) {
                        Text(if (p.e.type == "customer") "বাকি আদায়" else "সাপ্লায়ারকে শোধ")
                    }
                    PartyShareBlock(repo, p.e.id, p.e.type == "customer", p.balance > 0)
                }
            }
            if (pending.isNotEmpty()) {
                item { Text("ফোনে জমা, এখনো সার্ভারে যায়নি", style = MaterialTheme.typography.titleSmall) }
                items(pending, key = { it.clientKey }) { o -> OutRow(o) { nav.go("out/${o.clientKey}") } }
            }
            item { Text("খাতা", style = MaterialTheme.typography.titleSmall, modifier = Modifier.padding(top = 8.dp)) }
            err?.let { item { Text(it, color = Warn) } }
            ledger?.let { l ->
                if (l.items.isEmpty()) item { Empty("কোনো লেনদেন নেই") }
                items(l.items, key = { it.id }) { r ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text(kindLabel(r.kind), fontWeight = FontWeight.Medium)
                            Text(Fmt.date(r.date) + (r.note?.let { " · $it" } ?: ""), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text((if (r.amount > 0) "+" else "") + Fmt.money(r.amount), color = if (r.amount > 0) Warn else MaterialTheme.colorScheme.primary)
                            Text("ব্যালান্স ${Fmt.money(r.balance)}", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                    HorizontalDivider()
                }
            }
        }
    }
    if (collect && p != null) CollectDialog(repo, p, onDone = { collect = false })
}

@Composable
fun CollectDialog(repo: Repo, p: Party, onDone: () -> Unit) {
    val me by repo.me.collectAsState()
    var amount by remember { mutableStateOf(if (p.e.type == "customer" && p.balance > 0) Fmt.moneyInput(p.balance) else if (p.balance < 0) Fmt.moneyInput(-p.balance) else "") }
    var disc by remember { mutableStateOf("") }
    var method by remember { mutableStateOf("cash") }
    var open by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    AlertDialog(
        onDismissRequest = onDone,
        title = { Text(if (p.e.type == "customer") "বাকি আদায়: ${p.name}" else "শোধ: ${p.name}") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                MoneyField("টাকা ৳", amount, { amount = it }, Modifier.fillMaxWidth())
                MoneyField("ছাড় ৳ (ইচ্ছা হলে)", disc, { disc = it }, Modifier.fillMaxWidth())
                Box {
                    OutlinedButton(onClick = { open = true }) { Text("মাধ্যম: " + (me?.methodLabel(method) ?: method)) }
                    DropdownMenu(expanded = open, onDismissRequest = { open = false }) {
                        me?.paymentMethods?.forEach { m -> DropdownMenuItem(text = { Text(m.label) }, onClick = { method = m.id; open = false }) }
                    }
                }
                err?.let { Text(it, color = Danger) }
                Text("নেট না থাকলেও সেভ হবে, নেট এলে সার্ভারে যাবে।", style = MaterialTheme.typography.bodySmall)
            }
        },
        confirmButton = {
            TextButton(onClick = {
                val a = Fmt.parseMoney(amount)
                val d = Fmt.parseMoney(disc)
                if (a < 0 || a + d <= 0) { err = "টাকার অংক লিখুন"; return@TextButton }
                scope.launch {
                    repo.queueCollect(CollectReq(clientKey = Repo.newKey(), partyId = p.e.id, amount = a, discount = d, method = method, date = todayDhaka()), p.e)
                    onDone()
                }
            }) { Text("সেভ করুন") }
        },
        dismissButton = { TextButton(onClick = onDone) { Text("বাতিল") } },
    )
}
