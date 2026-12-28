package com.nexastock.app

import android.util.Log
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.work.Configuration
import androidx.work.testing.WorkManagerTestInitHelper
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

class TestApp : App() {
    override fun onCreate() {
        WorkManagerTestInitHelper.initializeTestWorkManager(this, Configuration.Builder().setMinimumLoggingLevel(Log.DEBUG).build())
        super.onCreate()
    }
}

// পুরো অ্যাপ চালিয়ে: লগইন -> সিঙ্ক -> প্রোডাক্ট খুঁজে বিক্রি -> সার্ভারে সেভ।
// লোকাল সার্ভার লাগে (-PbaseUrl=http://localhost:3000, ডেমো দোকান 01700000000 / demo1234); না থাকলে বাদ।
@RunWith(RobolectricTestRunner::class)
@Config(application = TestApp::class, sdk = [34], qualifiers = "w411dp-h891dp")
class SmokeTest {
    @get:Rule val rule = createAndroidComposeRule<MainActivity>()

    private fun waitText(t: String, ms: Long = 30000) = rule.waitUntil(ms) { rule.onAllNodesWithText(t, substring = true).fetchSemanticsNodes().isNotEmpty() }

    @Test fun loginSyncAndSell() {
        assumeTrue(BuildConfig.BASE_URL.startsWith("http://localhost"))
        val repo = App.repo(rule.activity)
        rule.onNodeWithText("মোবাইল নম্বর").performTextInput("01700000000")
        rule.onNodeWithText("পাসওয়ার্ড").performTextInput("demo1234")
        rule.onNodeWithText("লগইন").performClick()
        waitText("+ নতুন বিক্রি")
        rule.waitUntil(30000) { runBlocking { repo.products.first().isNotEmpty() } }
        val before = runBlocking { repo.products.first().first { it.e.code == "CP-R15" }.stock }

        rule.onNodeWithText("+ নতুন বিক্রি").performClick()
        rule.onNodeWithText("প্রোডাক্ট খুঁজে যোগ করুন").performTextInput("cp-r15")
        waitText("ক্লাচ প্লেট সেট")
        rule.onAllNodesWithText("ক্লাচ প্লেট সেট")[0].performClick()
        rule.waitUntil(5000) { rule.onAllNodes(hasText("সেভ করুন")).fetchSemanticsNodes().isNotEmpty() }
        rule.onNodeWithText("মোট লাভ (গড় কেনা দামে)").assertExists()
        rule.onNodeWithText("সেভ করুন").performClick()
        waitText("সার্ভারে সেভ হয়েছে", 30000)

        val out = runBlocking { repo.outbox.first() }
        assertEquals("done", out.first().state)
        assertTrue((out.first().number ?: 0) > 0)
        rule.waitUntil(30000) { runBlocking { repo.products.first().first { it.e.code == "CP-R15" }.stock } == before - 1 }

        // বিক্রির তালিকায় সার্ভার থেকে আসে
        waitText("বিক্রির তালিকা")
        rule.onAllNodesWithText("বিক্রির তালিকা")[0].performClick()
        waitText("#")
        waitText("টা বিক্রি")
    }

    // নেট ছাড়া বিক্রি: ফোনে জমা থাকে, স্টক আগেই কমে দেখায়; নেট এলে একবারই সার্ভারে যায়
    @Test fun offlineSaleSyncsLater() {
        assumeTrue(BuildConfig.BASE_URL.startsWith("http://localhost"))
        val repo = App.repo(rule.activity)
        rule.onNodeWithText("মোবাইল নম্বর").performTextInput("01700000000")
        rule.onNodeWithText("পাসওয়ার্ড").performTextInput("demo1234")
        rule.onNodeWithText("লগইন").performClick()
        waitText("+ নতুন বিক্রি")
        rule.waitUntil(30000) { runBlocking { repo.products.first().isNotEmpty() } && !repo.sync.value.running }
        val before = runBlocking { repo.products.first().first { it.e.code == "CP-R15" }.stock }

        com.nexastock.app.data.Api.baseOverride = "http://localhost:1" // নেট নেই
        rule.onNodeWithText("+ নতুন বিক্রি").performClick()
        rule.onNodeWithText("প্রোডাক্ট খুঁজে যোগ করুন").performTextInput("cp-r15")
        waitText("ক্লাচ প্লেট সেট")
        rule.onAllNodesWithText("ক্লাচ প্লেট সেট")[0].performClick()
        rule.onNodeWithText("সেভ করুন").performClick()
        waitText("ফোনে সেভ হয়েছে", 30000)
        rule.waitUntil(15000) { !repo.sync.value.running }
        assertEquals("pending", runBlocking { repo.outbox.first() }.first().state)
        assertEquals(before - 1, runBlocking { repo.products.first().first { it.e.code == "CP-R15" }.stock }, 0.0001)

        com.nexastock.app.data.Api.baseOverride = null // নেট ফিরল
        assertTrue(runBlocking { repo.sync() })
        val o = runBlocking { repo.outbox.first() }.first()
        assertEquals("done", o.state)
        assertEquals(before - 1, runBlocking { repo.products.first().first { it.e.code == "CP-R15" }.stock }, 0.0001)
        waitText("সার্ভারে সেভ হয়েছে")
    }
}
