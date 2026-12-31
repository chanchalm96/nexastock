package com.nexastock.app.ui

import androidx.compose.foundation.Image
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.platform.testTag
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.sp
import com.nexastock.app.ui.theme.Brand
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.TextButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import com.nexastock.app.R
import com.nexastock.app.data.Repo
import kotlinx.coroutines.launch

// একবার লগইন করলে ফোনে থেকে যায়; লগআউট না করলে বা সার্ভারে সেশন বাতিল না হলে আর চাইবে না
@Composable
fun LoginScreen(repo: Repo) {
    var phone by remember { mutableStateOf(repo.me.value?.user?.phone ?: "") }
    var pw by remember { mutableStateOf("") }
    var show by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    val uri = androidx.compose.ui.platform.LocalUriHandler.current
    val base = (com.nexastock.app.data.Api.baseOverride ?: com.nexastock.app.BuildConfig.BASE_URL).trimEnd('/')
    val dark = MaterialTheme.colorScheme.background.luminance() < 0.5f
    val bg = if (dark) androidx.compose.ui.graphics.Brush.verticalGradient(listOf(MaterialTheme.colorScheme.background, MaterialTheme.colorScheme.background))
    else androidx.compose.ui.graphics.Brush.verticalGradient(listOf(Color(0xFFE9FBF3), Color(0xFFF7FDFA)))
    fun go() {
        err = null
        if (phone.isBlank() || pw.isEmpty()) { err = "মোবাইল নম্বর আর পাসওয়ার্ড দিন"; return }
        busy = true
        scope.launch { err = repo.login(phone.trim(), pw); busy = false }
    }
    Box(Modifier.fillMaxSize().background(bg)) {
        Column(
            Modifier.fillMaxSize().systemBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Spacer(Modifier.height(84.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Image(painterResource(R.drawable.logo), contentDescription = null, modifier = Modifier.size(56.dp))
                Spacer(Modifier.width(10.dp))
                androidx.compose.material3.Text(
                    androidx.compose.ui.text.buildAnnotatedString {
                        withStyle(androidx.compose.ui.text.SpanStyle(color = if (dark) Color.White else Color(0xFF0F172A))) { append("Nexa") }
                        withStyle(androidx.compose.ui.text.SpanStyle(color = Brand)) { append("Stock") }
                    },
                    fontSize = 40.sp, fontWeight = FontWeight.Bold,
                )
            }
            Text("দোকানের হিসাব আর স্টক", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(32.dp))
            Card(
                shape = RoundedCornerShape(24.dp),
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                border = androidx.compose.foundation.BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(22.dp)) {
                    Text("লগইন", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(18.dp))
                    Text("মোবাইল নম্বর", style = MaterialTheme.typography.titleSmall)
                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = phone, onValueChange = { phone = it.take(14) }, singleLine = true,
                        placeholder = { androidx.compose.material3.Text("01XXXXXXXXX") },
                        shape = RoundedCornerShape(14.dp),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), modifier = Modifier.fillMaxWidth().testTag("phone"),
                    )
                    Spacer(Modifier.height(14.dp))
                    Text("পাসওয়ার্ড", style = MaterialTheme.typography.titleSmall)
                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = pw, onValueChange = { pw = it }, singleLine = true,
                        shape = RoundedCornerShape(14.dp),
                        visualTransformation = if (show) VisualTransformation.None else PasswordVisualTransformation(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = androidx.compose.ui.text.input.ImeAction.Go),
                        keyboardActions = androidx.compose.foundation.text.KeyboardActions(onGo = { go() }),
                        trailingIcon = { IconButton(onClick = { show = !show }) { Icon(if (show) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility, contentDescription = if (show) "লুকান" else "দেখান") } },
                        modifier = Modifier.fillMaxWidth().testTag("password"),
                    )
                    Spacer(Modifier.height(10.dp))
                    Text(
                        "পাসওয়ার্ড ভুলে গেছেন?", color = MaterialTheme.colorScheme.primary, textDecoration = TextDecoration.Underline,
                        modifier = Modifier.align(Alignment.End).clickable { runCatching { uri.openUri("$base/forgot") } },
                    )
                    err?.let { Text(it, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(top = 10.dp)) }
                    Spacer(Modifier.height(18.dp))
                    Button(
                        onClick = { go() },
                        enabled = !busy,
                        shape = RoundedCornerShape(16.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = Brand, contentColor = Color(0xFF052E1F), disabledContainerColor = Brand.copy(alpha = 0.7f), disabledContentColor = Color(0xFF052E1F)),
                        modifier = Modifier.fillMaxWidth().height(54.dp),
                    ) {
                        if (busy) CircularProgressIndicator(Modifier.size(22.dp), strokeWidth = 2.dp, color = Color(0xFF052E1F)) else Text("লগইন", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    }
                    Spacer(Modifier.height(16.dp))
                    Text(
                        "একবার লগইন করলে আর বারবার লগইন লাগবে না, কোনো OTP লাগবে না। লগইনের পর নেট ছাড়াও বিক্রি করা যায়।",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth(),
                    )
                    Spacer(Modifier.height(14.dp))
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
                        Text("নতুন দোকান? ", style = MaterialTheme.typography.bodyMedium)
                        Text("ফ্রি অ্যাকাউন্ট খুলুন", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.primary, textDecoration = TextDecoration.Underline, modifier = Modifier.clickable { runCatching { uri.openUri("$base/signup") } })
                    }
                }
            }
            Spacer(Modifier.height(40.dp))
        }
        Box(Modifier.align(Alignment.TopEnd).systemBarsPadding().padding(12.dp)) { PrefToggles(repo, tint = MaterialTheme.colorScheme.onSurface, border = MaterialTheme.colorScheme.outlineVariant) }
    }
}
