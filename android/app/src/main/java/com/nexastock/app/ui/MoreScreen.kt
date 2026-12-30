@file:OptIn(ExperimentalMaterial3Api::class)

package com.nexastock.app.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import com.nexastock.app.BuildConfig
import com.nexastock.app.data.Repo
import com.nexastock.app.ui.theme.Danger
import kotlinx.coroutines.launch

@Composable
fun MoreScreen(repo: Repo, nav: NavHostController) {
    val me by repo.me.collectAsState()
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var ask by remember { mutableStateOf<Int?>(null) }
    Column(Modifier.fillMaxSize()) {
        TopAppBar(
            title = { Text("আরও") },
            navigationIcon = { IconButton(onClick = { nav.popBackStack() }) { Icon(Icons.Filled.ArrowBack, contentDescription = "পেছনে") } },
        )
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Section {
                KV("দোকান", me?.shop?.name ?: "")
                KV("ইউজার", me?.user?.name ?: "")
                KV("মোবাইল", me?.user?.phone ?: "")
                KV("রোল", me?.roleLabel ?: "")
            }
            AppLockRow(repo)
            OutlinedButton(onClick = { nav.go("printer") }, modifier = Modifier.fillMaxWidth()) { Text("Bluetooth প্রিন্টার") }
            OutlinedButton(onClick = { repo.syncNow() }, modifier = Modifier.fillMaxWidth()) { Text("এখন সিঙ্ক করুন") }
            if (me?.can("expense") == true) OutlinedButton(onClick = { nav.go("expense") }, modifier = Modifier.fillMaxWidth()) { Text("খরচ") }
            OutlinedButton(onClick = { nav.go("account") }, modifier = Modifier.fillMaxWidth()) { Text("আমার অ্যাকাউন্ট") }
            if (me?.can("users") == true) OutlinedButton(onClick = { nav.go("users") }, modifier = Modifier.fillMaxWidth()) { Text("ইউজার") }
            if (me?.can("subscription") == true) OutlinedButton(onClick = { nav.go("subscription") }, modifier = Modifier.fillMaxWidth()) { Text("সাবস্ক্রিপশন") }
            OutlinedButton(onClick = { ctx.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:01719854500"))) }, modifier = Modifier.fillMaxWidth()) { Text("সাপোর্ট: ০১৭১৯৮৫৪৫০০") }
            TextButton(onClick = { scope.launch { ask = repo.openCount() } }, modifier = Modifier.fillMaxWidth()) { Text("লগআউট", color = Danger) }
            Text("অ্যাপ ভার্সন ${BuildConfig.VERSION_NAME}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
    ask?.let { n ->
        Confirm(
            "লগআউট করবেন?",
            if (n > 0) "${bn(n)}টা বিক্রি/আদায় এখনো সার্ভারে যায়নি। লগআউট করলে সেগুলো ফোন থেকে মুছে যাবে। আগে নেট চালু করে সিঙ্ক করুন।" else "আবার ঢুকতে মোবাইল নম্বর আর পাসওয়ার্ড লাগবে।",
            "লগআউট",
            { scope.launch { repo.logout() } },
        ) { ask = null }
    }
}
