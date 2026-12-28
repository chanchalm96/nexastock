@file:OptIn(ExperimentalMaterial3Api::class)

package com.nexastock.app.ui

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
import androidx.compose.material3.Button
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.nexastock.app.data.Category
import com.nexastock.app.data.ExpenseReq
import com.nexastock.app.data.ExpensesResp
import com.nexastock.app.data.Out
import com.nexastock.app.data.Repo
import com.nexastock.app.data.todayDhaka
import com.nexastock.app.ui.theme.Danger
import com.nexastock.core.Fmt
import kotlinx.coroutines.launch

@Composable
fun ExpenseScreen(repo: Repo, nav: NavHostController) {
    val me by repo.me.collectAsState()
    val out by repo.outbox.collectAsState(initial = emptyList())
    var cats by remember { mutableStateOf<List<Category>>(emptyList()) }
    var cat by remember { mutableStateOf<Category?>(null) }
    var amount by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var method by remember { mutableStateOf("cash") }
    var openCat by remember { mutableStateOf(false) }
    var openM by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf<String?>(null) }
    var recent by remember { mutableStateOf<ExpensesResp?>(null) }
    val scope = rememberCoroutineScope()
    val sync by repo.sync.collectAsState()
    LaunchedEffect(sync.lastOk) {
        cats = repo.expenseCategories()
        val t = todayDhaka()
        (repo.expenses(t.substring(0, 8) + "01", t) as? Out.Ok<ExpensesResp>)?.let { recent = it.data }
    }
    Column(Modifier.fillMaxSize()) {
        TopAppBar(
            title = { Text("খরচ") },
            navigationIcon = { IconButton(onClick = { nav.popBackStack() }) { Icon(Icons.Filled.ArrowBack, contentDescription = "পেছনে") } },
        )
        LazyColumn(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            item {
                Section {
                    Box {
                        OutlinedButton(onClick = { openCat = true }, modifier = Modifier.fillMaxWidth()) { Text("খাত: " + (cat?.name ?: "বেছে নিন")) }
                        DropdownMenu(expanded = openCat, onDismissRequest = { openCat = false }) {
                            cats.forEach { c -> DropdownMenuItem(text = { Text(c.name) }, onClick = { cat = c; openCat = false }) }
                        }
                    }
                    MoneyField("টাকা ৳", amount, { amount = it }, Modifier.fillMaxWidth())
                    Box(Modifier.padding(top = 8.dp)) {
                        OutlinedButton(onClick = { openM = true }) { Text("মাধ্যম: " + (me?.methodLabel(method) ?: method)) }
                        DropdownMenu(expanded = openM, onDismissRequest = { openM = false }) {
                            me?.paymentMethods?.forEach { m -> DropdownMenuItem(text = { Text(m.label) }, onClick = { method = m.id; openM = false }) }
                        }
                    }
                    OutlinedTextField(value = note, onValueChange = { note = it.take(200) }, label = { Text("নোট (ইচ্ছা হলে)") }, modifier = Modifier.fillMaxWidth().padding(top = 8.dp))
                    msg?.let { Text(it, color = if (it.startsWith("সেভ")) MaterialTheme.colorScheme.primary else Danger, modifier = Modifier.padding(top = 6.dp)) }
                    Button(onClick = {
                        val a = Fmt.parseMoney(amount)
                        if (a <= 0) { msg = "টাকার অংক লিখুন"; return@Button }
                        scope.launch {
                            repo.queueExpense(ExpenseReq(clientKey = Repo.newKey(), date = todayDhaka(), categoryId = cat?.id, amount = a, method = method, note = note.trim().ifEmpty { null }), cat?.name ?: "খরচ")
                            amount = ""; note = ""
                            msg = "সেভ হয়েছে। নেট না থাকলে নেট এলে সার্ভারে যাবে।"
                        }
                    }, modifier = Modifier.fillMaxWidth().padding(top = 8.dp)) { Text("সেভ করুন") }
                }
            }
            val local = out.filter { it.kind == "expense" && it.state != "done" }
            if (local.isNotEmpty()) {
                item { Text("ফোনে জমা, এখনো সার্ভারে যায়নি", style = MaterialTheme.typography.titleSmall) }
                items(local, key = { it.clientKey }) { o -> OutRow(o) { nav.go("out/${o.clientKey}") } }
            }
            recent?.let { r ->
                item { Text("এই মাসের খরচ · ${tk(r.total)}", style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 8.dp)) }
                items(r.items, key = { it.id }) { e ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                        Column(Modifier.weight(1f)) {
                            Text(e.category ?: "খরচ", fontWeight = FontWeight.Medium)
                            Text(Fmt.date(e.date) + (e.note?.let { " · $it" } ?: ""), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Text(tk(e.amount), color = if (e.voided) MaterialTheme.colorScheme.onSurfaceVariant else androidx.compose.ui.graphics.Color.Unspecified)
                    }
                    HorizontalDivider()
                }
            }
        }
    }
}
