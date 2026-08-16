package com.sheildher.data

/**
 * User profile data stored in Firestore under users/{uid}.
 * Populated after Firebase Auth (Google Sign-In) in a future sprint.
 * Currently placeholder — only name/phone are used in v1.
 */
data class UserProfile(
    val uid: String = "",
    val name: String = "",
    val phoneNumber: String = "",
    val email: String = "",
    val isHelperOptIn: Boolean = false,  // true if user opted to be a Verified Helper
    val createdAt: Long = System.currentTimeMillis()
)
