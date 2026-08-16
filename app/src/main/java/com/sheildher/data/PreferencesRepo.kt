package com.sheildher.data

import android.content.Context
import android.content.SharedPreferences
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken

/**
 * Stores and retrieves user preferences (emergency contacts, user profile)
 * using Android SharedPreferences + Gson serialization.
 *
 * Max 3 emergency contacts enforced here.
 * Add Google Sign-in / Firebase Auth in a later sprint to persist to Firestore.
 */
class PreferencesRepo(context: Context) {

    private val prefs: SharedPreferences =
        context.getSharedPreferences("sheildher_prefs", Context.MODE_PRIVATE)
    private val gson = Gson()

    // ── Emergency Contacts ─────────────────────────────────────

    private val KEY_CONTACTS = "emergency_contacts"
    private val MAX_CONTACTS = 3

    fun getEmergencyContacts(): List<EmergencyContact> {
        val json = prefs.getString(KEY_CONTACTS, null) ?: return emptyList()
        val type = object : TypeToken<List<EmergencyContact>>() {}.type
        return gson.fromJson(json, type)
    }

    /**
     * Adds a contact. Silently ignores if already at MAX_CONTACTS (3).
     * @return true if added, false if max already reached
     */
    fun addEmergencyContact(contact: EmergencyContact): Boolean {
        val current = getEmergencyContacts().toMutableList()
        if (current.size >= MAX_CONTACTS) return false
        current.add(contact)
        prefs.edit().putString(KEY_CONTACTS, gson.toJson(current)).apply()
        return true
    }

    fun removeEmergencyContact(index: Int) {
        val current = getEmergencyContacts().toMutableList()
        if (index in current.indices) {
            current.removeAt(index)
            prefs.edit().putString(KEY_CONTACTS, gson.toJson(current)).apply()
        }
    }

    fun clearAllContacts() {
        prefs.edit().remove(KEY_CONTACTS).apply()
    }

    // ── User Profile ───────────────────────────────────────────

    private val KEY_USER_NAME  = "user_name"
    private val KEY_USER_PHONE = "user_phone"

    fun getUserName(): String  = prefs.getString(KEY_USER_NAME, "") ?: ""
    fun getUserPhone(): String = prefs.getString(KEY_USER_PHONE, "") ?: ""

    fun saveUserProfile(name: String, phone: String) {
        prefs.edit()
            .putString(KEY_USER_NAME, name)
            .putString(KEY_USER_PHONE, phone)
            .apply()
    }
}
