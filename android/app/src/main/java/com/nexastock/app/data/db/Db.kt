package com.nexastock.app.data.db

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.Transaction
import androidx.room.Upsert
import kotlinx.coroutines.flow.Flow

// ফোনের ডাটাবেস: প্রোডাক্ট আর পার্টির কপি (নেট ছাড়া খোঁজার জন্য), আর সার্ভারে যাওয়ার অপেক্ষায় থাকা কাজ (outbox)

@Entity(tableName = "products")
data class ProductE(
    @PrimaryKey val id: String,
    val name: String,
    val code: String?,
    val unit: String,
    val salePrice: Long,
    val wholesalePrice: Long?,
    val mrp: Long?,
    val discount: Long?,
    val discountPct: Boolean,
    val purchasePrice: Long?,
    val stock: Double,
    val isService: Boolean,
    val active: Boolean,
    val info: String,
    val lowStock: Double?,
    val s: String,
)

@Entity(tableName = "parties")
data class PartyE(
    @PrimaryKey val id: String,
    val type: String,
    val name: String,
    val phone: String?,
    val address: String?,
    val category: String?,
    val balance: Long,
    val s: String,
)

// kind: sale | collect | expense. state: pending | failed | done
@Entity(tableName = "outbox")
data class OutE(
    @PrimaryKey val clientKey: String,
    val kind: String,
    val payload: String,
    val createdAt: Long,
    val state: String,
    val error: String?,
    val serverId: String?,
    val number: Int?,
    val title: String,
    val amount: Long,
    val due: Long,
    val date: String,
    val partyId: String?,
    val tries: Int = 0,
)

@Entity(tableName = "meta")
data class MetaE(@PrimaryKey val key: String, val value: String)

@Dao
abstract class ProductDao {
    @Query("SELECT * FROM products WHERE active = 1 ORDER BY name")
    abstract fun observe(): Flow<List<ProductE>>

    @Query("SELECT * FROM products WHERE id = :id")
    abstract suspend fun get(id: String): ProductE?

    @Upsert
    abstract suspend fun upsert(items: List<ProductE>)

    @Query("DELETE FROM products WHERE id IN (:ids)")
    abstract suspend fun delete(ids: List<String>)

    @Query("DELETE FROM products")
    abstract suspend fun clear()

    @Transaction
    open suspend fun replaceAll(items: List<ProductE>) {
        clear()
        upsert(items)
    }
}

@Dao
abstract class PartyDao {
    @Query("SELECT * FROM parties ORDER BY name")
    abstract fun observe(): Flow<List<PartyE>>

    @Query("SELECT * FROM parties WHERE id = :id")
    abstract suspend fun get(id: String): PartyE?

    @Upsert
    abstract suspend fun upsert(items: List<PartyE>)

    @Query("DELETE FROM parties")
    abstract suspend fun clear()

    @Transaction
    open suspend fun replaceAll(items: List<PartyE>) {
        clear()
        upsert(items)
    }
}

@Dao
interface OutDao {
    @Query("SELECT * FROM outbox ORDER BY createdAt DESC")
    fun observe(): Flow<List<OutE>>

    @Query("SELECT * FROM outbox WHERE state = 'pending' ORDER BY createdAt ASC")
    suspend fun pending(): List<OutE>

    @Query("SELECT COUNT(*) FROM outbox WHERE state != 'done'")
    suspend fun openCount(): Int

    @Query("SELECT * FROM outbox WHERE clientKey = :key")
    suspend fun get(key: String): OutE?

    @Upsert
    suspend fun upsert(e: OutE)

    @Query("DELETE FROM outbox WHERE clientKey = :key")
    suspend fun delete(key: String)

    // সিঙ্ক হওয়া পুরোনো কাজ ৭ দিন পর মুছে যায় (তালিকা সার্ভার থেকে আসে)
    @Query("DELETE FROM outbox WHERE state = 'done' AND createdAt < :before")
    suspend fun pruneDone(before: Long)

    @Query("DELETE FROM outbox")
    suspend fun clear()
}

@Dao
interface MetaDao {
    @Query("SELECT value FROM meta WHERE `key` = :key")
    suspend fun get(key: String): String?

    @Upsert
    suspend fun put(e: MetaE)

    @Query("DELETE FROM meta")
    suspend fun clear()
}

@Database(entities = [ProductE::class, PartyE::class, OutE::class, MetaE::class], version = 1, exportSchema = true)
abstract class AppDb : RoomDatabase() {
    abstract fun products(): ProductDao
    abstract fun parties(): PartyDao
    abstract fun outbox(): OutDao
    abstract fun meta(): MetaDao
}
