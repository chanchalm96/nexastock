package com.nexastock.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// NexaStock-এর রং #02D286
val Brand = Color(0xFF02D286)
val BrandDark = Color(0xFF019A62)
val Danger = Color(0xFFD93025)
val Warn = Color(0xFFB26A00)

private val Light = lightColorScheme(
    primary = BrandDark,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFD5F8EA),
    onPrimaryContainer = Color(0xFF00382A),
    secondary = Color(0xFF2E5B4C),
    background = Color(0xFFF6F8F7),
    surface = Color.White,
    surfaceVariant = Color(0xFFEDF1EF),
    error = Danger,
)

private val Dark = darkColorScheme(
    primary = Brand,
    onPrimary = Color(0xFF00281C),
    primaryContainer = Color(0xFF00513A),
    onPrimaryContainer = Color(0xFFB9F5DD),
    error = Color(0xFFFF8A80),
)

@Composable
fun NexaTheme(mode: String = "light", content: @Composable () -> Unit) {
    val dark = when (mode) { "dark" -> true; "system" -> isSystemInDarkTheme(); else -> false }
    MaterialTheme(colorScheme = if (dark) Dark else Light, content = content)
}
