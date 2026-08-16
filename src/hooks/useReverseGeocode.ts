/**
 * SheildHer — useReverseGeocode Hook
 * Debounced & cached reverse geocoding hook to convert raw lat/lng coordinates
 * into human-readable place names using Google Geocoding API with Nominatim fallback.
 */

import { useState, useEffect, useRef } from 'react';
import { calculateDistanceKm } from '../services/locationService';

export interface ReverseGeocodeResult {
  formattedAddress: string;
  placeName: string;
  isLoading: boolean;
  error: string | null;
}

export function useReverseGeocode(
  lat: number | null,
  lng: number | null,
  googleApiKey?: string
): ReverseGeocodeResult {
  const [result, setResult] = useState<ReverseGeocodeResult>({
    formattedAddress: 'Acquiring live GPS location... 🛰️',
    placeName: 'Live Position',
    isLoading: true,
    error: null,
  });

  const lastFetchedCoords = useRef<{ lat: number; lng: number; time: number } | null>(null);
  const cachedAddress = useRef<string>('');

  useEffect(() => {
    if (lat === null || lng === null) return;

    const now = Date.now();

    // Debounce & Distance Check: Only refetch if user moved > 25 meters (0.025 km) or > 30s elapsed
    if (lastFetchedCoords.current) {
      const distKm = calculateDistanceKm(
        lastFetchedCoords.current.lat,
        lastFetchedCoords.current.lng,
        lat,
        lng
      );
      const timeElapsedMs = now - lastFetchedCoords.current.time;

      if (distKm < 0.025 && timeElapsedMs < 30000 && cachedAddress.current) {
        return;
      }
    }

    let isMounted = true;
    setResult((prev) => ({ ...prev, isLoading: true }));

    async function fetchAddress() {
      try {
        // 1. Try Google Geocoding API if key provided
        if (googleApiKey) {
          const gUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${googleApiKey}`;
          const res = await fetch(gUrl);
          const data = await res.json();

          if (data.status === 'OK' && data.results?.[0]) {
            const formatted = data.results[0].formatted_address;
            const parts = formatted.split(', ');
            const primaryName = parts.slice(0, 2).join(', ');

            if (isMounted) {
              cachedAddress.current = formatted;
              lastFetchedCoords.current = { lat: lat!, lng: lng!, time: now };
              setResult({
                formattedAddress: formatted,
                placeName: primaryName,
                isLoading: false,
                error: null,
              });
            }
            return;
          }
        }

        // 2. OpenStreetMap Nominatim Fallback (Free, No Key Required)
        const osmUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
        const res = await fetch(osmUrl, {
          headers: { 'User-Agent': 'SheildHer-Safety-App/1.0' },
        });
        const data = await res.json();

        if (data.display_name && isMounted) {
          const parts = data.display_name.split(', ');
          const primaryName = parts.slice(0, 2).join(', ');
          const fullAddr = parts.slice(0, 4).join(', ');

          cachedAddress.current = fullAddr;
          lastFetchedCoords.current = { lat: lat!, lng: lng!, time: now };

          setResult({
            formattedAddress: fullAddr,
            placeName: primaryName,
            isLoading: false,
            error: null,
          });
          return;
        }

        if (isMounted) {
          setResult({
            formattedAddress: `Live Location (${lat!.toFixed(4)}, ${lng!.toFixed(4)})`,
            placeName: `Lat ${lat!.toFixed(4)}, Lng ${lng!.toFixed(4)}`,
            isLoading: false,
            error: null,
          });
        }
      } catch (err: any) {
        if (isMounted) {
          console.warn('Reverse geocode error:', err);
          setResult({
            formattedAddress: `Live Location (${lat!.toFixed(4)}, ${lng!.toFixed(4)})`,
            placeName: `Location (${lat!.toFixed(4)}, ${lng!.toFixed(4)})`,
            isLoading: false,
            error: err.message,
          });
        }
      }
    }

    fetchAddress();

    return () => {
      isMounted = false;
    };
  }, [lat, lng, googleApiKey]);

  return result;
}
