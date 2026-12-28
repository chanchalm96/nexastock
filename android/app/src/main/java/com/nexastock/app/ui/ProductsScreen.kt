@file:OptIn(ExperimentalMaterial3Api::class)

package com.nexastock.app.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nexastock.app.data.Product
import com.nexastock.app.data.Repo
import com.nexastock.app.ui.theme.Danger
import com.nexastock.core.Search

@Composable
fun ProductsScreen(repo: Repo) {
    val me by repo.me.collectAsState()
    val all by repo.products.collectAsState(initial = emptyList())
    var q by rememberSaveable { mutableStateOf("") }
    var open by remember { mutableStateOf<Product?>(null) }
    // লিখতে লিখতেই ফল: পুরো তালিকা ফোনে আছে, নেট লাগে না
    val shown = remember(q, all) { if (q.isBlank()) all.take(300) else Search.search(all, q, 300) }
    Column(Modifier.fillMaxSize()) {
        TopAppBar(title = { Text("প্রোডাক্ট (${bn(all.size)})") })
        OutlinedTextField(
            value = q, onValueChange = { q = it }, singleLine = true,
            placeholder = { Text("নাম, কোড, মডেল লিখুন") },
            leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null) },
            trailingIcon = { if (q.isNotEmpty()) IconButton(onClick = { q = "" }) { Icon(Icons.Filled.Clear, contentDescription = "মুছুন") } },
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp),
        )
        if (all.isEmpty()) Empty("প্রোডাক্টের তালিকা এখনো আসেনি। নেট চালু করে সিঙ্ক করুন।")
        else if (shown.isEmpty()) Empty("কিছু পাওয়া যায়নি")
        LazyColumn(Modifier.fillMaxSize()) {
            items(shown, key = { it.e.id }) { p ->
                ProductRow(p, showCost = me?.seeCost == true) { open = p }
                HorizontalDivider()
            }
        }
    }
    open?.let { p ->
        AlertDialog(
            onDismissRequest = { open = null },
            title = { Text(p.name) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    p.e.code?.let { KV("কোড", it) }
                    if (p.e.info.isNotBlank()) Text(p.e.info, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    KV("বিক্রি দাম", tk(p.e.salePrice), strong = true)
                    p.e.wholesalePrice?.let { KV("পাইকারি দাম", tk(it)) }
                    p.e.mrp?.let { KV("MRP", tk(it)) }
                    if (me?.seeCost == true) p.e.purchasePrice?.let { KV("গড় কেনা দাম", tk(it)) }
                    if (!p.e.isService) KV("স্টক", "${qty(p.stock)} ${p.e.unit}", color = if (p.isLow) Danger else androidx.compose.ui.graphics.Color.Unspecified)
                    if (p.stock != p.e.stock) Text("সিঙ্ক না হওয়া বিক্রি বাদ দিয়ে", style = MaterialTheme.typography.bodySmall)
                }
            },
            confirmButton = { TextButton(onClick = { open = null }) { Text("ঠিক আছে") } },
        )
    }
}

@Composable
fun ProductRow(p: Product, showCost: Boolean, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(p.name, fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis)
            val sub = listOfNotNull(p.e.code, p.e.info.takeIf { it.isNotBlank() }).joinToString(" · ")
            if (sub.isNotEmpty()) Text(sub, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Column(horizontalAlignment = Alignment.End) {
            Text(tk(p.e.salePrice), fontWeight = FontWeight.SemiBold)
            if (!p.e.isService) Text("স্টক ${qty(p.stock)}", style = MaterialTheme.typography.bodySmall, color = if (p.isLow) Danger else MaterialTheme.colorScheme.onSurfaceVariant)
            else Text("সার্ভিস", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}
