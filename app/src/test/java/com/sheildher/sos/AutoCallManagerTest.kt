package com.sheildher.sos

import android.content.Context
import com.sheildher.data.EmergencyContact
import com.sheildher.data.PreferencesRepo
import com.sheildher.utils.Constants
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.mockito.Mockito.`when`
import org.mockito.Mockito.mock

class AutoCallManagerTest {

    private lateinit var mockContext: Context
    private lateinit var mockPrefsRepo: PreferencesRepo
    private lateinit var autoCallManager: TestableAutoCallManager

    class TestableAutoCallManager(context: Context, prefsRepo: PreferencesRepo) : AutoCallManager(context, prefsRepo) {
        val placedCalls = mutableListOf<String>()

        override fun placeCallIntent(phoneNumber: String) {
            placedCalls.add(phoneNumber)
        }
    }

    @Before
    fun setUp() {
        mockContext = mock(Context::class.java)
        mockPrefsRepo = mock(PreferencesRepo::class.java)
        autoCallManager = TestableAutoCallManager(mockContext, mockPrefsRepo)
    }

    @Test
    fun startCalls_constructsCorrectQueueOrderWith112Last() {
        val contacts = listOf(
            EmergencyContact(name = "Contact 1", phoneNumber = "+91 98765 00001"),
            EmergencyContact(name = "Contact 2", phoneNumber = "+91 98765 00002"),
            EmergencyContact(name = "Contact 3", phoneNumber = "+91 98765 00003")
        )
        `when`(mockPrefsRepo.getEmergencyContacts()).thenReturn(contacts)

        autoCallManager.startCalls()

        val queue = autoCallManager.getCallQueue()
        assertEquals(4, queue.size)
        assertEquals("+91 98765 00001", queue[0])
        assertEquals("+91 98765 00002", queue[1])
        assertEquals("+91 98765 00003", queue[2])
        assertEquals(Constants.EMERGENCY_NUMBER, queue[3]) // 112 is always last
        assertTrue(autoCallManager.isCalling())
    }

    @Test
    fun startCalls_defaultsTo112IfNoContactsSaved() {
        `when`(mockPrefsRepo.getEmergencyContacts()).thenReturn(emptyList())

        autoCallManager.startCalls()

        val queue = autoCallManager.getCallQueue()
        assertEquals(1, queue.size)
        assertEquals(Constants.EMERGENCY_NUMBER, queue[0])
    }
}
