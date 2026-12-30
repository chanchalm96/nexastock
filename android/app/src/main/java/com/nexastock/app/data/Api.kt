package com.nexastock.app.data

import com.nexastock.app.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.KSerializer
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.IOException
import java.util.concurrent.TimeUnit

// সার্ভারের উত্তর চার রকম: ঠিক আছে, ব্যবসার নিয়মে আটকেছে (বার্তাসহ), আবার লগইন লাগবে, নেট নেই/সার্ভার পাওয়া যায়নি
sealed interface Out<out T> {
    data class Ok<T>(val data: T) : Out<T>
    data class Fail(val message: String) : Out<Nothing>
    data object NeedLogin : Out<Nothing>
    data class Offline(val message: String) : Out<Nothing>
}

class Api(private val token: () -> String?) {
    companion object {
        // শুধু টেস্টে: নেট না থাকা দেখাতে
        @Volatile var baseOverride: String? = null
    }

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(30, TimeUnit.SECONDS)
        .build()
    private val base get() = (baseOverride ?: BuildConfig.BASE_URL).trimEnd('/')
    private val jsonType = "application/json; charset=utf-8".toMediaType()

    private fun req(path: String): Request.Builder {
        val b = Request.Builder().url(base + path).header("Accept", "application/json").header("User-Agent", "NexaStockAndroid/" + BuildConfig.VERSION_NAME)
        val t = token()
        val lang = if (com.nexastock.app.ui.I18n.en) "en" else "bn"
        b.header("Cookie", if (t != null) "nx_session=$t; nx_lang=$lang" else "nx_lang=$lang")
        return b
    }

    suspend fun <T> get(path: String, ser: KSerializer<T>, wrapped: Boolean = true): Out<T> = call(req(path).get().build(), ser, wrapped)

    suspend fun <B, T> post(path: String, bodySer: KSerializer<B>, body: B, ser: KSerializer<T>): Out<T> {
        val text = json.encodeToString(bodySer, body)
        return call(req(path).post(text.toRequestBody(jsonType)).build(), ser, true)
    }

    // যেকোনো JSON শরীর পাঠানো (op আর ওয়েবের পুরোনো API)
    suspend fun <T> postJson(path: String, body: String, ser: KSerializer<T>): Out<T> =
        call(req(path).post(body.toRequestBody(jsonType)).build(), ser, true)

    suspend fun <T> putJson(path: String, body: String, ser: KSerializer<T>): Out<T> =
        call(req(path).put(body.toRequestBody(jsonType)).build(), ser, true)

    suspend fun <T> op(name: String, body: kotlinx.serialization.json.JsonObject, ser: KSerializer<T>): Out<T> =
        postJson("/api/app/op/$name", body.toString(), ser)

    // ছবির মতো কাঁচা বাইট (দোকানের লোগো); না পেলে null
    suspend fun bytes(path: String): ByteArray? = withContext(Dispatchers.IO) {
        try { client.newCall(req(path).get().build()).execute().use { r -> if (r.isSuccessful) r.body?.bytes() else null } } catch (e: Exception) { null }
    }

    private suspend fun <T> call(r: Request, ser: KSerializer<T>, wrapped: Boolean): Out<T> = withContext(Dispatchers.IO) {
        try {
            client.newCall(r).execute().use { resp ->
                val text = resp.body?.string().orEmpty()
                if (resp.code == 401) return@withContext Out.NeedLogin
                val obj = runCatching { json.parseToJsonElement(text) as? JsonObject }.getOrNull()
                if (!wrapped) {
                    if (resp.isSuccessful && obj != null) return@withContext Out.Ok(json.decodeFromJsonElement(ser, obj))
                    return@withContext Out.Offline("সার্ভারে সমস্যা (${resp.code})")
                }
                if (obj == null) return@withContext Out.Offline("সার্ভারে সমস্যা (${resp.code})")
                val ok = obj["ok"]?.jsonPrimitive?.booleanOrNull == true
                if (ok) {
                    val data = obj["data"]
                    @Suppress("UNCHECKED_CAST")
                    if (data == null || data is kotlinx.serialization.json.JsonNull) return@withContext Out.Ok(null as T)
                    return@withContext Out.Ok(json.decodeFromJsonElement(ser, data))
                }
                if (obj["code"]?.jsonPrimitive?.contentOrNull == "login") return@withContext Out.NeedLogin
                val msg = obj["error"]?.jsonPrimitive?.contentOrNull ?: "কিছু একটা সমস্যা হয়েছে"
                if (msg == "আবার লগইন করুন") return@withContext Out.NeedLogin
                // 5xx হলে নেটের সমস্যার মতো ধরে পরে আবার চেষ্টা; 4xx হলে নিয়মে আটকেছে
                if (resp.code >= 500) Out.Offline(msg) else Out.Fail(msg)
            }
        } catch (e: IOException) {
            Out.Offline("নেট সংযোগ নেই")
        } catch (e: Exception) {
            Out.Offline(e.message ?: "সমস্যা হয়েছে")
        }
    }
}
