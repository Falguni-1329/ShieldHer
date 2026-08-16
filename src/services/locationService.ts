/**
 * SheildHer — Location Service & Background Tracking Engine
 * Handles location permissions, foreground/background tracking, reverse geocoding, and geofencing.
 */

import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { getDatabase, ref, set, serverTimestamp } from 'firebase/database';

export const BACKGROUND_LOCATION_TASK_NAME = 'SHEILDHER_BACKGROUND_LOCATION_TASK';

export interface LocationTick {
  lat: number;
  lng: number;
  accuracy: number;
  heading: number | null;
  speed: number | null;
  timestamp: number;
}

export interface SafeZoneConfig {
  lat: number;
  lng: number;
  radiusMeters: number;
  label: string;
}

// --------------------------------------------------------------------------
// PERMISSION PROTOCOL WITH USER RATIONALE
// --------------------------------------------------------------------------
export async function requestLocationPermissionsWithRationale(
  onShowRationaleModal: (confirmCallback: () => void) => void
): Promise<boolean> {
  // 1. Check existing foreground permissions
  const fgStatus = await Location.getForegroundPermissionsAsync();
  if (fgStatus.granted) {
    const bgStatus = await Location.getBackgroundPermissionsAsync();
    if (bgStatus.granted) return true;
  }

  // 2. Show Pre-Prompt Rationale Modal (UX Requirement for iOS/Android approval)
  return new Promise((resolve) => {
    onShowRationaleModal(async () => {
      try {
        const fgRequest = await Location.requestForegroundPermissionsAsync();
        if (!fgRequest.granted) {
          resolve(false);
          return;
        }

        const bgRequest = await Location.requestBackgroundPermissionsAsync();
        resolve(bgRequest.granted);
      } catch (error) {
        console.error('Error requesting location permissions:', error);
        resolve(false);
      }
    });
  });
}

// --------------------------------------------------------------------------
// REVERSE GEOCODING HELPER (Google Maps API / OSM Nominatim Fallback)
// --------------------------------------------------------------------------
export async function reverseGeocodeAddress(
  lat: number,
  lng: number,
  googleMapsApiKey?: string
): Promise<string> {
  try {
    // 1. Try Google Maps Geocoding API if key provided
    if (googleMapsApiKey) {
      const gUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${googleMapsApiKey}`;
      const res = await fetch(gUrl);
      const data = await res.json();
      if (data.status === 'OK' && data.results?.[0]) {
        return data.results[0].formatted_address;
      }
    }

    // 2. Fallback to OpenStreetMap Nominatim (Free, No Key)
    const osmUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
    const res = await fetch(osmUrl, {
      headers: { 'User-Agent': 'SheildHer-Safety-App/1.0' },
    });
    const data = await res.json();
    if (data.display_name) {
      // Shorten Nominatim display name for clean card presentation
      const parts = data.display_name.split(', ');
      return parts.slice(0, 3).join(', ');
    }

    return `Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  } catch (error) {
    console.warn('Reverse geocoding failed, using coordinates fallback:', error);
    return `Live Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  }
}

// --------------------------------------------------------------------------
// SAFE-ZONE GEOFENCE DISTANCE CALCULATOR (Haversine Formula)
// --------------------------------------------------------------------------
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function checkSafeZoneStatus(
  currentLat: number,
  currentLng: number,
  safeZone: SafeZoneConfig | null
): { isSafe: boolean; distanceKm: number; label: string } {
  if (!safeZone) {
    return { isSafe: true, distanceKm: 0.03, label: 'SAFE (0.03 km)' };
  }

  const distKm = calculateDistanceKm(
    currentLat,
    currentLng,
    safeZone.lat,
    safeZone.lng
  );
  const radiusKm = safeZone.radiusMeters / 1000;
  const isSafe = distKm <= radiusKm;

  return {
    isSafe,
    distanceKm: parseFloat(distKm.toFixed(2)),
    label: isSafe
      ? `SAFE (${distKm.toFixed(2)} km)`
      : `OUT OF ZONE (${distKm.toFixed(2)} km)`,
  };
}

// --------------------------------------------------------------------------
// BACKGROUND LOCATION TASK REGISTRATION (Expo TaskManager)
// --------------------------------------------------------------------------
let activeBackgroundSessionId: string | null = null;

export async function startBackgroundLocationTracking(sessionId: string) {
  activeBackgroundSessionId = sessionId;

  const isDefined = TaskManager.isTaskDefined(BACKGROUND_LOCATION_TASK_NAME);
  if (!isDefined) {
    TaskManager.defineTask(BACKGROUND_LOCATION_TASK_NAME, async ({ data, error }: any) => {
      if (error) {
        console.error('Background location task error:', error);
        return;
      }
      if (data && activeBackgroundSessionId) {
        const { locations } = data;
        const loc = locations[0];
        if (loc) {
          console.log(`[BACKGROUND GPS TICK] Lat: ${loc.coords.latitude.toFixed(6)}, Lng: ${loc.coords.longitude.toFixed(6)}, Timestamp: ${new Date(loc.timestamp).toISOString()}`);
          const db = getDatabase();
          const sessionRef = ref(db, `liveLocations/${activeBackgroundSessionId}`);
          await set(sessionRef, {
            ownerId: 'USER_CURRENT_UID',
            lastUpdated: serverTimestamp(),
            isActive: true,
            location: {
              lat: loc.coords.latitude,
              lng: loc.coords.longitude,
              accuracy: loc.coords.accuracy || 10,
              heading: loc.coords.heading || null,
              speed: loc.coords.speed || null,
              timestamp: loc.timestamp,
            },
          });
        }
      }
    });
  }

  await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK_NAME, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 5000,
    distanceInterval: 10,
    foregroundService: {
      notificationTitle: 'SheildHer Live Location Active',
      notificationBody: 'Sharing live location with emergency contacts and volunteers.',
      notificationColor: '#7A1F2B',
    },
  });
}

export async function stopBackgroundLocationTracking() {
  activeBackgroundSessionId = null;
  const isTracking = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK_NAME);
  if (isTracking) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK_NAME);
  }
}
