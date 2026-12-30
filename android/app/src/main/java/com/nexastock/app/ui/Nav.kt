@file:OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)
package com.nexastock.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.automirrored.outlined.AssignmentReturn
import androidx.compose.material.icons.automirrored.outlined.ListAlt
import androidx.compose.material.icons.automirrored.outlined.Logout
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.outlined.AccountBalanceWallet
import androidx.compose.material.icons.outlined.AddShoppingCart
import androidx.compose.material.icons.outlined.EventBusy
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Assessment
import androidx.compose.material.icons.outlined.Book
import androidx.compose.material.icons.outlined.Calculate
import androidx.compose.material.icons.outlined.Groups
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.LocalShipping
import androidx.compose.material.icons.outlined.Payments
import androidx.compose.material.icons.outlined.PhotoCamera
import androidx.compose.material.icons.outlined.PendingActions
import androidx.compose.material.icons.outlined.PointOfSale
import androidx.compose.material.icons.outlined.RequestQuote
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.outlined.ShoppingCart
import androidx.compose.material.icons.outlined.SupportAgent
import androidx.compose.material.icons.outlined.TrendingUp
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.nexastock.app.BuildConfig
import com.nexastock.app.data.Repo
import com.nexastock.app.ui.theme.Brand
import com.nexastock.app.ui.theme.BrandDark
import kotlinx.coroutines.launch

private data class Tab(val route: String, val label: String, val icon: ImageVector)

private val tabs = listOf(
    Tab("home", "হোম", Icons.Outlined.Home),
    Tab("products", "প্রোডাক্ট", Icons.Outlined.Inventory2),
    Tab("sale", "বিক্রি", Icons.Filled.Add),
    Tab("sales", "সব বিক্রি", Icons.AutoMirrored.Outlined.ListAlt),
    Tab("dues", "বাকি", Icons.Outlined.Book),
)

fun NavHostController.go(route: String) = navigate(route) { launchSingleTop = true }

fun NavHostController.tab(route: String) = navigate(route) {
    popUpTo(graph.findStartDestination().id) { saveState = true }
    launchSingleTop = true
    restoreState = true
}

// পাশের মেনু খোলার উপায় (হোমের উপরের বার থেকে)
val LocalOpenDrawer = compositionLocalOf<() -> Unit> { {} }

private data class MenuItem(val label: String, val icon: ImageVector, val route: String, val show: Boolean = true)

@Composable
fun NexaApp(repo: Repo) {
    val loggedIn by repo.loggedIn.collectAsState()
    if (!loggedIn) {
        LoginScreen(repo)
        return
    }
    val me by repo.me.collectAsState()
    val nav = rememberNavController()
    com.nexastock.app.MainActivity.lastNav = nav
    val entry by nav.currentBackStackEntryAsState()
    val current = entry?.destination?.route
    val drawer = rememberDrawerState(DrawerValue.Closed)
    val scope = rememberCoroutineScope()
    val m = me
    fun can(a: String) = m?.can(a) == true
    val groups = listOf(
        "বিক্রি" to listOf(
            MenuItem("নতুন বিক্রি", Icons.Outlined.PointOfSale, "sale"),
            MenuItem("বিক্রির তালিকা", Icons.AutoMirrored.Outlined.ListAlt, "sales"),
            MenuItem("খাতার ছবি থেকে বিক্রি", Icons.Outlined.PhotoCamera, "photo/sale"),
            MenuItem("বিক্রি ফেরত", Icons.AutoMirrored.Outlined.AssignmentReturn, "returns"),
            MenuItem("কোটেশন", Icons.Outlined.RequestQuote, "quotes"),
            MenuItem("সেলস অর্ডার", Icons.Outlined.PendingActions, "orders/sale"),
        ),
        "কেনা" to listOf(
            MenuItem("নতুন কেনা", Icons.Outlined.ShoppingCart, "purchase/new", can("purchase")),
            MenuItem("কেনার তালিকা", Icons.AutoMirrored.Filled.ReceiptLong, "purchases", can("purchase")),
            MenuItem("খাতার ছবি থেকে কেনা", Icons.Outlined.PhotoCamera, "photo/purchase", can("purchase")),
            MenuItem("সাপ্লায়ারকে মাল ফেরত", Icons.Outlined.LocalShipping, "purchase/return", can("purchase")),
            MenuItem("পারচেজ অর্ডার", Icons.Outlined.PendingActions, "orders/purchase", can("purchase")),
            MenuItem("কী কিনতে হবে", Icons.Outlined.AddShoppingCart, "restock", can("reports")),
        ),
        "হিসাব" to listOf(
            MenuItem("বাকির খাতা", Icons.Outlined.Book, "dues"),
            MenuItem("খরচ", Icons.Outlined.Payments, "expense", can("expense")),
            MenuItem("ক্যাশ মিলানো", Icons.Outlined.AccountBalanceWallet, "cash", can("reports")),
            MenuItem("Day Book (দিনের হিসাব)", Icons.Outlined.Calculate, "daybook", can("reports")),
            MenuItem("লাভ-ক্ষতি", Icons.Outlined.TrendingUp, "pl", can("reports")),
            MenuItem("রিপোর্ট", Icons.Outlined.Assessment, "reports", can("reports")),
        ),
        "ম্যানেজমেন্ট" to listOf(
            MenuItem("প্রোডাক্ট", Icons.Outlined.Inventory2, "products"),
            MenuItem("কাস্টমার ও সাপ্লায়ার", Icons.Outlined.Groups, "parties"),
            MenuItem("Excel থেকে প্রোডাক্ট আনা", Icons.Outlined.Inventory2, "import/products", can("editProducts")),
            MenuItem("Excel থেকে কাস্টমার/সাপ্লায়ার আনা", Icons.Outlined.Groups, "import/parties", can("purchase")),
            MenuItem("মেয়াদ শেষের মাল", Icons.Outlined.EventBusy, "expiry"),
            MenuItem("কে কী বদলাল", Icons.Outlined.History, "activity", can("users")),
            MenuItem("ইউজার", Icons.Outlined.Groups, "users", can("users")),
            MenuItem("সেটিংস", Icons.Outlined.Settings, "settings"),
            MenuItem("এই ফোন: লক ও প্রিন্টার", Icons.Outlined.Lock, "printer"),
            MenuItem("আমার অ্যাকাউন্ট", Icons.Outlined.SupportAgent, "account"),
            MenuItem("সাবস্ক্রিপশন", Icons.Outlined.Payments, "subscription", can("subscription")),
            MenuItem("সাপোর্ট", Icons.Outlined.SupportAgent, "support"),
        ),
    )
    ModalNavigationDrawer(
        drawerState = drawer,
        gesturesEnabled = current == "home",
        drawerContent = {
            ModalDrawerSheet {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    Column(
                        Modifier.fillMaxWidth().background(Brush.linearGradient(listOf(Brand, BrandDark))).padding(20.dp),
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(56.dp).background(Color.White.copy(alpha = 0.25f), CircleShape), contentAlignment = Alignment.Center) {
                                Text((m?.shop?.name ?: "N").take(1), color = Color.White, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                            }
                            Spacer(Modifier.weight(1f))
                            PrefToggles(repo, tint = Color.White, border = Color.White.copy(alpha = 0.6f))
                        }
                        Spacer(Modifier.height(10.dp))
                        Text(m?.shop?.name ?: "NexaStock", color = Color.White, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                        Text("${m?.user?.name ?: ""} · ${m?.roleLabel ?: ""}", color = Color.White.copy(alpha = 0.9f))
                    }
                    groups.forEach { (head, items) ->
                        val vis = items.filter { it.show }
                        if (vis.isEmpty()) return@forEach
                        Text(head, style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(start = 20.dp, top = 14.dp, bottom = 4.dp))
                        vis.forEach { it2 ->
                            Row(
                                Modifier.fillMaxWidth().clickable {
                                    scope.launch { drawer.close() }
                                    if (tabs.any { t -> t.route == it2.route }) nav.tab(it2.route) else nav.go(it2.route)
                                }.padding(horizontal = 20.dp, vertical = 11.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(it2.icon, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
                                Spacer(Modifier.size(16.dp))
                                Text(it2.label)
                            }
                        }
                    }
                    HorizontalDivider(Modifier.padding(top = 10.dp))
                    Row(Modifier.fillMaxWidth().clickable { scope.launch { drawer.close() }; nav.go("more") }.padding(20.dp, 12.dp), verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.AutoMirrored.Outlined.Logout, contentDescription = null, tint = MaterialTheme.colorScheme.error)
                        Spacer(Modifier.size(16.dp))
                        Text("লগআউট", color = MaterialTheme.colorScheme.error)
                    }
                    Text("NexaStock · ভার্সন ${BuildConfig.VERSION_NAME}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.padding(20.dp))
                }
            }
        },
    ) {
        CompositionLocalProvider(LocalOpenDrawer provides { scope.launch { drawer.open() } }) {
            Scaffold(
                bottomBar = {
                    // কিবোর্ড খোলা থাকলে নিচের বার লুকায়, যাতে লেখার ঘর ঢাকা না পড়ে
                    if (tabs.any { it.route == current } && !WindowInsets.isImeVisible) {
                        NavigationBar {
                            tabs.forEach { t ->
                                if (t.route == "sale") {
                                    NavigationBarItem(
                                        selected = current == "sale",
                                        onClick = { nav.tab("sale") },
                                        icon = {
                                            Box(Modifier.offset(y = (-6).dp).size(48.dp).background(Brush.linearGradient(listOf(Brand, BrandDark)), CircleShape), contentAlignment = Alignment.Center) {
                                                Icon(Icons.Filled.Add, contentDescription = t.label, tint = Color.White)
                                            }
                                        },
                                        label = { Text(t.label, maxLines = 1, style = MaterialTheme.typography.labelSmall, softWrap = false) },
                                    )
                                } else NavigationBarItem(
                                    selected = current == t.route,
                                    onClick = { nav.tab(t.route) },
                                    icon = { Icon(t.icon, contentDescription = t.label) },
                                    label = { Text(t.label, maxLines = 1, style = MaterialTheme.typography.labelSmall, softWrap = false) },
                                )
                            }
                        }
                    }
                },
            ) { pad ->
                NavHost(nav, startDestination = "home", modifier = Modifier.padding(pad).consumeWindowInsets(pad)) {
                    composable("home") { HomeScreen(repo, nav) }
                    composable("products") { ProductsScreen(repo, nav) }
                    composable("product/{id}") { ProductDetailScreen(repo, nav, it.arguments?.getString("id") ?: "") }
                    composable("product-form/{id}") { ProductFormScreen(repo, nav, it.arguments?.getString("id")?.takeIf { x -> x != "new" }) }
                    composable("sale") { SaleScreen(repo, nav, SaleMode.Sale) }
                    composable("sale-edit/{key}") { SaleScreen(repo, nav, SaleMode.Sale, editKey = it.arguments?.getString("key")) }
                    composable("sale-mod/{id}") { SaleScreen(repo, nav, SaleMode.Sale, serverEditId = it.arguments?.getString("id")) }
                    composable("quote/new") { SaleScreen(repo, nav, SaleMode.Quote) }
                    composable("order/new") { SaleScreen(repo, nav, SaleMode.Order) }
                    composable("from/{kind}/{id}") { SaleScreen(repo, nav, SaleMode.Sale, fromKind = it.arguments?.getString("kind"), fromId = it.arguments?.getString("id")) }
                    composable("sales") { SalesScreen(repo, nav) }
                    composable("sale/{id}") { SaleDetailScreen(repo, nav, it.arguments?.getString("id") ?: "") }
                    composable("out/{key}") { OutScreen(repo, nav, it.arguments?.getString("key") ?: "") }
                    composable("return/{saleId}") { ReturnScreen(repo, nav, it.arguments?.getString("saleId") ?: "") }
                    composable("returns") { ReturnsScreen(repo, nav) }
                    composable("purchase/new") { PurchaseScreen(repo, nav, PurMode.Purchase) }
                    composable("purchase/return") { PurchaseScreen(repo, nav, PurMode.Return) }
                    composable("purchase/order") { PurchaseScreen(repo, nav, PurMode.Order) }
                    composable("purchase-from/{id}") { PurchaseScreen(repo, nav, PurMode.Purchase, fromOrderId = it.arguments?.getString("id")) }
                    composable("purchases") { PurchasesScreen(repo, nav) }
                    composable("purchase/{id}") { PurchaseDetailScreen(repo, nav, it.arguments?.getString("id") ?: "") }
                    composable("purchase-saved/{id}") { PurchaseDetailScreen(repo, nav, it.arguments?.getString("id") ?: "", saved = true) }
                    composable("purchase-edit/{id}") { PurchaseScreen(repo, nav, PurMode.Purchase, editId = it.arguments?.getString("id")) }
                    composable("dues") { DuesScreen(repo, nav) }
                    composable("parties") { DuesScreen(repo, nav, allParties = true) }
                    composable("party/{id}") { PartyScreen(repo, nav, it.arguments?.getString("id") ?: "") }
                    composable("party-form/{type}/{id}") { PartyFormScreen(repo, nav, it.arguments?.getString("type") ?: "customer", it.arguments?.getString("id")?.takeIf { x -> x != "new" }) }
                    composable("expense") { ExpenseScreen(repo, nav) }
                    composable("cash") { CashScreen(repo, nav) }
                    composable("reports") { ReportsScreen(repo, nav) }
                    composable("report/{kind}") { ReportTableScreen(repo, nav, it.arguments?.getString("kind") ?: "") }
                    composable("pl") { ProfitLossScreen(repo, nav) }
                    composable("daybook") { DayBookScreen(repo, nav) }
                    composable("quotes") { DocsScreen(repo, nav, "quote") }
                    composable("orders/{kind}") { DocsScreen(repo, nav, it.arguments?.getString("kind") ?: "sale") }
                    composable("doc/{kind}/{id}") { DocDetailScreen(repo, nav, it.arguments?.getString("kind") ?: "quote", it.arguments?.getString("id") ?: "") }
                    composable("settings") { SettingsScreen(repo, nav) }
                    composable("more") { MoreScreen(repo, nav) }
                    composable("import/{kind}") { ImportScreen(repo, nav, it.arguments?.getString("kind") ?: "products") }
                    composable("users") { UsersScreen(repo, nav) }
                    composable("account") { AccountScreen(repo, nav) }
                    composable("subscription") { SubscriptionScreen(repo, nav) }
                    composable("support") { SupportScreen(nav) }
                    composable("restock") { RestockScreen(repo, nav) }
                    composable("expiry") { ExpiryScreen(repo, nav) }
                    composable("activity") { ActivityScreen(repo, nav) }
                    composable("printer") { PrinterScreen(repo, nav) }
                    composable("logo") { LogoScreen(repo, nav) }
                    composable("catalog-setup") { CatalogSetupScreen(repo, nav) }
                    composable("photo/{kind}") { PhotoScreen(repo, nav, it.arguments?.getString("kind") ?: "sale") }
                    composable("print/{kind}/{id}") { PrintScreen(repo, nav, it.arguments?.getString("kind") ?: "sales", it.arguments?.getString("id") ?: "") }
                }
            }
        }
    }
}
