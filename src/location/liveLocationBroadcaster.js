/**
 * Broadcasts live location to Firestore so the web dashboard updates in
 * real time. Re-implemented for the web client from src/hooks/useLocationBroadcaster.ts.
 */
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../services/firebaseClient.js";
import { watchPosition, getLastKnownLocation } from "./geolocationProvider.js";

let stopWatch = null;

export async function broadcastLiveLocation({ userId = "current-user", active = true } = {}) {
  if (active) {
    stopWatch = watchPosition(async (coords) => {
      await setDoc(doc(db, "liveLocations", userId), { ...coords, updatedAt: serverTimestamp(), active: true }, { merge: true });
    }, async () => {
      // battery/GPS failure fallback: push last known cached location
      const last = getLastKnownLocation();
      if (last) await setDoc(doc(db, "liveLocations", userId), { ...last, updatedAt: serverTimestamp(), active: true, stale: true }, { merge: true });
    });
  } else {
    stopWatch?.();
    await setDoc(doc(db, "liveLocations", userId), { active: false, updatedAt: serverTimestamp() }, { merge: true });
  }
}
