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
import kotlinx.serialization.builtins.serializer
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

    // সিঙ্ক না হওয়া বিক্রিতে কোন মাল কতটা গেছে
    private val pendingQty: Flow<Map<String, Double>> = outbox.map { list ->
        val m = HashMap<String, Double>()
        for (o in list) {
            if (o.kind != "sale" || o.state == "done") continue
            val r = runCatching { json.decodeFromString(SaleReq.serializer(), o.payload) }.getOrNull() ?: continue
            for (i in r.items) m[i.productId] = (m[i.productId] ?: 0.0) + i.qty
        }
        m
    }

    val products: Flow<List<Product>> = db.products().observe().combine(pendingQty) { list, pend ->
        list.map { Product(it, it.stock - (pend[it.id] ?: 0.0)) }
    }

    // ব্যালান্সে সিঙ্ক না হওয়া বাকি বিক্রি যোগ আর আদায় বাদ
    private val pendingBal: Flow<Map<String, Long>> = outbox.map { list ->
        val m = HashMap<String, Long>()
        for (o in list) {
            if (o.state == "done" || o.partyId == null) continue
            when (o.kind) {
                "sale" -> m[o.partyId] = (m[o.partyId] ?: 0) + o.due
                "collect" -> {
                    val r = runCatching { json.decodeFromString(CollectReq.serializer(), o.payload) }.getOrNull() ?: continue
                    val eff = r.amount + r.discount
                    m[o.partyId] = (m[o.partyId] ?: 0) + (if (o.due < 0) eff else -eff)
                }
            }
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
            val r: Out<Pair<String, Int>> = when (o.kind) {
                "sale" -> when (val x = api.post("/api/app/sales", SaleReq.serializer(), json.decodeFromString(SaleReq.serializer(), o.payload), SaleResp.serializer())) {
                    is Out.Ok -> Out.Ok(x.data.id to x.data.invoiceNo)
                    is Out.Fail -> x
                    is Out.Offline -> x
                    Out.NeedLogin -> Out.NeedLogin
                }
                "collect" -> when (val x = api.post("/api/app/collect", CollectReq.serializer(), json.decodeFromString(CollectReq.serializer(), o.payload), CollectResp.serializer())) {
                    is Out.Ok -> Out.Ok(x.data.id to x.data.receiptNo)
                    is Out.Fail -> x
                    is Out.Offline -> x
                    Out.NeedLogin -> Out.NeedLogin
                }
                "expense" -> when (val x = api.post("/api/app/expenses", ExpenseReq.serializer(), json.decodeFromString(ExpenseReq.serializer(), o.payload), ExpenseResp.serializer())) {
                    is Out.Ok -> Out.Ok(x.data.id to 0)
                    is Out.Fail -> x
                    is Out.Offline -> x
                    Out.NeedLogin -> Out.NeedLogin
                }
                else -> Out.Fail("অজানা কাজ")
            }
            when (r) {
                is Out.Ok -> db.outbox().upsert(o.copy(state = "done", error = null, serverId = r.data.first, number = r.data.second, tries = o.tries + 1))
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

    suspend fun queueSale(req: SaleReq, title: String, total: Long, due: Long) {
        val old = db.outbox().get(req.clientKey)
        db.outbox().upsert(
            OutE(
                clientKey = req.clientKey, kind = "sale", payload = json.encodeToString(SaleReq.serializer(), req),
                createdAt = old?.createdAt ?: System.currentTimeMillis(), state = "pending", error = null, serverId = null, number = null,
                title = title, amount = total, due = due, date = req.date ?: todayDhaka(), partyId = req.partyId,
            ),
        )
        kick()
    }

    suspend fun queueCollect(req: CollectReq, party: PartyE) {
        // due-তে চিহ্ন রাখি: কাস্টমার হলে আদায়ে ব্যালান্স কমে (1), সাপ্লায়ারকে শোধে বাড়ে (-1)
        db.outbox().upsert(
            OutE(
                clientKey = req.clientKey, kind = "collect", payload = json.encodeToString(CollectReq.serializer(), req),
                createdAt = System.currentTimeMillis(), state = "pending", error = null, serverId = null, number = null,
                title = party.name, amount = req.amount, due = if (party.type == "customer") 1 else -1, date = req.date ?: todayDhaka(), partyId = party.id,
            ),
        )
        kick()
    }

    suspend fun queueExpense(req: ExpenseReq, title: String) {
        db.outbox().upsert(
            OutE(
                clientKey = req.clientKey, kind = "expense", payload = json.encodeToString(ExpenseReq.serializer(), req),
                createdAt = System.currentTimeMillis(), state = "pending", error = null, serverId = null, number = null,
                title = title, amount = req.amount, due = 0, date = req.date ?: todayDhaka(), partyId = null,
            ),
        )
        kick()
    }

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

    suspend fun newCustomer(name: String, phone: String?): Out<PartyJ> {
        val r = api.post("/api/app/parties", NewPartyReq.serializer(), NewPartyReq(name = name, phone = phone), PartyJ.serializer())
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

    companion object {
        fun newKey(): String = UUID.randomUUID().toString()
    }
}

fun CatalogItem.toE() = ProductE(id, name, code, unit, salePrice, wholesalePrice, mrp, discount, discountPct, purchasePrice, stock, isService, active, info, lowStock, s)
