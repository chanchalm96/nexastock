package com.nexastock.app

import android.app.Application
import android.content.Context
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.ProcessLifecycleOwner
import com.nexastock.app.data.Repo

open class App : Application() {
    lateinit var repo: Repo

    override fun onCreate() {
        super.onCreate()
        repo = Repo(this)
        com.nexastock.app.ui.I18n.init(this, repo.lang.value)
        repo.schedulePeriodic(this)
        // অ্যাপ সামনে এলেই সিঙ্ক
        ProcessLifecycleOwner.get().lifecycle.addObserver(object : DefaultLifecycleObserver {
            override fun onStart(owner: LifecycleOwner) {
                if (repo.token != null) repo.syncNow()
            }
        })
    }

    companion object {
        fun repo(ctx: Context): Repo = (ctx.applicationContext as App).repo
    }
}
