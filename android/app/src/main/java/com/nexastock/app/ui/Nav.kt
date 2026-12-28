package com.nexastock.app.ui

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddCircle
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.List
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.nexastock.app.data.Repo

private data class Tab(val route: String, val label: String, val icon: ImageVector)

private val tabs = listOf(
    Tab("home", "হোম", Icons.Filled.Home),
    Tab("products", "প্রোডাক্ট", Icons.Filled.Search),
    Tab("sale", "বিক্রি", Icons.Filled.AddCircle),
    Tab("sales", "বিক্রির তালিকা", Icons.Filled.List),
    Tab("dues", "বাকি", Icons.Filled.Person),
)

fun NavHostController.go(route: String) = navigate(route) { launchSingleTop = true }

fun NavHostController.tab(route: String) = navigate(route) {
    popUpTo(graph.findStartDestination().id) { saveState = true }
    launchSingleTop = true
    restoreState = true
}

@Composable
fun NexaApp(repo: Repo) {
    val loggedIn by repo.loggedIn.collectAsState()
    if (!loggedIn) {
        LoginScreen(repo)
        return
    }
    val nav = rememberNavController()
    val entry by nav.currentBackStackEntryAsState()
    val current = entry?.destination?.route
    Scaffold(
        bottomBar = {
            if (tabs.any { it.route == current }) {
                NavigationBar {
                    tabs.forEach { t ->
                        NavigationBarItem(
                            selected = current == t.route,
                            onClick = { nav.tab(t.route) },
                            icon = { Icon(t.icon, contentDescription = t.label) },
                            label = { Text(t.label, maxLines = 1) },
                        )
                    }
                }
            }
        },
    ) { pad ->
        NavHost(nav, startDestination = "home", modifier = Modifier.padding(pad)) {
            composable("home") { HomeScreen(repo, nav) }
            composable("products") { ProductsScreen(repo) }
            composable("sale") { SaleScreen(repo, nav, editKey = null) }
            composable("sale-edit/{key}") { SaleScreen(repo, nav, editKey = it.arguments?.getString("key")) }
            composable("sales") { SalesScreen(repo, nav) }
            composable("sale/{id}") { SaleDetailScreen(repo, nav, it.arguments?.getString("id") ?: "") }
            composable("out/{key}") { OutScreen(repo, nav, it.arguments?.getString("key") ?: "") }
            composable("dues") { DuesScreen(repo, nav) }
            composable("party/{id}") { PartyScreen(repo, nav, it.arguments?.getString("id") ?: "") }
            composable("expense") { ExpenseScreen(repo, nav) }
            composable("more") { MoreScreen(repo, nav) }
        }
    }
}
