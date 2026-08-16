package com.sheildher.data

/**
 * Data model for an emergency contact stored in SharedPreferences.
 * Max 3 contacts enforced by PreferencesRepo.
 * Also used by AutoSmsManager + AutoCallManager at SOS time.
 */
data class EmergencyContact(
    val name: String = "",
    val phoneNumber: String = ""  // E.164 format preferred: +91XXXXXXXXXX
)
