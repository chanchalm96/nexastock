package com.nexastock.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.nexastock.app.ui.NexaApp
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import com.nexastock.app.ui.theme.NexaTheme

class MainActivity : ComponentActivity() {
    companion object {
        // শুধু টেস্টে পাতা খোলার জন্য
        @Volatile var lastNav: androidx.navigation.NavHostController? = null
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val repo = App.repo(this)
        setContent {
            val theme by repo.theme.collectAsState()
            val lang by repo.lang.collectAsState()
            NexaTheme(theme) { key(lang) { NexaApp(repo) } }
        }
    }
}
