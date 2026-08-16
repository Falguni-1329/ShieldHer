/**
 * Geoquery for nearby verified helpers (volunteers/hospitals). Web port of
 * src/hooks/useNearbyVolunteers.ts + useNearbyHospitals.ts, using Firestore
 * geohash queries (geofire-common) instead of Android's proprietary geoquery.
 */
import { geohashQueryBounds, distanceBetween } from "geofire-common";
import { collection, query, where, orderBy, startAt, endAt, getDocs } from "firebase/firestore";
import { db } from "../services/firebaseClient.js";

export async function findNearbyHelpers({ lat, lng, radiusKm = 5 }) {
  const bounds = geohashQueryBounds([lat, lng], radiusKm * 1000);
  const helpersRef = collection(db, "verifiedHelpers");
  const snapshots = await Promise.all(
    bounds.map(([start, end]) =>
      getDocs(query(helpersRef, orderBy("geohash"), startAt(start), endAt(end)))
    )
  );

  const matches = [];
  snapshots.forEach((snap) => {
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const distKm = distanceBetween([data.lat, data.lng], [lat, lng]);
      if (distKm <= radiusKm) matches.push({ id: docSnap.id, ...data, distanceKm: distKm });
    });
  });
  return matches.sort((a, b) => a.distanceKm - b.distanceKm);
}
