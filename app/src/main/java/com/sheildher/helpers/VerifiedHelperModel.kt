package com.sheildher.helpers

data class VerifiedHelperModel(
    val userId: String = "",
    val name: String = "",
    val phoneNumber: String = "",
    val isVerified: Boolean = false,   // true only after manual/KYC-style verification
    val isActive: Boolean = true,      // toggled by helper (available/unavailable)
    val latitude: Double = 0.0,
    val longitude: Double = 0.0,
    val lastUpdated: Long = System.currentTimeMillis()
)
