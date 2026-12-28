package com.nexastock.app

import android.graphics.Bitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performClick
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.Assume.assumeTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

// পাতার ছবি তুলে /tmp/shots-এ রাখে (চেহারা দেখার জন্য)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(application = TestApp::class, sdk = [34], qualifiers = "w393dp-h851dp-xxhdpi")
class ShotTest {
    @get:Rule val rule = createAndroidComposeRule<MainActivity>()
    private fun shot(name: String) {
        rule.waitForIdle()
        var cap: Bitmap? = null
        rule.runOnUiThread {
            val v = rule.activity.window.decorView
            val b = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
            v.draw(android.graphics.Canvas(b))
            cap = b
        }
        val bmp = cap!!
        File("/tmp/shots").mkdirs()
        File("/tmp/shots/$name.png").outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }
    private fun waitText(t: String) = rule.waitUntil(30000) { rule.onAllNodesWithText(t, substring = true).fetchSemanticsNodes().isNotEmpty() }

    @Test fun shots() {
        assumeTrue(System.getProperty("shots") != null || File("/tmp/want-shots").exists())
        assumeTrue(BuildConfig.BASE_URL.startsWith("http://localhost"))
        shot("login")
        val repo = App.repo(rule.activity)
        rule.onNodeWithTag("phone").performTextInput("01700000000")
        rule.onNodeWithTag("password").performTextInput("demo1234")
        rule.onAllNodesWithText("লগইন")[1].performClick()
        waitText("নতুন বিক্রি")
        rule.waitUntil(30000) { runBlocking { repo.products.first().isNotEmpty() } && !repo.sync.value.running }
        Thread.sleep(1500)
        shot("home")
        val nav = MainActivity.lastNav!!
        rule.runOnUiThread { nav.navigate("sale") }
        waitText("আইটেম যোগ করুন")
        shot("sale-empty")
        rule.onAllNodesWithText("আইটেম যোগ করুন", substring = true)[0].performClick()
        waitText("নতুন আইটেম লাইন")
        shot("item-pick")
        rule.onAllNodesWithText("ক্লাচ প্লেট সেট")[0].performClick()
        waitText("সাব টোটাল")
        shot("item-line")
        rule.onAllNodesWithText("ঠিক আছে")[0].performClick()
        waitText("সর্বমোট মূল্য")
        shot("sale-line")
    }
}
