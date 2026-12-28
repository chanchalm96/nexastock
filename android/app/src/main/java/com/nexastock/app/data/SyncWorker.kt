package com.nexastock.app.data

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.nexastock.app.App

// নেট এলে (অ্যাপ বন্ধ থাকলেও) জমে থাকা বিক্রি/আদায় সার্ভারে পাঠায় আর তালিকা আপডেট করে
class SyncWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val repo = App.repo(applicationContext)
        if (repo.token == null) return Result.success()
        return if (repo.sync()) Result.success() else if (repo.token == null) Result.success() else Result.retry()
    }
}
