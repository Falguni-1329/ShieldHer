package com.sheildher.detection

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class ShakeDetectorTest {

    private lateinit var shakeDetector: TestableShakeDetector
    private var callbackFired = false

    // Testable subclass overriding Android context dependence
    class TestableShakeDetector(onShake: () -> Unit) : ShakeDetector(null, onShake)

    @Before
    fun setUp() {
        callbackFired = false
        shakeDetector = TestableShakeDetector {
            callbackFired = true
        }
    }

    @Test
    fun processAcceleration_shakePattern_triggersDetector() {
        // Simulates 4x rapid violent shake gesture within 2 seconds
        var timestamp = 1000L
        var triggered = false

        // Baseline gravity sample
        shakeDetector.processAcceleration(0f, 9.8f, 0f, timestamp)

        for (i in 0 until 6) {
            timestamp += 200L
            val sign = if (i % 2 == 0) 1f else -1f
            // Violent shake spike (> 22 m/s^2 acceleration creating jerk > 15 m/s^3)
            val result = shakeDetector.processAcceleration(sign * 24.0f, 9.8f, sign * 18.0f, timestamp)
            if (result) {
                triggered = true
            }
        }

        assertTrue("High-jerk shake pattern must trigger cheap ShakeDetector filter", triggered || callbackFired)
    }

    @Test
    fun processAcceleration_normalWalkingPattern_doesNotTrigger() {
        // Simulates normal walking pattern (gentle 1.0 Hz cadence, 9.8 +/- 1.5 m/s^2)
        var timestamp = 1000L
        var triggered = false

        shakeDetector.processAcceleration(0f, 9.8f, 0f, timestamp)

        for (i in 0 until 20) {
            timestamp += 100L // 50 Hz samples
            val cadence = (Math.sin(i * 0.2) * 1.5).toFloat()
            val result = shakeDetector.processAcceleration(0f, 9.8f + cadence, 0.5f, timestamp)
            if (result) {
                triggered = true
            }
        }

        assertFalse("Normal walking pattern must NOT trigger ShakeDetector filter", triggered || callbackFired)
    }

    @Test
    fun processAcceleration_phoneInPocketJostling_doesNotTrigger() {
        // Simulates phone jostling in purse/pocket (low jerk rate, small random movements)
        var timestamp = 1000L
        var triggered = false

        shakeDetector.processAcceleration(0f, 9.8f, 0f, timestamp)

        for (i in 0 until 15) {
            timestamp += 120L
            val noiseX = ((i % 3) * 0.8f) - 0.4f
            val noiseY = 9.8f + ((i % 2) * 0.9f)
            val noiseZ = ((i % 4) * 0.5f) - 0.25f

            val result = shakeDetector.processAcceleration(noiseX, noiseY, noiseZ, timestamp)
            if (result) {
                triggered = true
            }
        }

        assertFalse("Phone-in-pocket jostling must NOT trigger ShakeDetector filter", triggered || callbackFired)
    }
}
