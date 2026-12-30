package com.nexastock.core

// প্রোডাক্ট/পার্টি খোঁজা: ওয়েবের broadSearch-এর মতো। প্রতিটা শব্দ যেকোনো ক্রমে নাম, কোড বা বাড়তি ঘরের
// কোথাও থাকলেই মেলে; সব শব্দ মিললে আগে; কোড হুবহু মিললে সবার আগে; তারপর স্টক থাকা মাল।
interface Searchable {
    val name: String
    val code: String?
    val s: String // সার্ভারের search_text (ছোট হাতের)
    val stockForSort: Double
    val isService: Boolean
}

object Search {
    fun norm(s: String): String =
        Fmt.enDigits(s).replace(Regex("[\u200b-\u200d\u2060\ufeff]"), "").lowercase().replace(Regex("\\s+"), " ").trim()

    data class Word(val w: String, val compact: String)

    fun words(q: String): List<Word> =
        norm(q).replace(Regex("[,;|]+"), " ").split(" ").filter { it.isNotEmpty() }.take(6)
            .map { Word(it, it.replace(Regex("[\\-./]"), "")) }

    fun <T : Searchable> search(items: Collection<T>, q: String, limit: Int = 200): List<T> {
        val ws = words(q)
        if (ws.isEmpty()) return emptyList()
        val t = norm(q)
        data class Sc(val p: T, val tier: Int, val score: Double, val first: Int)
        val out = ArrayList<Sc>()
        for (p in items) {
            val s = p.s.lowercase()
            val compactS = s.replace(Regex("[\\-./]"), "")
            var exact = 0
            var whole = 0.0
            var first = 0
            ws.forEachIndexed { k, (w, compact) ->
                val usable = ws.size == 1 || w.length >= 2
                val ok = usable && (s.contains(w) || (compact.isNotEmpty() && (s.contains(compact) || compactS.contains(compact))))
                if (ok) {
                    exact++
                    if (s.split(Regex("[^\\p{L}\\p{N}]+")).contains(w)) whole += 0.1
                    if (k == 0) first = 1
                }
            }
            if (exact == 0) continue
            val tier = when {
                (p.code ?: "").lowercase() == t -> 0
                exact == ws.size && norm(p.name).startsWith(t) -> 1
                exact == ws.size -> 2
                else -> 3
            }
            out.add(Sc(p, tier, exact + whole, first))
        }
        fun has(p: T) = if (p.isService || p.stockForSort > 0) 0 else 1
        fun qty(p: T) = if (p.isService) 0.0 else p.stockForSort
        return out.sortedWith(
            compareBy<Sc> { it.tier }
                .thenByDescending { it.score }
                .thenByDescending { it.first }
                .thenBy { has(it.p) }
                .thenByDescending { qty(it.p) }
                .thenBy { it.p.name },
        ).take(limit).map { it.p }
    }
}
