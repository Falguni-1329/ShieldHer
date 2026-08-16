package com.sheildher.sos

import android.content.Context
import com.sheildher.data.EmergencyContact
import com.sheildher.data.PreferencesRepo
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.mockito.ArgumentMatchers.anyString
import org.mockito.Mockito.`when`
import org.mockito.Mockito.mock

class AutoSmsManagerTest {

    private lateinit var mockContext: Context
    private lateinit var mockPrefsRepo: PreferencesRepo
    private lateinit var autoSmsManager: TestableAutoSmsManager

    // Test subclass overriding system SmsManager interaction for deterministic testing
    class TestableAutoSmsManager(context: Context, prefsRepo: PreferencesRepo) : AutoSmsManager(context, prefsRepo) {
        var failFirstAttempt = false
        var failAllAttempts = false
        var attemptCount = 0

        override fun attemptSmsSend(phoneNumber: String, message: String): Boolean {
            attemptCount++
            if (failAllAttempts) return false
            if (failFirstAttempt && attemptCount == 1) return false
            return true
        }
    }

    @Before
    fun setUp() {
        mockContext = mock(Context::class.java)
        mockPrefsRepo = mock(PreferencesRepo::class.java)
        autoSmsManager = TestableAutoSmsManager(mockContext, mockPrefsRepo)
    }

    @Test
    fun buildEmergencyMessage_generatesCorrectFormatAndMapsUrl() {
        val userName = "Ananya Sharma"
        val lat = 18.5204
        val lng = 73.8567

        val message = autoSmsManager.buildEmergencyMessage(userName, lat, lng)

        assertTrue(message.contains("EMERGENCY"))
        assertTrue(message.contains("Ananya Sharma"))
        assertTrue(message.contains("https://maps.google.com/?q=18.5204,73.8567"))
    }

    @Test
    fun sendSmsWithRetry_succeedsOnFirstAttempt() {
        val contact = EmergencyContact(name = "Father", phoneNumber = "+91 98220 11223")
        autoSmsManager.failFirstAttempt = false
        autoSmsManager.failAllAttempts = false

        val result = autoSmsManager.sendSmsWithRetry(contact, "Test SOS Message")

        assertTrue(result)
        assertEquals(1, autoSmsManager.attemptCount)
    }

    @Test
    fun sendSmsWithRetry_retriesAndSucceedsOnSecondAttempt() {
        val contact = EmergencyContact(name = "Mother", phoneNumber = "+91 98220 11224")
        autoSmsManager.failFirstAttempt = true
        autoSmsManager.failAllAttempts = false

        val result = autoSmsManager.sendSmsWithRetry(contact, "Test SOS Message")

        assertTrue(result)
        assertEquals(2, autoSmsManager.attemptCount)
    }

    @Test
    fun sendSmsWithRetry_failsAfterTwoAttempts() {
        val contact = EmergencyContact(name = "Friend", phoneNumber = "+91 98220 11225")
        autoSmsManager.failAllAttempts = true

        val result = autoSmsManager.sendSmsWithRetry(contact, "Test SOS Message")

        assertFalse(result)
        assertEquals(2, autoSmsManager.attemptCount)
    }
}
