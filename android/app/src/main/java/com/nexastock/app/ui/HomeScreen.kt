@file:OptIn(ExperimentalMaterial3Api::class)

package com.nexastock.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.nexastock.app.data.Repo
import com.nexastock.app.data.Summary
import com.nexastock.app.ui.theme.Danger
import com.nexastock.app.ui.theme.Warn

@Composable
fun HomeScreen(repo: Repo, nav: NavHostController) {
    val me by repo.me.collectAsState()
    val sync by repo.sync.collectAsState()
    val out by repo.outbox.collectAsState(initial = emptyList())
    var summary by remember { mutableStateOf<Summary?>(null) }
    LaunchedEffect(sync.lastOk) { summary = repo.summary() }
    val pending = out.count { it.state == "pending" }
    val failed = out.count { it.state == "failed" }

    Column(Modifier.fillMaxSize()) {
        TopAppBar(
            title = {
                Column {
                    Text(me?.shop?.name ?: "NexaStock", fontWeight = FontWeight.Bold, maxLines = 1)
                    Text("${me?.user?.name ?: ""} · ${me?.roleLabel ?: ""}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            },
            actions = { IconButton(onClick = { nav.go("more") }) { Icon(Icons.Filled.MoreVert, contentDescription = "আরও") } },
        )
        Column(Modifier.verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            // সিঙ্কের অবস্থা
            Section {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Column(Modifier.weight(1f)) {
                        val head = when {
                            failed > 0 -> "${bn(failed)}টা কাজ সার্ভারে নেয়নি, দেখুন"
                            pending > 0 -> "${bn(pending)}টা কাজ নেট এলে সার্ভারে যাবে"
                            else -> "সব হিসাব সার্ভারের সাথে মেলানো"
                        }
                        Text(head, fontWeight = FontWeight.SemiBold, color = if (failed > 0) Danger else if (pending > 0) Warn else MaterialTheme.colorScheme.primary)
                        Text(
                            (if (sync.lastOk > 0) "শেষ সিঙ্ক: ${timeText(sync.lastOk)}" else "এখনো সিঙ্ক হয়নি") + (sync.error?.let { " · $it" } ?: ""),
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    if (sync.running) CircularProgressIndicator(Modifier.size(24.dp), strokeWidth = 2.dp)
                    else IconButton(onClick = { repo.syncNow() }) { Icon(Icons.Filled.Refresh, contentDescription = "এখন সিঙ্ক") }
                }
                if (failed > 0) TextButton(onClick = { nav.tab("sales") }) { Text("বিক্রির তালিকায় দেখুন") }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(onClick = { nav.tab("sale") }, modifier = Modifier.weight(1f).height(52.dp)) { Text("+ নতুন বিক্রি") }
                FilledTonalButton(onClick = { nav.tab("dues") }, modifier = Modifier.weight(1f).height(52.dp)) { Text("বাকি আদায়") }
            }
            if (me?.can("expense") == true) {
                FilledTonalButton(onClick = { nav.go("expense") }, modifier = Modifier.fillMaxWidth()) { Text("খরচ লিখুন") }
            }

            val s = summary
            if (me?.can("reports") == true && s != null) {
                Text("আজ", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Stat("বিক্রি (${bn(s.today.sales.count)}টা)", tk(s.today.sales.total), Modifier.weight(1f))
                    Stat("লাভ", tk(s.today.profit), Modifier.weight(1f), color = if (s.today.profit < 0) Danger else MaterialTheme.colorScheme.primary)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Stat("বাকি আদায়", tk(s.today.collected), Modifier.weight(1f))
                    Stat("খরচ", tk(s.today.expenses), Modifier.weight(1f))
                }
                Text("এই মাস", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Stat("বিক্রি", tk(s.period.sales.total), Modifier.weight(1f))
                    Stat("লাভ (খরচ বাদে)", tk(s.period.profit), Modifier.weight(1f), color = if (s.period.profit < 0) Danger else MaterialTheme.colorScheme.primary)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Stat("হাতে নগদ", tk(s.balances["cash"] ?: 0.0), Modifier.weight(1f))
                    Stat("কেনা", tk(s.period.purchases.total), Modifier.weight(1f))
                }
                Text("এই সংখ্যা সার্ভার থেকে শেষ সিঙ্কের সময়ের; সিঙ্ক না হওয়া বিক্রি এতে নেই।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Spacer(Modifier.height(24.dp))
        }
    }
}
