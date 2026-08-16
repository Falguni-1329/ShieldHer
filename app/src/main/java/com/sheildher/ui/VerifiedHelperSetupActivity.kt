package com.sheildher.ui

import android.os.Bundle
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.sheildher.R

/**
 * Allows a user to register as a Verified Helper (volunteer).
 *
 * Saves volunteer profile to Firestore under `verified_helpers/{uid}`.
 * Volunteers receive push notifications when a nearby SOS event is triggered.
 */
class VerifiedHelperSetupActivity : AppCompatActivity() {

    private val db   = FirebaseFirestore.getInstance()
    private val auth = FirebaseAuth.getInstance()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_verified_helper_setup)

        val etName      = findViewById<EditText>(R.id.etHelperName)
        val etPhone     = findViewById<EditText>(R.id.etHelperPhone)
        val cbConsent   = findViewById<CheckBox>(R.id.cbHelperConsent)
        val btnRegister = findViewById<Button>(R.id.btnRegisterHelper)

        btnRegister.setOnClickListener {
            val name  = etName.text.toString().trim()
            val phone = etPhone.text.toString().trim()

            if (name.isBlank() || phone.isBlank()) {
                Toast.makeText(this, "Name and phone are required.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            if (!cbConsent.isChecked) {
                Toast.makeText(this, "Please accept the volunteer terms.", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }

            val uid = auth.currentUser?.uid ?: "anon_${System.currentTimeMillis()}"
            val helperData = hashMapOf(
                "uid"          to uid,
                "name"         to name,
                "phone"        to phone,
                "verified"     to false,  // admin verifies after KYC review
                "active"       to true,
                "registeredAt" to com.google.firebase.firestore.FieldValue.serverTimestamp()
            )

            db.collection("verified_helpers").document(uid)
                .set(helperData)
                .addOnSuccessListener {
                    Toast.makeText(this, "✅ Helper registration submitted for review.", Toast.LENGTH_LONG).show()
                    finish()
                }
                .addOnFailureListener { e ->
                    Toast.makeText(this, "Failed: ${e.message}", Toast.LENGTH_LONG).show()
                }
        }
    }
}
