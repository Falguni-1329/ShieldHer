package com.sheildher.ui

import android.os.Bundle
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import com.sheildher.R
import com.sheildher.SheildHerApp
import com.sheildher.data.SheildHerDatabase
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Displays the local Room-persisted SOS event history.
 * Each entry shows: timestamp, trigger type, GPS coords, sync status.
 */
class AlertHistoryActivity : AppCompatActivity() {

    private lateinit var recyclerView: RecyclerView
    private val adapter = HistoryAdapter()
    private val sdf = SimpleDateFormat("dd MMM yyyy, HH:mm:ss", Locale.getDefault())

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_alert_history)

        recyclerView = findViewById(R.id.rvAlertHistory)
        recyclerView.layoutManager = LinearLayoutManager(this)
        recyclerView.adapter = adapter

        loadHistory()
    }

    private fun loadHistory() {
        CoroutineScope(Dispatchers.IO).launch {
            val db = SheildHerDatabase.getInstance(applicationContext)
            val events = db.sosEventDao().getAll()
            withContext(Dispatchers.Main) {
                adapter.setData(events)
            }
        }
    }

    inner class HistoryAdapter : RecyclerView.Adapter<HistoryAdapter.VH>() {
        private val items = mutableListOf<com.sheildher.data.SosEventEntity>()

        fun setData(data: List<com.sheildher.data.SosEventEntity>) {
            items.clear(); items.addAll(data); notifyDataSetChanged()
        }

        inner class VH(v: View) : RecyclerView.ViewHolder(v) {
            val tvDate   : TextView = v.findViewById(R.id.tvEventDate)
            val tvType   : TextView = v.findViewById(R.id.tvTriggerType)
            val tvCoords : TextView = v.findViewById(R.id.tvCoords)
            val tvStatus : TextView = v.findViewById(R.id.tvSyncStatus)
        }

        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
            val v = LayoutInflater.from(parent.context).inflate(R.layout.item_alert_history, parent, false)
            return VH(v)
        }

        override fun onBindViewHolder(holder: VH, position: Int) {
            val event = items[position]
            holder.tvDate.text   = sdf.format(Date(event.timestampMs))
            holder.tvType.text   = event.triggerType.uppercase()
            holder.tvCoords.text = String.format("%.5f, %.5f", event.latitude, event.longitude)
            holder.tvStatus.text = if (event.synced) "✅ Synced" else "⏳ Pending sync"
        }

        override fun getItemCount() = items.size
    }
}
