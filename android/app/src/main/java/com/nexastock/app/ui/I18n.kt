package com.nexastock.app.ui

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.TextUnit
import com.nexastock.core.Fmt
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.util.concurrent.ConcurrentHashMap

// বাংলা লেখা -> ইংরেজি। অভিধান ওয়েবের i18n-en.json আর অ্যাপের নিজের শব্দ (assets/i18n-en.json)।
// পুরো লেখা না মিললে বাংলা অংশগুলো আলাদা করে, শব্দ ধরে সবচেয়ে লম্বা মিল খোঁজে।
object I18n {
    @Volatile var en = false
        private set
    private var dict: Map<String, String> = emptyMap()
    private val cache = ConcurrentHashMap<String, String>()
    private val run = Regex("[\\u0980-\\u09E5\\u09F0-\\u09FF][\\u0980-\\u09E5\\u09F0-\\u09FF ,।?!:/\\-]*")

    fun init(ctx: Context, lang: String) {
        if (dict.isEmpty()) {
            dict = runCatching {
                val txt = ctx.assets.open("i18n-en.json").bufferedReader().use { it.readText() }
                Json.parseToJsonElement(txt).jsonObject.mapValues { it.value.jsonPrimitive.content }
            }.getOrDefault(emptyMap())
        }
        setLang(lang)
    }

    fun setLang(lang: String) {
        en = lang == "en"
        Fmt.bangla = !en
        cache.clear()
    }

    fun t(s: String): String {
        if (!en || s.isEmpty()) return s
        return cache.getOrPut(s) { translate(s) }
    }

    private fun look(p: String): String? = dict[p] ?: dict[p.trimEnd(':', '।', ',', '?', '-', ' ')]?.let { it + p.substring(p.trimEnd(':', '।', ',', '?', '-', ' ').length) }

    private fun translate(s: String): String {
        dict[s]?.let { return it }
        dict[s.trim()]?.let { return s.takeWhile { c -> c == ' ' } + it + s.takeLastWhile { c -> c == ' ' } }
        val out = run.replace(s) { m ->
            val raw = m.value
            val core = raw.trimEnd()
            val tail = raw.substring(core.length)
            (look(core) ?: words(core) ?: core) + tail
        }
        return Fmt.enDigits(out)
    }

    // শব্দ ধরে সবচেয়ে লম্বা মিল; কোনো শব্দ না মিললে পুরো অংশ বাংলাই থাকে (আধা বাংলা আধা ইংরেজি বাক্য নয়)
    private fun words(core: String): String? {
        val w = core.split(' ').filter { it.isNotEmpty() }
        val res = ArrayList<String>()
        var i = 0
        while (i < w.size) {
            var hit: String? = null
            var j = w.size
            while (j > i) {
                hit = look(w.subList(i, j).joinToString(" "))
                if (hit != null) break
                j--
            }
            if (hit == null) return null
            if (hit.isNotEmpty()) res.add(hit)
            i = j
        }
        return res.joinToString(" ")
    }
}

// সব লেখা এখান দিয়ে যায়, তাই ইংরেজি বাছলে নিজে থেকেই অনুবাদ হয়
@Composable
fun Text(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = Color.Unspecified,
    fontSize: TextUnit = TextUnit.Unspecified,
    fontStyle: FontStyle? = null,
    fontWeight: FontWeight? = null,
    fontFamily: FontFamily? = null,
    letterSpacing: TextUnit = TextUnit.Unspecified,
    textDecoration: TextDecoration? = null,
    textAlign: TextAlign? = null,
    lineHeight: TextUnit = TextUnit.Unspecified,
    overflow: TextOverflow = TextOverflow.Clip,
    softWrap: Boolean = true,
    maxLines: Int = Int.MAX_VALUE,
    minLines: Int = 1,
    onTextLayout: ((TextLayoutResult) -> Unit)? = null,
    style: TextStyle = androidx.compose.material3.LocalTextStyle.current,
) = androidx.compose.material3.Text(
    I18n.t(text), modifier, color, fontSize, fontStyle, fontWeight, fontFamily, letterSpacing, textDecoration, textAlign, lineHeight, overflow, softWrap, maxLines, minLines, onTextLayout, style,
)
