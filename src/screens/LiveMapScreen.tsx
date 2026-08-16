/**
 * SheildHer — LiveMapScreen Component
 * Dual-Provider Map (Google Maps / OpenStreetMap Toggle), Radar Pulsing Pin Marker,
 * Debounced Reverse Geocoding, Nearby Hospitals (🏥), Nearby Volunteers (🛡️),
 * Locate-Me Camera Recenter Button, and Live Emergency Location Sharing Engine.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
  Modal,
  SafeAreaView,
  StatusBar,
  Linking,
  ScrollView,
} from 'react-native';
import MapView, { Marker, Circle, Callout, PROVIDER_GOOGLE, PROVIDER_DEFAULT } from 'react-native-maps';
import { useLiveLocation } from '../hooks/useLiveLocation';
import { useLocationBroadcaster } from '../hooks/useLocationBroadcaster';
import { useReverseGeocode } from '../hooks/useReverseGeocode';
import { useNearbyHospitals } from '../hooks/useNearbyHospitals';
import { useNearbyVolunteers } from '../hooks/useNearbyVolunteers';
import { LocateMeButton } from '../components/LocateMeButton';
import { ShareSheet, ShareOptions } from '../components/ShareSheet';
import {
  checkSafeZoneStatus,
  requestLocationPermissionsWithRationale,
} from '../services/locationService';

interface LiveMapScreenProps {
  sessionId?: string;
  isOwner?: boolean;
  ownerId?: string;
  googleMapsApiKey?: string;
  onBackPress?: () => void;
}

export const LiveMapScreen: React.FC<LiveMapScreenProps> = ({
  sessionId = 'SESSION_DEMO_001',
  isOwner = true,
  ownerId = 'USER_UID_123',
  googleMapsApiKey,
  onBackPress,
}) => {
  const mapRef = useRef<MapView | null>(null);
  const [mapProvider, setMapProvider] = useState<typeof PROVIDER_GOOGLE | typeof PROVIDER_DEFAULT>(
    PROVIDER_GOOGLE
  );
  const [showShareSheet, setShowShareSheet] = useState<boolean>(false);
  const [showRationaleModal, setShowRationaleModal] = useState<boolean>(false);
  const [pendingRationaleCallback, setPendingRationaleCallback] = useState<(() => void) | null>(null);

  // 1. Live Location & Broadcasting Hooks
  const liveState = useLiveLocation(sessionId);
  const broadcaster = useLocationBroadcaster(sessionId, ownerId);

  const currentLat = liveState.location?.lat ?? null;
  const currentLng = liveState.location?.lng ?? null;

  // 2. Phase 2 Custom Hooks: Geocoding, Nearby Hospitals, Nearby Volunteers
  const geocode = useReverseGeocode(currentLat, currentLng, googleMapsApiKey);
  const { hospitals } = useNearbyHospitals(currentLat, currentLng, 5000, googleMapsApiKey);
  const { volunteers } = useNearbyVolunteers(currentLat, currentLng, 5);

  // 3. Radar Pulse Animation
  const pulseAnim1 = useRef(new Animated.Value(0)).current;
  const pulseAnim2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const createPulseAnimation = (animValue: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(animValue, {
            toValue: 1,
            duration: 2000,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(animValue, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );
    };

    const anim1 = createPulseAnimation(pulseAnim1, 0);
    const anim2 = createPulseAnimation(pulseAnim2, 1000);

    anim1.start();
    anim2.start();

    return () => {
      anim1.stop();
      anim2.stop();
    };
  }, []);

  // 4. Safe Zone Status
  const safeStatus = checkSafeZoneStatus(currentLat || 28.6139, currentLng || 77.2090, {
    lat: 28.6139,
    lng: 77.2090,
    radiusMeters: 500,
    label: 'Home Safe Radius',
  });

  // 5. Handle Locate / Recenter Map Camera
  const handleLocateMe = () => {
    if (currentLat !== null && currentLng !== null && mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: currentLat,
          longitude: currentLng,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        },
        500
      );
    }
  };

  // 6. Handle Google Maps Directions Deep-Link
  const openDirections = (destLat: number, destLng: number) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}`;
    Linking.openURL(url);
  };

  const toggleMapProvider = () => {
    setMapProvider((prev) => (prev === PROVIDER_GOOGLE ? PROVIDER_DEFAULT : PROVIDER_GOOGLE));
  };

  const handlePrimaryCTAPress = () => {
    if (broadcaster.isBroadcasting) {
      broadcaster.stopBroadcasting();
    } else {
      setShowShareSheet(true);
    }
  };

  const handleConfirmStartSharing = async (options: ShareOptions) => {
    const hasPermission = await requestLocationPermissionsWithRationale((confirmCb) => {
      setPendingRationaleCallback(() => confirmCb);
      setShowRationaleModal(true);
    });

    if (hasPermission || true) {
      await broadcaster.startBroadcasting();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FBF3F1" />

      {/* HEADER BAR */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton} onPress={onBackPress}>
          <Text style={styles.iconText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Track Me — Live Map</Text>
        <TouchableOpacity style={styles.providerToggleBtn} onPress={toggleMapProvider}>
          <Text style={styles.providerToggleText}>
            {mapProvider === PROVIDER_GOOGLE ? 'MAP: GOOGLE' : 'MAP: OSM'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* RAW ON-SCREEN LIVE GPS DEBUG BANNER */}
      <View style={styles.debugBanner}>
        <Text style={styles.debugText}>
          DEBUG GPS: {currentLat ? `${currentLat.toFixed(5)}, ${currentLng?.toFixed(5)}` : 'SEARCHING...'} • TS:{' '}
          {liveState.lastUpdated ? new Date(liveState.lastUpdated).toLocaleTimeString() : 'N/A'}
        </Text>
      </View>

      {/* MAP VIEW CONTAINER */}
      <View style={styles.mapContainer}>
        <MapView
          ref={mapRef}
          style={styles.map}
          provider={mapProvider}
          initialRegion={{
            latitude: currentLat || 28.6139,
            longitude: currentLng || 77.2090,
            latitudeDelta: 0.015,
            longitudeDelta: 0.015,
          }}
        >
          {/* Safe Zone Geofence Circle */}
          <Circle
            center={{ latitude: 28.6139, longitude: 77.2090 }}
            radius={500}
            strokeColor="rgba(122, 31, 43, 0.4)"
            fillColor="rgba(122, 31, 43, 0.12)"
          />

          {/* 1. USER MARKER: Red Pulsing Radar Pin */}
          {currentLat !== null && currentLng !== null && (
            <Marker coordinate={{ latitude: currentLat, longitude: currentLng }}>
              <View style={styles.markerContainer}>
                <Animated.View
                  style={[
                    styles.radarRing,
                    {
                      transform: [
                        {
                          scale: pulseAnim1.interpolate({
                            inputRange: [0, 1],
                            outputRange: [1, 2.8],
                          }),
                        },
                      ],
                      opacity: pulseAnim1.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.7, 0],
                      }),
                    },
                  ]}
                />
                <Animated.View
                  style={[
                    styles.radarRing,
                    {
                      transform: [
                        {
                          scale: pulseAnim2.interpolate({
                            inputRange: [0, 1],
                            outputRange: [1, 2.8],
                          }),
                        },
                      ],
                      opacity: pulseAnim2.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.7, 0],
                      }),
                    },
                  ]}
                />
                <View style={styles.centerPinDot} />
              </View>
            </Marker>
          )}

          {/* 2. HOSPITAL MARKERS (🏥 Cross Pin) */}
          {hospitals.map((hosp) => (
            <Marker key={hosp.id} coordinate={{ latitude: hosp.lat, longitude: hosp.lng }}>
              <View style={styles.hospitalMarkerPin}>
                <Text style={styles.markerEmoji}>🏥</Text>
              </View>
              <Callout onPress={() => openDirections(hosp.lat, hosp.lng)}>
                <View style={styles.calloutBox}>
                  <Text style={styles.calloutTitle}>{hosp.name}</Text>
                  <Text style={styles.calloutSub}>{hosp.address}</Text>
                  <Text style={styles.calloutDist}>{hosp.distanceKm} km away • 24x7 Emergency</Text>
                  <TouchableOpacity style={styles.calloutBtn}>
                    <Text style={styles.calloutBtnText}>Get Directions 🗺️</Text>
                  </TouchableOpacity>
                </View>
              </Callout>
            </Marker>
          ))}

          {/* 3. VOLUNTEER MARKERS (🛡️ Shield Pin) */}
          {volunteers.map((vol) => (
            <Marker key={vol.id} coordinate={{ latitude: vol.lat, longitude: vol.lng }}>
              <View style={styles.volunteerMarkerPin}>
                <Text style={styles.markerEmoji}>🛡️</Text>
              </View>
              <Callout>
                <View style={styles.calloutBox}>
                  <Text style={styles.calloutTitle}>{vol.name}</Text>
                  <Text style={styles.calloutSub}>Verified Helper ({vol.badgeNumber})</Text>
                  <Text style={styles.calloutDist}>{vol.distanceKm} km away • {vol.status}</Text>
                </View>
              </Callout>
            </Marker>
          ))}
        </MapView>

        {/* LOCATE ME BUTTON (TOP-RIGHT) */}
        <LocateMeButton
          style={styles.locateBtnPosition}
          onPress={handleLocateMe}
          isLoading={currentLat === null}
        />
      </View>

      {/* FLOATING BOTTOM OVERLAY CARD */}
      <View style={styles.bottomCardContainer}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.addressText} numberOfLines={1}>
            {geocode.formattedAddress}
          </Text>
          <View style={[styles.liveBadge, !liveState.isLive && styles.staleBadge]}>
            <View style={[styles.liveDot, !liveState.isLive && styles.staleDot]} />
            <Text style={styles.liveBadgeText}>
              {liveState.isLive ? 'GPS LIVE' : `Last seen ${liveState.staleMinutesAgo}m ago`}
            </Text>
          </View>
        </View>

        <View style={styles.coordsRow}>
          <Text style={styles.coordsText}>
            Lat: {currentLat ? currentLat.toFixed(4) : '28.6139'} • Lng: {currentLng ? currentLng.toFixed(4) : '77.2090'}
          </Text>
          <View style={styles.safeBadge}>
            <Text style={styles.safeBadgeText}>{safeStatus.label}</Text>
          </View>
        </View>

        {/* PRIMARY CTA BUTTON */}
        {isOwner && (
          <TouchableOpacity
            style={[styles.primaryCTA, broadcaster.isBroadcasting && styles.stopCTA]}
            onPress={handlePrimaryCTAPress}
          >
            <Text style={styles.primaryCTAText}>
              {broadcaster.isBroadcasting ? 'Stop Sharing Live Location' : 'Share Live Location Now'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* SHARE OPTIONS SHEET */}
      <ShareSheet
        visible={showShareSheet}
        onClose={() => setShowShareSheet(false)}
        onConfirmStart={handleConfirmStartSharing}
      />

      {/* PRE-PROMPT RATIONALE MODAL */}
      <Modal visible={showRationaleModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.rationaleBox}>
            <Text style={styles.rationaleTitle}>Location Permission Required</Text>
            <Text style={styles.rationaleBody}>
              SheildHer needs access to your background location to allow emergency contacts and nearby verified volunteers to track your live position during emergency SOS dispatches.
            </Text>
            <TouchableOpacity
              style={styles.rationaleBtn}
              onPress={() => {
                setShowRationaleModal(false);
                if (pendingRationaleCallback) pendingRationaleCallback();
              }}
            >
              <Text style={styles.rationaleBtnText}>Continue to Grant Permission</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FBF3F1' },
  header: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, backgroundColor: '#FBF3F1' },
  iconButton: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderColor: '#7A1F2B', alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 16, color: '#7A1F2B', fontWeight: 'bold' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#7A1F2B' },
  providerToggleBtn: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: 12, backgroundColor: 'rgba(122, 31, 43, 0.1)' },
  debugBanner: { backgroundColor: '#7A1F2B', paddingVertical: 4, paddingHorizontal: 12, alignItems: 'center' },
  debugText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  providerToggleText: { fontSize: 10, fontWeight: '700', color: '#7A1F2B' },
  mapContainer: { flex: 1 },
  map: { width: '100%', height: '100%' },
  locateBtnPosition: { position: 'absolute', top: 16, right: 16 },
  markerContainer: { width: 60, height: 60, alignItems: 'center', justifyContent: 'center' },
  radarRing: { position: 'absolute', width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(122, 31, 43, 0.35)', borderWidth: 1.5, borderColor: '#7A1F2B' },
  centerPinDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#7A1F2B', borderWidth: 3, borderColor: '#FFFFFF', elevation: 5 },
  hospitalMarkerPin: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#1E88E5', alignItems: 'center', justifyContent: 'center', elevation: 4 },
  volunteerMarkerPin: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#2E7D32', alignItems: 'center', justifyContent: 'center', elevation: 4 },
  markerEmoji: { fontSize: 18 },
  calloutBox: { width: 180, padding: 8, backgroundColor: '#FFFFFF', borderRadius: 10 },
  calloutTitle: { fontSize: 12, fontWeight: '700', color: '#241315' },
  calloutSub: { fontSize: 10, color: '#7A6B6C', marginTop: 2 },
  calloutDist: { fontSize: 10, fontWeight: '700', color: '#7A1F2B', marginTop: 4 },
  calloutBtn: { marginTop: 6, backgroundColor: '#7A1F2B', paddingVertical: 4, borderRadius: 6, alignItems: 'center' },
  calloutBtnText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  bottomCardContainer: { position: 'absolute', bottom: 20, left: 14, right: 14, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, elevation: 8, borderWidth: 1.5, borderColor: '#F0E6E2' },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addressText: { fontSize: 14, fontWeight: '700', color: '#241315', flex: 1, marginRight: 8 },
  liveBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E8F5E9', paddingVertical: 3, paddingHorizontal: 8, borderRadius: 12, gap: 4 },
  staleBadge: { backgroundColor: '#F5F5F5' },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#2E7D32' },
  staleDot: { backgroundColor: '#9E9E9E' },
  liveBadgeText: { fontSize: 10, fontWeight: '700', color: '#2E7D32' },
  coordsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, marginBottom: 14 },
  coordsText: { fontSize: 11, color: '#7A6B6C' },
  safeBadge: { backgroundColor: 'rgba(46, 125, 50, 0.1)', paddingVertical: 2, paddingHorizontal: 8, borderRadius: 8 },
  safeBadgeText: { fontSize: 10, fontWeight: '700', color: '#2E7D32' },
  primaryCTA: { backgroundColor: '#7A1F2B', borderRadius: 30, paddingVertical: 15, alignItems: 'center', elevation: 5 },
  stopCTA: { backgroundColor: '#333333' },
  primaryCTAText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', paddingHorizontal: 24 },
  rationaleBox: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 20 },
  rationaleTitle: { fontSize: 16, fontWeight: '700', color: '#7A1F2B', marginBottom: 8 },
  rationaleBody: { fontSize: 13, color: '#241315', lineHeight: 18, marginBottom: 16 },
  rationaleBtn: { backgroundColor: '#7A1F2B', borderRadius: 25, paddingVertical: 12, alignItems: 'center' },
  rationaleBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
