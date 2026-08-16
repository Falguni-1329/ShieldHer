package com.sheildher.data

import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Entity
import androidx.room.PrimaryKey
import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import android.content.Context

// ─────────────────────────────────────────────
//  Room Database — Local Persistence Layer
// ─────────────────────────────────────────────

/** Local incident record saved to Room when Firestore is offline. */
@Entity(tableName = "sos_events")
data class SosEventEntity(
    @PrimaryKey val eventId: String,
    val userId: String,
    val triggerType: String,
    val latitude: Double,
    val longitude: Double,
    val status: String,         // "ACTIVE" | "RESOLVED" | "CANCELLED"
    val timestampMs: Long,
    val synced: Boolean = false  // true once uploaded to Firestore / backend
)

/** AI inference decision log for false-positive analysis. */
@Entity(tableName = "detection_logs")
data class DetectionLogEntity(
    @PrimaryKey(autoGenerate = true) val id: Int = 0,
    val timestampMs: Long,
    val source: String,          // "scream_detector" | "shake" | "motion_anomaly" | "manual"
    val screamScore: Float,
    val motionScore: Float,
    val shakeScore: Float,
    val weightedScore: Float,
    val triggered: Boolean,
    val decisionReason: String,
    val synced: Boolean = false
)

// ─────────────────────────────────────────────
//  DAOs
// ─────────────────────────────────────────────

@Dao
interface SosEventDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(event: SosEventEntity)

    @Query("SELECT * FROM sos_events ORDER BY timestampMs DESC LIMIT 100")
    suspend fun getAll(): List<SosEventEntity>

    @Query("SELECT * FROM sos_events WHERE synced = 0")
    suspend fun getUnsynced(): List<SosEventEntity>

    @Query("UPDATE sos_events SET synced = 1 WHERE eventId = :eventId")
    suspend fun markSynced(eventId: String)

    @Query("UPDATE sos_events SET status = :status WHERE eventId = :eventId")
    suspend fun updateStatus(eventId: String, status: String)
}

@Dao
interface DetectionLogDao {
    @Insert
    suspend fun insert(log: DetectionLogEntity)

    @Query("SELECT * FROM detection_logs ORDER BY timestampMs DESC LIMIT 200")
    suspend fun getAll(): List<DetectionLogEntity>

    @Query("SELECT * FROM detection_logs WHERE synced = 0")
    suspend fun getUnsynced(): List<DetectionLogEntity>

    @Query("UPDATE detection_logs SET synced = 1 WHERE id = :id")
    suspend fun markSynced(id: Int)
}

// ─────────────────────────────────────────────
//  Database Singleton
// ─────────────────────────────────────────────

@Database(
    entities = [SosEventEntity::class, DetectionLogEntity::class],
    version = 1,
    exportSchema = false
)
abstract class SheildHerDatabase : RoomDatabase() {
    abstract fun sosEventDao(): SosEventDao
    abstract fun detectionLogDao(): DetectionLogDao

    companion object {
        @Volatile private var INSTANCE: SheildHerDatabase? = null

        fun getInstance(context: Context): SheildHerDatabase =
            INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    SheildHerDatabase::class.java,
                    "sheildher_db"
                )
                    .fallbackToDestructiveMigration()
                    .build()
                    .also { INSTANCE = it }
            }
    }
}
