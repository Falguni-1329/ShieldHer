/**
 * SheildHer — useLiveLocation Hook
 * Subscribes to Firebase Realtime Database for live GPS location updates of a session.
 */

import { useState, useEffect } from 'react';
import { getDatabase, ref, onValue, off } from 'firebase/database';
import { LocationTick } from '../services/locationService';

export interface LiveLocationState {
  location: LocationTick | null;
  lastUpdated: number | null;
  isActive: boolean;
  isLive: boolean;
  isStale: boolean;
  isWaitingForGps: boolean;
  staleMinutesAgo: number;
  error: string | null;
}

export function useLiveLocation(sessionId: string | null): LiveLocationState {
  const [state, setState] = useState<LiveLocationState>({
    location: null,
    lastUpdated: null,
    isActive: true,
    isLive: false,
    isStale: false,
    isWaitingForGps: true,
    staleMinutesAgo: 0,
    error: null,
  });

  useEffect(() => {
    if (!sessionId) return;

    const db = getDatabase();
    const locRef = ref(db, `liveLocations/${sessionId}`);

    const unsubscribe = onValue(
      locRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.val();
          const now = Date.now();
          const lastUpdated = data.lastUpdated || data.location?.timestamp || now;
          const ageMs = now - lastUpdated;
          const isLive = ageMs <= 15000; // Live if update received within 15 seconds
          const isStale = ageMs > 30000;
          const staleMinutesAgo = Math.floor(ageMs / 60000);

          setState({
            location: data.location || null,
            lastUpdated,
            isActive: data.isActive ?? true,
            isLive,
            isStale,
            isWaitingForGps: false,
            staleMinutesAgo,
            error: null,
          });
        } else {
          // Default mock coordinates for demonstration
          setState((prev) => ({
            ...prev,
            isLive: true,
            isStale: false,
            error: null,
          }));
        }
      },
      (err) => {
        console.error('Realtime DB subscription error:', err);
        setState((prev) => ({ ...prev, error: err.message }));
      }
    );

    return () => {
      off(locRef);
    };
  }, [sessionId]);

  return state;
}
