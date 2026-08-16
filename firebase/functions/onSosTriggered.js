/**
 * Firebase Cloud Function: onSosTriggered
 * Fires whenever a new SOS event document is created in Firestore.
 *
 * What it does:
 *  1. Reads the new SOS event (userId, lat, lng, triggerType)
 *  2. Queries verified_helpers collection for nearby helpers (bounding box)
 *  3. Sends FCM push notification to each nearby helper's device
 *
 * Deploy: firebase deploy --only functions
 */

const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { initializeApp }     = require("firebase-admin/app");
const { getFirestore }       = require("firebase-admin/firestore");
const { getMessaging }       = require("firebase-admin/messaging");

initializeApp();

const db        = getFirestore();
const messaging = getMessaging();

// ~2 km bounding box in degrees
const LAT_DELTA = 0.018;
const LNG_DELTA = 0.018;

exports.onSosTriggered = onDocumentCreated(
  "sos_events/{eventId}",
  async (event) => {
    const sosData = event.data.data();
    if (!sosData) return;

    const { userId, latitude, longitude, triggerType } = sosData;

    // 1. Find nearby active verified helpers
    const helpersSnap = await db
      .collection("verified_helpers")
      .where("isActive",   "==", true)
      .where("isVerified", "==", true)
      .where("latitude",   ">",  latitude  - LAT_DELTA)
      .where("latitude",   "<",  latitude  + LAT_DELTA)
      .get();

    const nearbyHelpers = helpersSnap.docs.filter((doc) => {
      const h = doc.data();
      return (
        h.longitude > longitude - LNG_DELTA &&
        h.longitude < longitude + LNG_DELTA &&
        h.userId !== userId  // don't notify the victim themselves
      );
    });

    if (nearbyHelpers.length === 0) {
      console.log("No nearby helpers found for SOS:", event.params.eventId);
      return;
    }

    // 2. Send FCM notification to each helper
    const mapsUrl   = `https://maps.google.com/?q=${latitude},${longitude}`;
    const sendPromises = nearbyHelpers.map((helperDoc) => {
      const helper = helperDoc.data();
      const message = {
        topic: "nearby_sos",  // helpers subscribed to this topic in HelperNotifier.kt
        notification: {
          title: "🆘 SheildHer — Nearby SOS Alert",
          body:  `Someone needs help nearby (${triggerType}). Tap to see location.`,
        },
        data: {
          latitude:    String(latitude),
          longitude:   String(longitude),
          triggerType: triggerType,
          mapsUrl:     mapsUrl,
        },
        android: {
          priority: "high",
          notification: { channelId: "sheildher_sos_channel" },
        },
      };
      return messaging.send(message);
    });

    await Promise.allSettled(sendPromises);
    console.log(`SOS notifications sent to ${nearbyHelpers.length} helpers.`);
  }
);
