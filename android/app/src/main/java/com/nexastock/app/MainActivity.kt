package com.nexastock.app

import android.app.KeyguardManager
import android.content.Context
import android.os.Bundle
import android.os.SystemClock
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import com.nexastock.app.ui.LockScreen
import com.nexastock.app.ui.NexaApp
import com.nexastock.app.ui.theme.NexaTheme

class MainActivity : ComponentActivity() {
    companion object {
        // শুধু টেস্টে পাতা খোলার জন্য
        @Volatile var lastNav: androidx.navigation.NavHostController? = null
        // অ্যাপ লক: পেছনে এর বেশি সময় থাকলে আবার ফোনের লক চায়
        private const val LOCK_AFTER_MS = 60_000L

        fun lockOn(ctx: Context) = App.repo(ctx).loadText("appLock") == "1"
        fun deviceSecure(ctx: Context) = (ctx.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager).isKeyguardSecure
    }

    private val locked = mutableStateOf(false)
    private var leftAt = 0L

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val repo = App.repo(this)
        locked.value = savedInstanceState == null && repo.loggedIn.value && lockOn(this) && deviceSecure(this)
        setContent {
            val theme by repo.theme.collectAsState()
            val lang by repo.lang.collectAsState()
            val isLocked by locked
            @Suppress("DEPRECATION")
            val unlock = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
                if (r.resultCode == RESULT_OK) locked.value = false
            }
            fun ask() {
                val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
                @Suppress("DEPRECATION")
                val i = km.createConfirmDeviceCredentialIntent("NexaStock", com.nexastock.app.ui.I18n.t("খুলতে ফোনের লক দিন"))
                if (i == null) locked.value = false else unlock.launch(i)
            }
            NexaTheme(theme) {
                key(lang) {
                    if (isLocked) {
                        LaunchedEffect(Unit) { ask() }
                        LockScreen { ask() }
                    } else NexaApp(repo)
                }
            }
        }
    }

    override fun onStop() {
        super.onStop()
        leftAt = SystemClock.elapsedRealtime()
    }

    override fun onStart() {
        super.onStart()
        if (leftAt > 0 && SystemClock.elapsedRealtime() - leftAt > LOCK_AFTER_MS && lockOn(this) && deviceSecure(this) && App.repo(this).loggedIn.value) locked.value = true
    }
}
