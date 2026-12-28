package com.nexastock.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.nexastock.app.ui.NexaApp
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
        setContent { NexaTheme { NexaApp(repo) } }
    }
}
