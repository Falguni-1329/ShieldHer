/**
 * SheildHer — useLocationBroadcaster Hook
 * Manages foreground GPS tracking & adaptive battery-optimized writes to Firebase Realtime Database.
 */

import { useState, useEffect, useRef } from 'react';
import * as Location from 'expo-location';
import { getDatabase, ref, set, onDisconnect, serverTimestamp } from 'firebase/database';
import { LocationTick, startBackgroundLocationTracking, stopBackgroundLocationTracking } from '../services/locationService';

export function useLocationBroadcaster(sessionId: string | null, ownerId: string) {
  const [isBroadcasting, setIsBroadcasting] = useState<boolean>(false);
  const [currentLocation, setCurrentLocation] = useState<LocationTick | null>(null);
  const watchSubscriptionRef = useRef<Location.LocationSubscription | null>(null);
  const lastWriteTimeRef = useRef<number>(0);

  const startBroadcasting = async () => {
    if (!sessionId) return;

    try {
      const db = getDatabase();
      const sessionRef = ref(db, `liveLocations/${sessionId}`);

      // 1. Register onDisconnect cleanup to mark session inactive if app crashes/disconnects
      onDisconnect(sessionRef).update({
        isActive: false,
        lastUpdated: serverTimestamp(),
      });

      // 2. Start Background Location Task
      await startBackgroundLocationTracking(sessionId);

      // 3. Start Adaptive Foreground GPS Watcher
      const sub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 5000,
          distanceInterval: 5,
        },
        async (loc) => {
          const now = Date.now();
          const speedMs = loc.coords.speed || 0;

          // Adaptive Throttling: 5s interval when moving (> 1m/s), 15s interval when stationary
          const minWriteInterval = speedMs > 1.0 ? 5000 : 15000;
          if (now - lastWriteTimeRef.current < minWriteInterval) {
            return;
          }
          lastWriteTimeRef.current = now;

          const tick: LocationTick = {
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
            accuracy: loc.coords.accuracy || 5,
            heading: loc.coords.heading || null,
            speed: loc.coords.speed || null,
            timestamp: loc.timestamp,
          };

          setCurrentLocation(tick);

          // Write tick to Realtime DB
          await set(sessionRef, {
            ownerId,
            lastUpdated: serverTimestamp(),
            isActive: true,
            location: tick,
          });
        }
      );

      watchSubscriptionRef.current = sub;
      setIsBroadcasting(true);
    } catch (error) {
      console.error('Error starting location broadcaster:', error);
    }
  };

  const stopBroadcasting = async () => {
    try {
      if (watchSubscriptionRef.current) {
        watchSubscriptionRef.current.remove();
        watchSubscriptionRef.current = null;
      }

      await stopBackgroundLocationTracking();

      if (sessionId) {
        const db = getDatabase();
        const sessionRef = ref(db, `liveLocations/${sessionId}`);
        await set(sessionRef, {
          ownerId,
          lastUpdated: serverTimestamp(),
          isActive: false,
        });
      }

      setIsBroadcasting(false);
    } catch (error) {
      console.error('Error stopping location broadcaster:', error);
    }
  };

  useEffect(() => {
    return () => {
      stopBroadcasting();
    };
  }, [sessionId]);

  return {
    isBroadcasting,
    currentLocation,
    startBroadcasting,
    stopBroadcasting,
  };
}
