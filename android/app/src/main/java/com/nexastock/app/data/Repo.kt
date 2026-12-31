package com.nexastock.app.data

import android.content.Context
import androidx.room.Room
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import com.nexastock.app.data.db.AppDb
import com.nexastock.app.data.db.MetaE
import com.nexastock.app.data.db.OutE
import com.nexastock.app.data.db.PartyE
import com.nexastock.app.data.db.ProductE
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.builtins.nullable
import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID
import java.util.concurrent.TimeUnit

data class SyncState(
    val running: Boolean = false,
    val lastOk: Long = 0,
    val error: String? = null,
)

// একটা প্রোডাক্ট, সিঙ্ক না হওয়া বিক্রি বাদ দিয়ে এখনকার স্টকসহ
data class Product(val e: ProductE, val stock: Double) : com.nexastock.core.Searchable {
    override val name get() = e.name
    override val code get() = e.code
    override val s get() = e.s
    override val stockForSort get() = stock
    override val isService get() = e.isService
    val isLow get() = !e.isService && (stock <= 0 || (e.lowStock != null && stock <= e.lowStock))
}

// একজন পার্টি, সিঙ্ক না হওয়া বাকি বিক্রি/আদায় মিলিয়ে ব্যালান্স
data class Party(val e: PartyE, val balance: Long) : com.nexastock.core.Searchable {
    override val name get() = e.name
    override val code get() = e.phone
    override val s get() = e.s.lowercase()
    override val stockForSort get() = 0.0
    override val isService get() = true
}

fun todayDhaka(): String = LocalDate.now(ZoneId.of("Asia/Dhaka")).toString()

class Repo(private val ctx: Context) {
    private val prefs = ctx.getSharedPreferences("nexastock", Context.MODE_PRIVATE)

    // অ্যাপের ভাষা ("bn"/"en") আর চেহারা ("light"/"dark"/"system"), ফোনেই থাকে
    private val _lang = MutableStateFlow(prefs.getString("lang", "bn") ?: "bn")
    val lang: StateFlow<String> = _lang
    private val _theme = MutableStateFlow(prefs.getString("theme", "light") ?: "light")
    val theme: StateFlow<String> = _theme
    fun setLang(l: String) {
        prefs.edit().putString("lang", l).apply()
        com.nexastock.app.ui.I18n.setLang(l)
        _lang.value = l
        if (token != null) syncNow() // সার্ভারের লেখা (ক্যাটাগরি ইত্যাদি) নতুন ভাষায়
    }
    fun setTheme(t: String) {
        prefs.edit().putString("theme", t).apply()
        _theme.value = t
    }
    val db: AppDb = Room.databaseBuilder(ctx, AppDb::class.java, "nexastock.db").fallbackToDestructiveMigration().build()
    val api = Api { prefs.getString("token", null) }
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val lock = Mutex()

    val token: String? get() = prefs.getString("token", null)

    private val _me = MutableStateFlow(prefs.getString("me", null)?.let { runCatching { json.decodeFromString(Me.serializer(), it) }.getOrNull() })
    val me: StateFlow<Me?> = _me

    private val _loggedIn = MutableStateFlow(token != null)
    val loggedIn: StateFlow<Boolean> = _loggedIn

    private val _sync = MutableStateFlow(SyncState(lastOk = prefs.getLong("lastOk", 0)))
    val sync: StateFlow<SyncState> = _sync

    val outbox = db.outbox().observe()

    // সিঙ্ক না হওয়া কাজে কোন মালের স্টক কতটা বদলাবে (বিক্রি -, কেনা +, বিক্রি ফেরত +, কেনা ফেরত -)
    private val pendingQty: Flow<Map<String, Double>> = outbox.map { list ->
        val m = HashMap<String, Double>()
        for (o in list) {
            if (o.state == "done") continue
            val sign = stockSign(o.kind)
            if (sign == 0.0) continue
            val obj = runCatching { json.parseToJsonElement(o.payload).jsonObject }.getOrNull() ?: continue
            for (it in obj["items"]?.jsonArray ?: continue) {
                val i = it.jsonObject
                val pid = i["productId"]?.jsonPrimitive?.contentOrNull ?: continue
                val q = i["qty"]?.jsonPrimitive?.doubleOrNull ?: continue
                m[pid] = (m[pid] ?: 0.0) - sign * q
            }
        }
        m
    }

    val products: Flow<List<Product>> = db.products().observe().combine(pendingQty) { list, pend ->
        list.map { Product(it, it.stock - (pend[it.id] ?: 0.0)) } // pend-এ মাইনাস মানে স্টক বাড়বে
    }

    // সিঙ্ক না হওয়া কাজে পার্টির ব্যালান্স কতটা বদলাবে (OutE.due-তে রাখা থাকে)
    private val pendingBal: Flow<Map<String, Long>> = outbox.map { list ->
        val m = HashMap<String, Long>()
        for (o in list) {
            if (o.state == "done" || o.partyId == null) continue
            m[o.partyId] = (m[o.partyId] ?: 0) + o.due
        }
        m
    }

    val parties: Flow<List<Party>> = db.parties().observe().combine(pendingBal) { list, pend ->
        list.map { Party(it, it.balance + (pend[it.id] ?: 0)) }
    }

    // ---------- লগইন ----------

    suspend fun login(phone: String, password: String): String? {
        return when (val r = api.post("/api/app/login", LoginReq.serializer(), LoginReq(phone, password), LoginResp.serializer())) {
            is Out.Ok -> {
                prefs.edit().putString("token", r.data.token).apply()
                // অন্য ইউজার/দোকানে ঢুকলে আগের দোকানের কপি মুছে নতুন করে আনা
                when (val m = api.get("/api/app/me", Me.serializer())) {
                    is Out.Ok -> {
                        val old = _me.value
                        if (old != null && (old.shop.id != m.data.shop.id || old.user.id != m.data.user.id)) clearLocal(keepOutbox = false)
                        saveMe(m.data)
                    }
                    else -> {}
                }
                _loggedIn.value = true
                syncNow()
                null
            }
            is Out.Fail -> r.message
            is Out.Offline -> "নেট সংযোগ নেই। লগইনের জন্য একবার নেট লাগবে।"
            Out.NeedLogin -> "মোবাইল নম্বর বা পাসওয়ার্ড মিলছে না"
        }
    }

    suspend fun logout() {
        api.post("/api/app/logout", kotlinx.serialization.json.JsonObject.serializer(), kotlinx.serialization.json.JsonObject(emptyMap()), kotlinx.serialization.json.JsonElement.serializer().nullable)
        prefs.edit().remove("token").apply()
        clearLocal(keepOutbox = false)
        prefs.edit().remove("me").remove("lastOk").apply()
        _me.value = null
        _loggedIn.value = false
    }

    suspend fun openCount(): Int = db.outbox().openCount()

    private suspend fun clearLocal(keepOutbox: Boolean) {
        db.products().clear()
        db.parties().clear()
        db.meta().clear()
        if (!keepOutbox) db.outbox().clear()
    }

    private fun saveMe(m: Me) {
        prefs.edit().putString("me", json.encodeToString(Me.serializer(), m)).apply()
        _me.value = m
    }

    private fun needLogin() {
        // সেশন শেষ: টোকেন মুছি, কিন্তু সিঙ্ক না হওয়া কাজ রেখে দিই; আবার লগইন করলে পাঠানো হবে
        prefs.edit().remove("token").apply()
        _loggedIn.value = false
    }

    // ---------- সিঙ্ক ----------

    fun syncNow() {
        scope.launch { sync() }
    }

    fun scheduleSync(ctx: Context) {
        val c = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
        WorkManager.getInstance(ctx).enqueueUniqueWork(
            "sync-now",
            ExistingWorkPolicy.REPLACE,
            OneTimeWorkRequestBuilder<SyncWorker>().setConstraints(c).setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS).build(),
        )
    }

    fun schedulePeriodic(ctx: Context) {
        val c = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(
            "sync-periodic",
            ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<SyncWorker>(15, TimeUnit.MINUTES).setConstraints(c).build(),
        )
    }

    // true = সব ঠিকঠাক (বা আর চেষ্টার দরকার নেই), false = নেট সমস্যা, পরে আবার
    suspend fun sync(): Boolean = lock.withLock {
        if (token == null) return false
        _sync.value = _sync.value.copy(running = true, error = null)
        val ok = try {
            push() && pull()
        } catch (e: Exception) {
            _sync.value = _sync.value.copy(error = e.message)
            false
        }
        val now = System.currentTimeMillis()
        if (ok) prefs.edit().putLong("lastOk", now).apply()
        _sync.value = _sync.value.copy(running = false, lastOk = if (ok) now else _sync.value.lastOk)
        db.outbox().pruneDone(now - 7 * 86400000L)
        ok
    }

    private fun offline(msg: String): Boolean {
        _sync.value = _sync.value.copy(error = msg)
        return false
    }

    private suspend fun push(): Boolean {
        for (o in db.outbox().pending()) {
            val path = KIND_PATH[o.kind]
            if (path == null) { db.outbox().upsert(o.copy(state = "failed", error = "অজানা কাজ")); continue }
            when (val r = api.postJson(path, o.payload, JsonObject.serializer())) {
                is Out.Ok -> {
                    val d = r.data
                    val sid = d["id"]?.jsonPrimitive?.contentOrNull
                    val no = listOf("invoiceNo", "billNo", "returnNo", "receiptNo").firstNotNullOfOrNull { d[it]?.jsonPrimitive?.intOrNull }
                    db.outbox().upsert(o.copy(state = "done", error = null, serverId = sid, number = no, tries = o.tries + 1))
                }
                // নিয়মে আটকেছে (যেমন কেনা দামের চেয়ে কম, স্টক নেই): ব্যবহারকারী ঠিক করে আবার পাঠাবে
                is Out.Fail -> db.outbox().upsert(o.copy(state = "failed", error = r.message, tries = o.tries + 1))
                is Out.Offline -> return offline(r.message)
                Out.NeedLogin -> { needLogin(); return offline("আবার লগইন করুন") }
            }
        }
        return true
    }

    private suspend fun pull(): Boolean {
        val m = when (val r = api.get("/api/app/me", Me.serializer())) {
            is Out.Ok -> r.data
            is Out.Offline -> return offline(r.message)
            is Out.Fail -> return offline(r.message)
            Out.NeedLogin -> { needLogin(); return offline("আবার লগইন করুন") }
        }
        val old = _me.value
        saveMe(m)
        // কেনা দাম দেখার অনুমতি বদলালে পুরো তালিকা আবার
        val full = old == null || old.seeCost != m.seeCost || old.shop.id != m.shop.id
        val since = if (full) null else db.meta().get("catalogAt")
        val path = "/api/products/catalog" + (since?.let { "?since=" + java.net.URLEncoder.encode(it, "UTF-8") } ?: "")
        when (val r = api.get(path, CatalogResp.serializer(), wrapped = false)) {
            is Out.Ok -> {
                val items = r.data.items.map { it.toE() }
                if (since == null) db.products().replaceAll(items.filter { it.active })
                else {
                    db.products().upsert(items.filter { it.active })
                    val gone = items.filter { !it.active }.map { it.id }
                    if (gone.isNotEmpty()) db.products().delete(gone)
                }
                db.meta().put(MetaE("catalogAt", r.data.at))
            }
            is Out.Offline -> return offline(r.message)
            is Out.Fail -> return offline(r.message)
            Out.NeedLogin -> { needLogin(); return offline("আবার লগইন করুন") }
        }
        when (val r = api.get("/api/app/parties", PartiesResp.serializer())) {
            is Out.Ok -> db.parties().replaceAll(r.data.items.map { PartyE(it.id, it.type, it.name, it.phone, it.address, it.category, it.balance, it.s) })
            is Out.Offline -> return offline(r.message)
            is Out.Fail -> return offline(r.message)
            Out.NeedLogin -> { needLogin(); return offline("আবার লগইন করুন") }
        }
        if (m.can("expense")) {
            (api.get("/api/app/expenses?from=" + todayDhaka(), ExpensesResp.serializer()) as? Out.Ok<ExpensesResp>)?.let {
                db.meta().put(MetaE("expenseCats", json.encodeToString(kotlinx.serialization.builtins.ListSerializer(Category.serializer()), it.data.categories)))
            }
        }
        if (m.can("reports")) {
            (api.get("/api/app/summary", Summary.serializer().nullable) as? Out.Ok<Summary?>)?.data?.let {
                db.meta().put(MetaE("summary", json.encodeToString(Summary.serializer(), it)))
            }
        }
        return true
    }

    suspend fun meta(key: String): String? = db.meta().get(key)

    // বিক্রির ড্রাফট ফোনে থাকে (অ্যাপ বন্ধ হলেও), ওয়েবের localStorage-এর মতো
    fun loadText(key: String): String? = prefs.getString(key, null)
    fun saveText(key: String, value: String?) {
        prefs.edit().apply { if (value == null) remove(key) else putString(key, value) }.apply()
    }

    suspend fun expenseCategories(): List<Category> =
        meta("expenseCats")?.let { runCatching { json.decodeFromString(kotlinx.serialization.builtins.ListSerializer(Category.serializer()), it) }.getOrNull() } ?: emptyList()

    suspend fun summary(): Summary? = meta("summary")?.let { runCatching { json.decodeFromString(Summary.serializer(), it) }.getOrNull() }

    // ---------- নতুন কাজ (নেট ছাড়াও) ----------

    // যেকোনো কাজ ফোনে জমা রাখা; নেট এলে সার্ভারে যায়। due = পার্টির ব্যালান্সে কতটা বদলাবে।
    suspend fun queue(kind: String, clientKey: String, payload: String, title: String, amount: Long, due: Long, date: String?, partyId: String?) {
        val old = db.outbox().get(clientKey)
        db.outbox().upsert(
            OutE(
                clientKey = clientKey, kind = kind, payload = payload,
                createdAt = old?.createdAt ?: System.currentTimeMillis(), state = "pending", error = null, serverId = null, number = null,
                title = title, amount = amount, due = due, date = date ?: todayDhaka(), partyId = partyId,
            ),
        )
        kick()
    }

    suspend fun queueSale(req: SaleReq, title: String, total: Long, due: Long) =
        queue("sale", req.clientKey, json.encodeToString(SaleReq.serializer(), req), title, total, due, req.date, req.partyId)

    suspend fun queueCollect(req: CollectReq, party: PartyE) {
        val eff = req.amount + req.discount
        queue("collect", req.clientKey, json.encodeToString(CollectReq.serializer(), req), party.name, req.amount, if (party.type == "customer") -eff else req.amount, req.date, party.id)
    }

    suspend fun queueExpense(req: ExpenseReq, title: String) =
        queue("expense", req.clientKey, json.encodeToString(ExpenseReq.serializer(), req), title, req.amount, 0, req.date, null)

    suspend fun retry(key: String) {
        db.outbox().get(key)?.let { db.outbox().upsert(it.copy(state = "pending", error = null)) }
        kick()
    }

    suspend fun discard(key: String) = db.outbox().delete(key)

    suspend fun outItem(key: String): OutE? = db.outbox().get(key)

    private fun kick() {
        syncNow()
        scheduleSync(ctx)
    }

    // ---------- শুধু নেট থাকলে ----------

    suspend fun newCustomer(name: String, phone: String?, type: String = "customer"): Out<PartyJ> {
        val r = api.post("/api/app/parties", NewPartyReq.serializer(), NewPartyReq(type = type, name = name, phone = phone), PartyJ.serializer())
        if (r is Out.Ok) db.parties().upsert(listOf(PartyE(r.data.id, r.data.type, r.data.name, r.data.phone, r.data.address, r.data.category, r.data.balance, r.data.s)))
        if (r is Out.NeedLogin) needLogin()
        return r
    }

    suspend fun salesList(from: String, to: String, q: String = "", offset: Int = 0): Out<SalesList> {
        val qs = "from=$from&to=$to&offset=$offset&limit=50" + if (q.isNotBlank()) "&q=" + java.net.URLEncoder.encode(q, "UTF-8") else ""
        return api.get("/api/app/sales?$qs", SalesList.serializer()).also { if (it is Out.NeedLogin) needLogin() }
    }

    suspend fun saleDetail(id: String): Out<SaleDetail> = api.get("/api/app/sales/$id", SaleDetail.serializer()).also { if (it is Out.NeedLogin) needLogin() }

    suspend fun ledger(partyId: String): Out<LedgerResp> = api.get("/api/app/ledger/$partyId", LedgerResp.serializer()).also { if (it is Out.NeedLogin) needLogin() }

    suspend fun expenses(from: String, to: String): Out<ExpensesResp> = api.get("/api/app/expenses?from=$from&to=$to", ExpensesResp.serializer()).also { if (it is Out.NeedLogin) needLogin() }

    suspend fun refreshSummary(from: String? = null, to: String? = null): Out<Summary?> {
        val qs = if (from != null && to != null) "?from=$from&to=$to" else ""
        val r = api.get("/api/app/summary$qs", Summary.serializer().nullable)
        if (r is Out.Ok && r.data != null && qs.isEmpty()) db.meta().put(MetaE("summary", json.encodeToString(Summary.serializer(), r.data)))
        if (r is Out.NeedLogin) needLogin()
        return r
    }

    // শুধু নেট থাকলে চলে এমন কাজ (রিপোর্ট, বিস্তারিত, এডিট)
    suspend fun <T> op(name: String, body: JsonObject = JsonObject(emptyMap()), ser: KSerializer<T>): Out<T> =
        api.op(name, body, ser).also { if (it is Out.NeedLogin) needLogin() }

    suspend fun putMeta(key: String, value: String) = db.meta().put(MetaE(key, value))

    companion object {
        fun newKey(): String = UUID.randomUUID().toString()

        // কোন কাজ সার্ভারের কোথায় যায় (সবগুলো client_key দিয়ে একবারই সেভ হয়)
        val KIND_PATH = mapOf(
            "sale" to "/api/app/sales",
            "collect" to "/api/app/collect",
            "expense" to "/api/app/expenses",
            "purchase" to "/api/purchases",
            "return" to "/api/returns",
            "preturn" to "/api/purchase-returns",
            "quote" to "/api/quotations",
            "order" to "/api/orders",
        )

        fun stockSign(kind: String): Double = when (kind) {
            "sale", "preturn" -> -1.0
            "purchase", "return" -> 1.0
            else -> 0.0
        }

        val KIND_LABEL = mapOf(
            "sale" to "বিক্রি", "collect" to "আদায়", "expense" to "খরচ", "purchase" to "কেনা",
            "return" to "বিক্রি ফেরত", "preturn" to "কেনা ফেরত", "quote" to "কোটেশন", "order" to "অর্ডার",
        )
    }
}

fun CatalogItem.toE() = ProductE(id, name, code, unit, salePrice, wholesalePrice, mrp, discount, discountPct, purchasePrice, stock, isService, active, info, lowStock, s)
