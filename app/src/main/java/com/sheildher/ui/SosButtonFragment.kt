package com.sheildher.ui

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.TextView
import androidx.fragment.app.Fragment
import com.sheildher.R
import com.sheildher.SheildHerApp

/**
 * SOS button fragment embedded inside HomeActivity.
 * Shows a large SOS button and current AI monitoring status.
 */
class SosButtonFragment : Fragment() {

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View = inflater.inflate(R.layout.fragment_sos_button, container, false)

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)

        val btnSos = view.findViewById<Button>(R.id.btnSosLarge)
        val tvStatus = view.findViewById<TextView>(R.id.tvMonitoringStatus)

        tvStatus?.text = "🔴 AI Monitoring: ACTIVE — Scream + Shake + Motion"

        btnSos?.setOnClickListener {
            SheildHerApp.instance.fusionEngine.onManualSosButtonTrigger()
        }
    }
}
