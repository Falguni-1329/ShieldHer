package com.sheildher.ui

import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.sheildher.R
import com.sheildher.SheildHerApp
import com.sheildher.sos.SosTriggerService
import com.sheildher.detection.DistressFusionEngine
import com.sheildher.detection.ScreamDetector
import com.sheildher.detection.ShakeDetector
import com.sheildher.detection.MotionAnomalyModel

/**
 * Main home dashboard activity.
 *
 * Responsibilities:
 *  - Starts ScreamDetector, ShakeDetector, MotionAnomalyModel via DistressFusionEngine.
 *  - Provides manual SOS button.
 *  - Navigation to Contacts, History, VerifiedHelper screens.
 */
class HomeActivity : AppCompatActivity() {

    private lateinit var screamDetector  : ScreamDetector
    private lateinit var shakeDetector   : ShakeDetector
    private lateinit var motionModel     : MotionAnomalyModel
    private val fusionEngine get()       = SheildHerApp.instance.fusionEngine

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_home)

        // Initialise all ML detectors
        screamDetector = ScreamDetector(this, fusionEngine)
        shakeDetector  = ShakeDetector(this) { fusionEngine.onShakeSignal() }
        motionModel    = MotionAnomalyModel(this, fusionEngine)

        // Start continuous background detection
        screamDetector.startListening()
        shakeDetector.start()
        motionModel.start()

        // Manual SOS button
        findViewById<Button>(R.id.btnSosManual)?.setOnClickListener {
            fusionEngine.onManualSosButtonTrigger()
        }

        // Navigation buttons
        findViewById<Button>(R.id.btnContacts)?.setOnClickListener {
            startActivity(android.content.Intent(this, ContactsSetupActivity::class.java))
        }
        findViewById<Button>(R.id.btnAlertHistory)?.setOnClickListener {
            startActivity(android.content.Intent(this, AlertHistoryActivity::class.java))
        }
        findViewById<Button>(R.id.btnBecomeHelper)?.setOnClickListener {
            startActivity(android.content.Intent(this, VerifiedHelperSetupActivity::class.java))
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        // Detectors run in background via SosTriggerService — only stop UI-owned sensors here
        shakeDetector.stop()
        motionModel.stop()
    }
}
