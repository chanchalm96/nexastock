package com.nexastock.app.ui

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color as AColor
import android.graphics.Paint
import android.graphics.Typeface
import android.os.Build
import android.provider.Settings
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Print
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.RadioButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.navigation.NavHostController
import com.nexastock.app.data.Out
import com.nexastock.app.data.Repo
import com.nexastock.app.data.SaleDetail
import com.nexastock.core.Fmt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.util.UUID

// ---------------- Bluetooth থার্মাল প্রিন্টার (ESC/POS) ----------------
// বাংলা লেখা প্রিন্টার নিজে চেনে না, তাই রসিদ ফোনে ছবি হিসেবে আঁকা হয়, তারপর ছবিটা প্রিন্টারে যায়।
object BtPrinter {
    private val SPP: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")

    fun address(repo: Repo): String? = repo.loadText("btPrinter")
    fun name(repo: Repo): String? = repo.loadText("btPrinterName")
    fun widthPx(repo: Repo): Int = if (repo.loadText("btWidth") == "80") 576 else 384

    fun needPermission(ctx: Context): Boolean =
        Build.VERSION.SDK_INT >= 31 && ContextCompat.checkSelfPermission(ctx, Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED

    private fun adapter(ctx: Context): BluetoothAdapter? = (ctx.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter

    @SuppressLint("MissingPermission")
    fun paired(ctx: Context): List<Pair<String, String>> {
        if (needPermission(ctx)) return emptyList()
        val a = adapter(ctx) ?: return emptyList()
        if (!a.isEnabled) return emptyList()
        return a.bondedDevices.orEmpty().map { (it.name ?: it.address) to it.address }.sortedBy { it.first }
    }

    fun enabled(ctx: Context) = adapter(ctx)?.isEnabled == true

    // ঠিক হলে null, না হলে ভুলের বার্তা
    @SuppressLint("MissingPermission")
    suspend fun print(ctx: Context, address: String, bmp: Bitmap): String? = withContext(Dispatchers.IO) {
        if (needPermission(ctx)) return@withContext "Bluetooth-এর অনুমতি দিন"
        val a = adapter(ctx) ?: return@withContext "এই ফোনে Bluetooth নেই"
        if (!a.isEnabled) return@withContext "ফোনের Bluetooth চালু করুন"
        val dev = runCatching { a.getRemoteDevice(address) }.getOrNull() ?: return@withContext "প্রিন্টার পাওয়া যায়নি"
        try {
            a.cancelDiscovery()
            dev.createRfcommSocketToServiceRecord(SPP).use { s ->
                s.connect()
                val out = s.outputStream
                out.write(byteArrayOf(0x1B, 0x40)) // শুরু
                val data = raster(bmp)
                var i = 0
                while (i < data.size) { val n = minOf(1024, data.size - i); out.write(data, i, n); out.flush(); i += n; Thread.sleep(15) }
                out.write(byteArrayOf(0x1B, 0x64, 4)) // কয়েক লাইন খালি
                out.write(byteArrayOf(0x1D, 0x56, 66, 0)) // কাটার থাকলে কাটে
                out.flush()
                Thread.sleep(400)
            }
            null
        } catch (e: Exception) {
            "প্রিন্টারে যাওয়া যায়নি। প্রিন্টার চালু আছে আর কাছে আছে কিনা দেখুন।"
        }
    }

    // GS v 0: সাদা-কালো ছবি, প্রতি বাইটে ৮ বিন্দু
    private fun raster(b: Bitmap): ByteArray {
        val w = b.width
        val h = b.height
        val wb = (w + 7) / 8
        val px = IntArray(w * h)
        b.getPixels(px, 0, w, 0, 0, w, h)
        val bos = ByteArrayOutputStream()
        // লম্বা রসিদ টুকরো টুকরো পাঠানো (কিছু প্রিন্টার এক বারে বেশি উচ্চতা নেয় না)
        var y0 = 0
        while (y0 < h) {
            val hh = minOf(240, h - y0)
            bos.write(byteArrayOf(0x1D, 0x76, 0x30, 0, (wb and 0xFF).toByte(), (wb shr 8).toByte(), (hh and 0xFF).toByte(), (hh shr 8).toByte()))
            for (y in y0 until y0 + hh) {
                for (xb in 0 until wb) {
                    var v = 0
                    for (bit in 0 until 8) {
                        val x = xb * 8 + bit
                        if (x < w) {
                            val c = px[y * w + x]
                            val lum = (AColor.red(c) * 299 + AColor.green(c) * 587 + AColor.blue(c) * 114) / 1000
                            if (lum < 140) v = v or (0x80 shr bit)
                        }
                    }
                    bos.write(v)
                }
            }
            y0 += hh
        }
        return bos.toByteArray()
    }
}

// রসিদ ছবিতে আঁকা: দোকানের নাম, বিল নং, লাইন, মোট
class ReceiptPainter(private val width: Int) {
    private val pad = 6
    private val inner = width - pad * 2
    private val ops = mutableListOf<(Canvas, Int) -> Int>() // আঁকে, উচ্চতা ফেরত দেয়
    private val base = if (width > 400) 24f else 20f

    private fun paint(size: Float, bold: Boolean) = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        color = AColor.BLACK
        textSize = size
        typeface = Typeface.create(Typeface.DEFAULT, if (bold) Typeface.BOLD else Typeface.NORMAL)
    }

    private fun layout(text: String, p: TextPaint, w: Int, align: Layout.Alignment) =
        StaticLayout.Builder.obtain(text, 0, text.length, p, w).setAlignment(align).setIncludePad(false).build()

    fun text(s: String, size: Float = base, bold: Boolean = false, center: Boolean = false) {
        if (s.isBlank()) return
        val l = layout(s, paint(size, bold), inner, if (center) Layout.Alignment.ALIGN_CENTER else Layout.Alignment.ALIGN_NORMAL)
        ops += { c, y -> c.save(); c.translate(pad.toFloat(), y.toFloat()); l.draw(c); c.restore(); l.height + 4 }
    }

    // বাঁয়ে লেখা, ডানে টাকা
    fun row(left: String, right: String, bold: Boolean = false, size: Float = base) {
        val p = paint(size, bold)
        val rw = p.measureText(right).toInt() + 8
        val l = layout(left, p, (inner - rw).coerceAtLeast(inner / 2), Layout.Alignment.ALIGN_NORMAL)
        ops += { c, y ->
            c.save(); c.translate(pad.toFloat(), y.toFloat()); l.draw(c); c.restore()
            c.drawText(right, (width - pad - p.measureText(right)), y - p.fontMetrics.ascent, p)
            l.height + 4
        }
    }

    fun line() {
        ops += { c, y -> val p = Paint().apply { color = AColor.BLACK; strokeWidth = 2f }; c.drawLine(pad.toFloat(), y + 6f, (width - pad).toFloat(), y + 6f, p); 14 }
    }

    fun gap(h: Int = 8) { ops += { _, _ -> h } }

    fun build(): Bitmap {
        // আগে উচ্চতা মাপা, তারপর আঁকা
        val probe = Canvas(Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888))
        var h = pad
        ops.forEach { h += it(probe, -10000) }
        val bmp = Bitmap.createBitmap(width, h + pad, Bitmap.Config.ARGB_8888)
        val c = Canvas(bmp)
        c.drawColor(AColor.WHITE)
        var y = pad
        ops.forEach { y += it(c, y) }
        return bmp
    }
}

fun saleReceipt(width: Int, shop: com.nexastock.app.data.ShopJ?, s: SaleDetail, method: (String) -> String): Bitmap {
    val t = I18n::t
    val r = ReceiptPainter(width)
    r.text(shop?.name ?: "NexaStock", size = if (width > 400) 32f else 26f, bold = true, center = true)
    shop?.address?.let { r.text(it, center = true) }
    shop?.phone?.let { r.text(t("মোবাইল") + ": " + it, center = true) }
    r.line()
    r.row(t("বিল নং") + " " + Fmt.bn(s.invoiceNo), Fmt.date(s.date))
    r.text(t("কাস্টমার") + ": " + (s.party?.name ?: s.customerName ?: t("নগদ বিক্রি")))
    s.party?.phone?.let { r.text(t("মোবাইল") + ": " + it) }
    r.line()
    s.items.forEach { i ->
        r.text(i.name, bold = true)
        r.row("  ${Fmt.qty(i.qty)} ${i.unit} × ${Fmt.tk(i.price)}" + (if (i.discount > 0) " −${Fmt.tk(i.discount)}" else ""), Fmt.tk(i.total))
    }
    r.line()
    r.row(t("মোট দাম"), Fmt.tk(s.subtotal))
    if (s.discount > 0) r.row(t("বিলে ছাড়"), "-" + Fmt.tk(s.discount))
    if (s.deliveryFee > 0) r.row(t("ডেলিভারি"), "+" + Fmt.tk(s.deliveryFee))
    r.row(t("সর্বমোট"), Fmt.tk(s.total), bold = true, size = if (width > 400) 28f else 23f)
    s.payments.forEach { r.row(t("জমা") + " (" + method(it.method) + ")", Fmt.tk(it.amount)) }
    if (s.due > 0) r.row(t("বাকি"), Fmt.tk(s.due), bold = true)
    s.note?.let { r.gap(); r.text(t("নোট") + ": " + it) }
    r.line()
    r.text(t("ধন্যবাদ, আবার আসবেন"), center = true)
    r.text("NexaStock", size = 16f, center = true)
    return r.build()
}

// বিক্রির পাতায় এক চাপে Bluetooth প্রিন্ট
@Composable
fun BtPrintButton(repo: Repo, nav: NavHostController, sale: SaleDetail, modifier: Modifier = Modifier) {
    val ctx = LocalContext.current
    val me by repo.me.collectAsState()
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf<String?>(null) }
    Column(modifier) {
        OutlinedButton(enabled = !busy, modifier = Modifier.fillMaxWidth(), onClick = {
            val addr = BtPrinter.address(repo)
            if (addr == null || BtPrinter.needPermission(ctx)) { nav.go("printer"); return@OutlinedButton }
            busy = true; msg = null
            scope.launch {
                val bmp = withContext(Dispatchers.Default) { saleReceipt(BtPrinter.widthPx(repo), me?.shop, sale) { m -> me?.methodLabel(m) ?: methodLabel(m) } }
                msg = BtPrinter.print(ctx, addr, bmp)
                busy = false
            }
        }) { Icon(Icons.Filled.Print, null); Text(if (busy) " প্রিন্ট হচ্ছে..." else " Bluetooth প্রিন্ট") }
        msg?.let { Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall) }
    }
}

// প্রিন্টার বাছা: ফোনের Bluetooth-এ আগে জোড়া (pair) করা যন্ত্রের তালিকা
@Composable
fun PrinterScreen(repo: Repo, nav: NavHostController) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var tick by remember { mutableIntStateOf(0) }
    var chosen by remember { mutableStateOf(BtPrinter.address(repo)) }
    var wide by remember { mutableStateOf(repo.loadText("btWidth") == "80") }
    var msg by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val perm = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { tick++ }
    val list = remember(tick) { BtPrinter.paired(ctx) }
    Column(Modifier.fillMaxSize()) {
        Top("এই ফোন: লক ও প্রিন্টার", nav)
        Column(Modifier.verticalScroll(rememberScrollState()).padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            AppLockRow(repo)
            Section {
                Text("Bluetooth থার্মাল প্রিন্টার", fontWeight = FontWeight.SemiBold)
                Text("প্রিন্টার চালু করে আগে ফোনের Bluetooth সেটিংসে জোড়া (pair) করুন, তারপর এখানে বাছুন। বাংলা লেখাও ঠিকমতো ছাপা হয়।", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                when {
                    BtPrinter.needPermission(ctx) -> Button(onClick = { if (Build.VERSION.SDK_INT >= 31) perm.launch(Manifest.permission.BLUETOOTH_CONNECT) }, modifier = Modifier.fillMaxWidth().padding(top = 8.dp)) { Text("Bluetooth-এর অনুমতি দিন") }
                    !BtPrinter.enabled(ctx) -> {
                        Text("ফোনের Bluetooth বন্ধ।", color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(top = 8.dp))
                        OutlinedButton(onClick = { runCatching { ctx.startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS)) } }) { Text("Bluetooth সেটিংস খুলুন") }
                        OutlinedButton(onClick = { tick++ }) { Text("আবার দেখুন") }
                    }
                    else -> {
                        if (list.isEmpty()) Text("কোনো জোড়া করা যন্ত্র নেই।", modifier = Modifier.padding(top = 8.dp))
                        list.forEach { (n, a) ->
                            Row(Modifier.fillMaxWidth().clickable { chosen = a; repo.saveText("btPrinter", a); repo.saveText("btPrinterName", n) }.padding(vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                                RadioButton(chosen == a, { chosen = a; repo.saveText("btPrinter", a); repo.saveText("btPrinterName", n) })
                                Column { Text(n); Text(a, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                            }
                            HorizontalDivider()
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.padding(top = 8.dp)) {
                            OutlinedButton(onClick = { runCatching { ctx.startActivity(Intent(Settings.ACTION_BLUETOOTH_SETTINGS)) } }) { Text("নতুন জোড়া করুন") }
                            OutlinedButton(onClick = { tick++ }) { Text("আবার দেখুন") }
                        }
                    }
                }
                Text("কাগজের মাপ", modifier = Modifier.padding(top = 10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(!wide, { wide = false; repo.saveText("btWidth", null) }, { Text("৫৮ মিমি") })
                    FilterChip(wide, { wide = true; repo.saveText("btWidth", "80") }, { Text("৮০ মিমি") })
                }
                Button(enabled = chosen != null && !busy, modifier = Modifier.fillMaxWidth().padding(top = 10.dp), onClick = {
                    val a = chosen ?: return@Button
                    busy = true; msg = null
                    scope.launch {
                        val r = ReceiptPainter(BtPrinter.widthPx(repo))
                        r.text("NexaStock", size = 28f, bold = true, center = true)
                        r.text(I18n.t("পরীক্ষার প্রিন্ট: বাংলা লেখা ঠিক আছে?"), center = true)
                        r.line(); r.row(I18n.t("সর্বমোট"), Fmt.tk(125050)); r.line()
                        msg = BtPrinter.print(ctx, a, r.build()) ?: I18n.t("প্রিন্টারে পাঠানো হয়েছে")
                        busy = false
                    }
                }) { Text("পরীক্ষার প্রিন্ট") }
                msg?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
            }
        }
    }
}
