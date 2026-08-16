/**
 * SOS event logging — writes to Firestore `sosEvents` collection.
 * Mirrors app/data/ SOS event model from the Android build.
 */
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../services/firebaseClient.js";

/**
 * @typedef {Object} SosEvent
 * @property {"pending"|"cancelled"|"dispatched"} status
 * @property {string} reason  // "shake" | "scream" | "motion" | "manual" | "checkin" | "route-deviation"
 * @property {number} startedAt
 * @property {number} [dispatchedAt]
 */
export async function logSosEvent(event) {
  return addDoc(collection(db, "sosEvents"), { ...event, loggedAt: serverTimestamp() });
}
