package com.nexastock.app

import android.util.Log
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.printToString
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.test.printToLog
import androidx.work.Configuration
import androidx.work.testing.WorkManagerTestInitHelper
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import kotlinx.serialization.json.put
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

    // HishabPati-র মতো: "আইটেম যোগ করুন" -> খুঁজে বাছা -> "ঠিক আছে"
    private fun addItem(q: String, name: String) {
        waitText("আইটেম যোগ করুন")
        rule.onNodeWithText("আইটেম যোগ করুন", substring = true).performClick()
        waitText("নতুন আইটেম লাইন")
        rule.onNodeWithText("পণ্য / সার্ভিসের নাম").performTextInput(q)
        waitText(name)
        rule.onAllNodesWithText(name)[0].performClick()
        waitText("সাব টোটাল")
        rule.onNodeWithText("ঠিক আছে").performClick()
        waitText(name)
    }

    private fun waitText(t: String, ms: Long = 30000) = rule.waitUntil(ms) { rule.onAllNodesWithText(t, substring = true).fetchSemanticsNodes().isNotEmpty() }

    @Test fun loginSyncAndSell() {
        assumeTrue(BuildConfig.BASE_URL.startsWith("http://localhost"))
        val repo = App.repo(rule.activity)
        rule.onNodeWithTag("phone").performTextInput("01700000000")
        rule.onNodeWithTag("password").performTextInput("demo1234")
        rule.onAllNodesWithText("লগইন")[1].performClick()
        waitText("নতুন বিক্রি")
        rule.waitUntil(30000) { runBlocking { repo.products.first().isNotEmpty() } }
        val before = runBlocking { repo.products.first().first { it.e.code == "CP-R15" }.stock }

        rule.onAllNodesWithText("নতুন বিক্রি")[0].performClick()
        addItem("cp-r15", "ক্লাচ প্লেট সেট")
        rule.waitUntil(5000) { rule.onAllNodes(hasText("সেভ করুন", substring = true)).fetchSemanticsNodes().isNotEmpty() }
        rule.onNodeWithText("মোট লাভ (গড় কেনা দামে)").assertExists()
        rule.onNodeWithText("সেভ করুন", substring = true).performClick()
        waitText("সার্ভারে সেভ হয়েছে", 30000)

        val out = runBlocking { repo.outbox.first() }
        assertEquals("done", out.first().state)
        assertTrue((out.first().number ?: 0) > 0)
        rule.waitUntil(30000) { runBlocking { repo.products.first().first { it.e.code == "CP-R15" }.stock } == before - 1 }

        // বিক্রির তালিকায় সার্ভার থেকে আসে
        waitText("সব বিক্রি")
        rule.onAllNodesWithText("সব বিক্রি")[0].performClick()
        waitText("#")
        waitText("টা বিক্রি")
    }

    // নেট ছাড়া বিক্রি: ফোনে জমা থাকে, স্টক আগেই কমে দেখায়; নেট এলে একবারই সার্ভারে যায়
    @Test fun offlineSaleSyncsLater() {
        assumeTrue(BuildConfig.BASE_URL.startsWith("http://localhost"))
        val repo = App.repo(rule.activity)
        rule.onNodeWithTag("phone").performTextInput("01700000000")
        rule.onNodeWithTag("password").performTextInput("demo1234")
        rule.onAllNodesWithText("লগইন")[1].performClick()
        waitText("নতুন বিক্রি")
        rule.waitUntil(30000) { runBlocking { repo.products.first().isNotEmpty() } && !repo.sync.value.running }
        val before = runBlocking { repo.products.first().first { it.e.code == "CP-R15" }.stock }

        com.nexastock.app.data.Api.baseOverride = "http://localhost:1" // নেট নেই
        rule.onAllNodesWithText("নতুন বিক্রি")[0].performClick()
        addItem("cp-r15", "ক্লাচ প্লেট সেট")
        rule.onNodeWithText("সেভ করুন", substring = true).performClick()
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

    // নতুন পাতাগুলো খোলে আর সার্ভার থেকে ডাটা আনে (ভাঙা না হয়)
    @Test fun allScreensOpen() {
        assumeTrue(BuildConfig.BASE_URL.startsWith("http://localhost"))
        val repo = App.repo(rule.activity)
        rule.onNodeWithTag("phone").performTextInput("01700000000")
        rule.onNodeWithTag("password").performTextInput("demo1234")
        rule.onAllNodesWithText("লগইন")[1].performClick()
        waitText("নতুন বিক্রি")
        rule.waitUntil(30000) { runBlocking { repo.products.first().isNotEmpty() } && !repo.sync.value.running }
        val nav = MainActivity.lastNav!!
        fun open(route: String, expect: String) {
            rule.runOnUiThread { nav.navigate(route) }
            try { waitText(expect, 30000) } catch (e: Throwable) { throw AssertionError("$route: '$expect' দেখা যায়নি", e) }
            rule.onAllNodesWithText("আবার লগইন করুন").fetchSemanticsNodes().let { assertTrue("$route লগইন চাইল", it.isEmpty()) }
        }
        open("products", "প্রোডাক্ট (")
        waitText("কেনা দাম ৳") // মালিক প্রোডাক্টের তালিকায় গড় কেনা দাম দেখে
        // স্টকের তীর: কম স্টক আগে → বেশি স্টক আগে → আগের মতো
        rule.onNodeWithTag("stockSort").performClick(); waitText("কম স্টক আগে")
        val lowest = runBlocking { repo.products.first() }.filter { it.e.active && !it.e.isService }.minBy { it.stock }
        try { waitText(lowest.name, 10000) } catch (e: Throwable) {
            val seen = rule.onRoot().printToString().lines().filter { "Text" in it }.take(25).joinToString("\n")
            throw AssertionError("কম স্টকের মাল উপরে আসেনি: ${lowest.name} ${lowest.stock}; $seen", e)
        }
        rule.onNodeWithTag("stockSort").performClick(); waitText("বেশি স্টক আগে")
        rule.onNodeWithTag("stockSort").performClick(); waitText("স্টক অনুযায়ী সাজান")
        val pid = runBlocking { repo.products.first().first { it.e.code == "CP-R15" }.e.id }
        open("product/$pid", "স্টকের ইতিহাস")
        open("product-form/new", "নতুন প্রোডাক্ট")
        open("purchase/new", "নতুন কেনা")
        open("purchase/return", "সাপ্লায়ারকে মাল ফেরত")
        open("purchase/order", "নতুন পারচেজ অর্ডার")
        open("purchases", "মোট কেনা")
        open("quote/new", "কোটেশন")
        open("order/new", "সেলস অর্ডার")
        open("quotes", "খোলা")
        open("orders/sale", "বাকি আছে")
        open("orders/purchase", "বাকি আছে")
        open("parties", "কাস্টমার ও সাপ্লায়ার")
        open("party-form/customer/new", "নতুন কাস্টমার")
        open("reports", "বিল অনুযায়ী লাভ-ক্ষতি")
        open("report/sales", "মোট")
        open("pl", "নিট লাভ")
        open("daybook", "লেনদেন")
        open("cash", "এখনকার ব্যালান্স")
        open("returns", "বিক্রি ফেরতের তালিকা")
        open("settings", "দোকানের নাম")
        open("expense", "খরচ")
        open("dues", "বাকির খাতা")
        open("users", "নতুন ইউজার")
        open("account", "রিকভারি কোড")
        open("subscription", "পেমেন্টের ইতিহাস")
        open("support", "ইমেইল: support@nexastock.com")
        open("logo", "দোকানের লোগো")
        open("catalog-setup", "প্রোডাক্টের বাড়তি ঘর")
        open("photo/sale", "খাতার ছবি থেকে বিক্রি")
        open("photo/purchase", "খাতার ছবি থেকে কেনা")
        open("import/products", "Excel থেকে প্রোডাক্ট আনা")
        open("import/parties", "Excel থেকে কাস্টমার/সাপ্লায়ার আনা")
    }

    // ফোন থেকে পাঠানো CSV: আগে দেখা (HishabPati চেনা, কলাম মেলানো), তারপর ইমপোর্ট; একই ফাইল আবার দিলে দুইবার যোগ হয় না
    @Test fun importFromPhone() {
        assumeTrue(BuildConfig.BASE_URL.startsWith("http://localhost"))
        val repo = App.repo(rule.activity)
        rule.onNodeWithTag("phone").performTextInput("01700000000")
        rule.onNodeWithTag("password").performTextInput("demo1234")
        rule.onAllNodesWithText("লগইন")[1].performClick()
        waitText("নতুন বিক্রি")
        rule.waitUntil(30000) { runBlocking { repo.products.first().isNotEmpty() } && !repo.sync.value.running }
        val n = System.currentTimeMillis() % 100000
        fun b64(s: String) = android.util.Base64.encodeToString(s.toByteArray(), android.util.Base64.NO_WRAP)
        fun body(kind: String, file: String, csv: String, offset: Int? = null) = kotlinx.serialization.json.buildJsonObject {
            put("kind", kotlinx.serialization.json.JsonPrimitive(kind)); put("fileName", kotlinx.serialization.json.JsonPrimitive(file)); put("data", kotlinx.serialization.json.JsonPrimitive(b64(csv)))
            if (offset != null) put("offset", kotlinx.serialization.json.JsonPrimitive(offset))
        }
        val prod = "Item Name,Item Code,Sale Price,Purchase Price,Stock\nটেস্ট ইমপোর্ট A$n,IMP-A$n,150,100,3\nটেস্ট ইমপোর্ট B$n,IMP-B$n,90,60,0\n,,,,\n"
        val pv = runBlocking { repo.op("importPreview", body("products", "items.csv", prod), com.nexastock.app.data.ImportPreview.serializer()) }
        assertTrue("preview: $pv", pv is com.nexastock.app.data.Out.Ok)
        val p = (pv as com.nexastock.app.data.Out.Ok).data
        assertTrue(p.map.toString(), p.map.contains("name") && p.map.contains("code") && p.map.contains("salePrice"))
        assertEquals(2, p.valid)
        val r1 = runBlocking { repo.op("importRun", body("products", "items.csv", prod, 0), com.nexastock.app.data.ImportRunRes.serializer()) } as com.nexastock.app.data.Out.Ok
        assertEquals(2, r1.data.created)
        val r2 = runBlocking { repo.op("importRun", body("products", "items.csv", prod, 0), com.nexastock.app.data.ImportRunRes.serializer()) } as com.nexastock.app.data.Out.Ok
        assertEquals(0, r2.data.created)
        val party = "Name,Phone,Type,Balance\nটেস্ট পার্টি $n,0181${(1000000 + n).toString().takeLast(7)},Customer,500\nCash Sale,,Customer,0\n"
        val pp = runBlocking { repo.op("importPreview", body("parties", "parties.csv", party), com.nexastock.app.data.ImportPreview.serializer()) } as com.nexastock.app.data.Out.Ok
        assertEquals(1, pp.data.valid)
        val pr = runBlocking { repo.op("importRun", body("parties", "parties.csv", party, 0), com.nexastock.app.data.ImportRunRes.serializer()) } as com.nexastock.app.data.Out.Ok
        assertEquals(1, pr.data.created)
    }

    // অ্যাপের নতুন কাজ (ইউজার, অ্যাকাউন্ট, ক্যাটাগরি, ঘর, খাতার মেলানো) সার্ভার নেয় কিনা
    @Test fun newOpsWork() {
        assumeTrue(BuildConfig.BASE_URL.startsWith("http://localhost"))
        val repo = App.repo(rule.activity)
        rule.onNodeWithTag("phone").performTextInput("01700000000")
        rule.onNodeWithTag("password").performTextInput("demo1234")
        rule.onAllNodesWithText("লগইন")[1].performClick()
        waitText("নতুন বিক্রি")
        rule.waitUntil(30000) { runBlocking { repo.products.first().isNotEmpty() } && !repo.sync.value.running }
        val e = kotlinx.serialization.json.JsonElement.serializer()
        fun ok(op: String, b: kotlinx.serialization.json.JsonObject) = runBlocking { repo.op(op, b, e) }.also { assertTrue("$op: $it", it is com.nexastock.app.data.Out.Ok) }
        val o = kotlinx.serialization.json.buildJsonObject { }
        ok("account", o); ok("subscription", o); ok("fieldsAll", o); ok("logoInfo", o)
        val n = System.currentTimeMillis() % 100000
        val phone = "0171" + (1000000 + n).toString().takeLast(7)
        ok("memberAdd", kotlinx.serialization.json.buildJsonObject { put("name", kotlinx.serialization.json.JsonPrimitive("টেস্ট কর্মচারী")); put("phone", kotlinx.serialization.json.JsonPrimitive(phone)); put("password", kotlinx.serialization.json.JsonPrimitive("test1234")); put("role", kotlinx.serialization.json.JsonPrimitive("staff")) })
        val members = runBlocking { repo.op("members", o, kotlinx.serialization.builtins.ListSerializer(com.nexastock.app.data.Member.serializer())) } as com.nexastock.app.data.Out.Ok
        val m = members.data.first { it.phone == phone }
        ok("memberUpdate", kotlinx.serialization.json.buildJsonObject { put("userId", kotlinx.serialization.json.JsonPrimitive(m.userId)); put("active", kotlinx.serialization.json.JsonPrimitive(false)) })
        ok("categoryAdd", kotlinx.serialization.json.buildJsonObject { put("name", kotlinx.serialization.json.JsonPrimitive("টেস্ট ক্যাটাগরি $n")) })
        val pid = runBlocking { repo.products.first().first().e.id }
        ok("saveAliases", kotlinx.serialization.json.buildJsonObject { put("pairs", kotlinx.serialization.json.buildJsonArray { add(kotlinx.serialization.json.buildJsonObject { put("text", kotlinx.serialization.json.JsonPrimitive("টেস্ট লেখা $n")); put("productId", kotlinx.serialization.json.JsonPrimitive(pid)) }) }) })
    }

    // কেনা, কেনা ফেরত, বিক্রি ফেরত, কোটেশন, অর্ডার: ফোন থেকে পাঠানো লেখা সার্ভার নেয় কিনা, স্টক ঠিক বদলায় কিনা
    @Test fun writesReachServer() {
        assumeTrue(BuildConfig.BASE_URL.startsWith("http://localhost"))
        val repo = App.repo(rule.activity)
        rule.onNodeWithTag("phone").performTextInput("01700000000")
        rule.onNodeWithTag("password").performTextInput("demo1234")
        rule.onAllNodesWithText("লগইন")[1].performClick()
        waitText("নতুন বিক্রি")
        rule.waitUntil(30000) { runBlocking { repo.products.first().isNotEmpty() } && !repo.sync.value.running }
        if (runBlocking { repo.parties.first().none { it.e.type == "supplier" } }) {
            assertTrue(runBlocking { repo.newCustomer("টেস্ট সাপ্লায়ার", null, "supplier") } is com.nexastock.app.data.Out.Ok)
            rule.waitUntil(10000) { runBlocking { repo.parties.first().any { it.e.type == "supplier" } } }
        }
        val json = com.nexastock.app.data.json
        val p = runBlocking { repo.products.first().first { it.e.code == "CP-R15" } }
        val sup = runBlocking { repo.parties.first().first { it.e.type == "supplier" } }
        val cost = p.e.purchasePrice ?: 100000
        fun stock() = runBlocking { repo.products.first().first { it.e.id == p.e.id }.stock }
        val s0 = stock()

        // কেনা ২টা, অর্ধেক বাকি
        val pk = com.nexastock.app.data.Repo.newKey()
        val pr = com.nexastock.app.data.PurchaseReq(pk, null, sup.e.id, "T-1", listOf(com.nexastock.app.data.PurchaseItemReq(p.e.id, 2.0, cost)), 0, listOf(com.nexastock.app.data.PaymentReq("cash", cost)))
        runBlocking { repo.queue("purchase", pk, json.encodeToString(com.nexastock.app.data.PurchaseReq.serializer(), pr), sup.e.name, 2 * cost, -cost, null, sup.e.id) }
        // সাপ্লায়ারকে ১টা ফেরত, দেনা থেকে কাটা
        val rk = com.nexastock.app.data.Repo.newKey()
        val rr = com.nexastock.app.data.PReturnReq(rk, null, sup.e.id, listOf(com.nexastock.app.data.PReturnItemReq(p.e.id, 1.0, cost)), 0)
        runBlocking { repo.queue("preturn", rk, json.encodeToString(com.nexastock.app.data.PReturnReq.serializer(), rr), sup.e.name, cost, cost, null, sup.e.id) }
        // কোটেশন আর সেলস অর্ডার (স্টক বদলায় না)
        val qk = com.nexastock.app.data.Repo.newKey()
        val qr = com.nexastock.app.data.QuoteReq(qk, null, null, "টেস্ট", listOf(com.nexastock.app.data.SaleItemReq(p.e.id, 1.0, p.e.salePrice)))
        runBlocking { repo.queue("quote", qk, json.encodeToString(com.nexastock.app.data.QuoteReq.serializer(), qr), "টেস্ট", p.e.salePrice, 0, null, null) }
        val ok = com.nexastock.app.data.Repo.newKey()
        val or = com.nexastock.app.data.OrderReq("sale", ok, null, null, null, "টেস্ট", listOf(com.nexastock.app.data.SaleItemReq(p.e.id, 1.0, p.e.salePrice)))
        runBlocking { repo.queue("order", ok, json.encodeToString(com.nexastock.app.data.OrderReq.serializer(), or), "টেস্ট", p.e.salePrice, 0, null, null) }

        assertTrue(runBlocking { repo.sync() })
        val out = runBlocking { repo.outbox.first() }.associateBy { it.clientKey }
        for (k in listOf(pk, rk, qk, ok)) assertEquals("${out[k]?.kind}: ${out[k]?.error}", "done", out[k]?.state)
        assertEquals(s0 + 1, stock(), 0.0001)

        // বিক্রি করে তারপর সেই বিক্রি থেকে ১টা ফেরত
        val sk = com.nexastock.app.data.Repo.newKey()
        val sr = com.nexastock.app.data.SaleReq(clientKey = sk, items = listOf(com.nexastock.app.data.SaleItemReq(p.e.id, 1.0, p.e.salePrice)), payments = listOf(com.nexastock.app.data.PaymentReq("cash", p.e.salePrice)))
        runBlocking { repo.queueSale(sr, "টেস্ট", p.e.salePrice, 0) }
        assertTrue(runBlocking { repo.sync() })
        val saleId = runBlocking { repo.outbox.first() }.first { it.clientKey == sk }.serverId!!
        val ed = runBlocking { repo.op("saleEditable", kotlinx.serialization.json.buildJsonObject { put("id", kotlinx.serialization.json.JsonPrimitive(saleId)) }, com.nexastock.app.data.SaleEditable.serializer()) }
        val item = (ed as com.nexastock.app.data.Out.Ok).data.items.first()
        val tk = com.nexastock.app.data.Repo.newKey()
        val tr = com.nexastock.app.data.ReturnReq(tk, null, saleId, null, listOf(com.nexastock.app.data.ReturnItemReq(p.e.id, item.saleItemId, 1.0, item.total)), item.total)
        runBlocking { repo.queue("return", tk, json.encodeToString(com.nexastock.app.data.ReturnReq.serializer(), tr), "টেস্ট", item.total, 0, null, null) }
        assertTrue(runBlocking { repo.sync() })
        val t = runBlocking { repo.outbox.first() }.first { it.clientKey == tk }
        assertEquals(t.error, "done", t.state)
        assertEquals(s0 + 1, stock(), 0.0001)
    }

    // পাতা দিয়ে: নতুন প্রোডাক্ট বানানো, তারপর সেটা কেনা
    @Test fun productThenPurchaseByScreens() {
        assumeTrue(BuildConfig.BASE_URL.startsWith("http://localhost"))
        val repo = App.repo(rule.activity)
        rule.onNodeWithTag("phone").performTextInput("01700000000")
        rule.onNodeWithTag("password").performTextInput("demo1234")
        rule.onAllNodesWithText("লগইন")[1].performClick()
        waitText("নতুন বিক্রি")
        rule.waitUntil(30000) { runBlocking { repo.products.first().isNotEmpty() } && !repo.sync.value.running }
        if (runBlocking { repo.parties.first().none { it.e.type == "supplier" } }) {
            runBlocking { repo.newCustomer("টেস্ট সাপ্লায়ার", null, "supplier") }
            rule.waitUntil(10000) { runBlocking { repo.parties.first().any { it.e.type == "supplier" } } }
        }
        val nav = MainActivity.lastNav!!
        val name = "টেস্ট মাল " + System.currentTimeMillis() % 100000
        rule.runOnUiThread { nav.navigate("product-form/new") }
        waitText("নাম *")
        rule.onNodeWithText("নাম *").performTextInput(name)
        rule.onNodeWithText("বিক্রি দাম ৳ *").performTextInput("150")
        rule.onNodeWithText("কেনা দাম ৳").performTextInput("100")
        rule.onNodeWithText("সেভ করুন").performClick()
        rule.waitUntil(30000) { runBlocking { repo.products.first().any { it.e.name == name } } }
        waitText("স্টকের ইতিহাস")

        // Robolectric-এ পপআপের ভেতরে লেখার ঘর থাকলে টেস্ট আটকে যায় (আসল ফোনে না), তাই সাপ্লায়ার আগেই ড্রাফটে বসানো
        val sup = runBlocking { repo.parties.first().first { it.e.type == "supplier" } }
        repo.saveText("pdraft:new", com.nexastock.app.data.json.encodeToString(com.nexastock.app.ui.PDraft.serializer(), com.nexastock.app.ui.PDraft(partyId = sup.e.id, partyName = sup.e.name)))
        rule.runOnUiThread { nav.navigate("purchase/new") }
        waitText(sup.e.name)
        rule.onNodeWithText("আইটেম যোগ করুন", substring = true).performClick()
        waitText("নতুন আইটেম লাইন")
        rule.onNodeWithText("পণ্যের নাম").performTextInput(name)
        rule.waitUntil(10000) { rule.onAllNodesWithText(name).fetchSemanticsNodes().size >= 2 }
        rule.onAllNodesWithText(name)[1].performClick()
        waitText("কেনা দাম ৳ (প্রতিটা)")
        rule.onNodeWithText("ঠিক আছে").performClick()
        waitText("সর্বমোট মূল্য")
        rule.onNodeWithText("সেভ করুন", substring = true).performClick()
        rule.waitUntil(30000) { runBlocking { repo.outbox.first() }.any { it.kind == "purchase" && it.state == "done" } }
        rule.waitUntil(30000) { runBlocking { repo.products.first().first { it.e.name == name }.stock } == 1.0 }
        // সেভ হতেই কেনার পুরো পাতা খোলে (বিক্রির মতো)
        waitText("সেভ হয়েছে")
        waitText("মোট পরিমাণ")
        val sid = runBlocking { repo.outbox.first() }.first { it.kind == "purchase" && it.state == "done" && it.title == sup.e.name }.serverId!!
        // কেনা এডিট: পরিমাণ ১ থেকে ২, সেভে সার্ভারে বদলায় আর স্টক ২ হয়
        rule.runOnUiThread { nav.navigate("purchase-edit/$sid") }
        waitText("কেনা এডিট")
        waitText(name)
        rule.onNodeWithText(name).performClick()
        waitText("কেনা দাম ৳ (প্রতিটা)")
        rule.onNodeWithText("পরিমাণ").performTextReplacement("2")
        rule.onNodeWithText("ঠিক আছে").performClick()
        waitText("সর্বমোট মূল্য")
        rule.onNodeWithText("সেভ করুন", substring = true).performClick()
        rule.waitUntil(30000) {
            val r = runBlocking { repo.op("purchaseGet", kotlinx.serialization.json.buildJsonObject { put("id", kotlinx.serialization.json.JsonPrimitive(sid)) }, com.nexastock.app.data.PurchaseDetail.serializer()) }
            r is com.nexastock.app.data.Out.Ok && r.data.items.firstOrNull()?.qty == 2.0
        }
        rule.waitUntil(30000) { runBlocking { repo.syncNow(); repo.products.first().first { it.e.name == name }.stock } == 2.0 }
    }

    // ইংরেজি বাছলে লেখা ইংরেজিতে; যেসব বাংলা থেকে যায় সেগুলো লগে দেখায়
    @Test fun englishMode() {
        assumeTrue(BuildConfig.BASE_URL.startsWith("http://localhost"))
        val repo = App.repo(rule.activity)
        rule.runOnUiThread { repo.setLang("en") }
        waitText("Mobile number")
        rule.onNodeWithTag("phone").performTextInput("01700000000")
        rule.onNodeWithTag("password").performTextInput("demo1234")
        rule.onAllNodesWithText("Log in")[1].performClick()
        waitText("New sale")
        rule.waitUntil(30000) { runBlocking { repo.products.first().isNotEmpty() } && !repo.sync.value.running }
        val nav = MainActivity.lastNav!!
        val left = sortedSetOf<String>()
        fun scan(route: String, expect: String) {
            rule.runOnUiThread { nav.navigate(route) }
            waitText(expect, 30000)
            rule.waitForIdle()
            rule.onAllNodes(androidx.compose.ui.test.isRoot()).fetchSemanticsNodes().forEach { root ->
                fun walk(n: androidx.compose.ui.semantics.SemanticsNode) {
                    (n.config.getOrElseNullable(androidx.compose.ui.semantics.SemanticsProperties.Text) { null } ?: emptyList()).forEach { t: androidx.compose.ui.text.AnnotatedString -> if (Regex("[\u0980-\u09F2\u09F4-\u09FF]").containsMatchIn(t.text)) left.add("$route | ${t.text}") }
                    n.children.forEach { walk(it) }
                }
                walk(root)
            }
        }
        scan("home", "New sale")
        scan("sale", "Add item")
        scan("products", "Products")
        scan("dues", "Due book")
        scan("sales", "Sales list")
        scan("purchase/new", "New purchase")
        scan("reports", "Reports")
        scan("pl", "Net profit")
        scan("daybook", "Day Book")
        scan("settings", "Settings")
        left.forEach { println("BANGLA_LEFT $it") }
        rule.runOnUiThread { repo.setLang("bn") }
    }
}
