/**
 * SheildHer — ShareSheet Component
 * Bottom Modal Sheet for selecting sharing duration, emergency recipients, and safe zones.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Switch,
  ScrollView,
} from 'react-native';

export interface ShareOptions {
  durationMinutes: number | null; // null = Until I turn it off
  shareFamily: boolean;
  sharePolice: boolean;
  shareVolunteers: boolean;
  enableSafeZone: boolean;
  safeZoneRadiusMeters: number;
}

interface ShareSheetProps {
  visible: boolean;
  onClose: () => void;
  onConfirmStart: (options: ShareOptions) => void;
}

export const ShareSheet: React.FC<ShareSheetProps> = ({
  visible,
  onClose,
  onConfirmStart,
}) => {
  const [durationMinutes, setDurationMinutes] = useState<number | null>(60);
  const [shareFamily, setShareFamily] = useState<boolean>(true);
  const [sharePolice, setSharePolice] = useState<boolean>(true);
  const [shareVolunteers, setShareVolunteers] = useState<boolean>(true);
  const [enableSafeZone, setEnableSafeZone] = useState<boolean>(true);

  const durationOptions = [
    { label: '15 Min', value: 15 },
    { label: '1 Hour', value: 60 },
    { label: '8 Hours', value: 480 },
    { label: 'Until I turn off', value: null },
  ];

  const handleStart = () => {
    onConfirmStart({
      durationMinutes,
      shareFamily,
      sharePolice,
      shareVolunteers,
      enableSafeZone,
      safeZoneRadiusMeters: 500,
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheetContainer}>
          <View style={styles.handleBar} />
          
          <Text style={styles.title}>Share Live Location</Text>
          <Text style={styles.subtitle}>
            Select how long and who can track your real-time GPS position.
          </Text>

          <ScrollView style={styles.contentScroll} showsVerticalScrollIndicator={false}>
            {/* DURATION SELECTION */}
            <Text style={styles.sectionLabel}>SHARING DURATION</Text>
            <View style={styles.durationRow}>
              {durationOptions.map((opt, idx) => {
                const isSelected = durationMinutes === opt.value;
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.durationPill, isSelected && styles.durationPillActive]}
                    onPress={() => setDurationMinutes(opt.value)}
                  >
                    <Text style={[styles.durationText, isSelected && styles.durationTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* RECIPIENT TOGGLES */}
            <Text style={styles.sectionLabel}>EMERGENCY RECIPIENTS</Text>
            
            <View style={styles.toggleRow}>
              <View>
                <Text style={styles.toggleTitle}>3 Family Members</Text>
                <Text style={styles.toggleSub}>Father, Mother, Sister</Text>
              </View>
              <Switch
                value={shareFamily}
                onValueChange={setShareFamily}
                trackColor={{ false: '#E0E0E0', true: '#7A1F2B' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.toggleRow}>
              <View>
                <Text style={styles.toggleTitle}>112 Police Control Room</Text>
                <Text style={styles.toggleSub}>Direct Emergency Helpline Dispatch</Text>
              </View>
              <Switch
                value={sharePolice}
                onValueChange={setSharePolice}
                trackColor={{ false: '#E0E0E0', true: '#7A1F2B' }}
                thumbColor="#FFFFFF"
              />
            </View>

            <View style={styles.toggleRow}>
              <View>
                <Text style={styles.toggleTitle}>Nearby Verified Volunteers</Text>
                <Text style={styles.toggleSub}>Trusted community helpers within 1.5 km</Text>
              </View>
              <Switch
                value={shareVolunteers}
                onValueChange={setShareVolunteers}
                trackColor={{ false: '#E0E0E0', true: '#7A1F2B' }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* SAFE ZONE MONITORING */}
            <Text style={styles.sectionLabel}>SAFE ZONE MONITORING</Text>
            <View style={styles.toggleRow}>
              <View>
                <Text style={styles.toggleTitle}>Enable Safe Radius (500m)</Text>
                <Text style={styles.toggleSub}>Show SAFE badge when within home/office radius</Text>
              </View>
              <Switch
                value={enableSafeZone}
                onValueChange={setEnableSafeZone}
                trackColor={{ false: '#E0E0E0', true: '#7A1F2B' }}
                thumbColor="#FFFFFF"
              />
            </View>
          </ScrollView>

          {/* CONFIRM BUTTON */}
          <TouchableOpacity style={styles.startButton} onPress={handleStart}>
            <Text style={styles.startButtonText}>Start Sharing Live Location Now</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  handleBar: {
    width: 40,
    height: 5,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#7A1F2B',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    color: '#7A6B6C',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  contentScroll: {
    marginBottom: 14,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#7A1F2B',
    letterSpacing: 0.5,
    marginTop: 12,
    marginBottom: 8,
  },
  durationRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  durationPill: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#FBF3F1',
    borderWidth: 1,
    borderColor: '#EEDCDC',
  },
  durationPillActive: {
    backgroundColor: '#7A1F2B',
    borderColor: '#7A1F2B',
  },
  durationText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#241315',
  },
  durationTextActive: {
    color: '#FFFFFF',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3E8E4',
  },
  toggleTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#241315',
  },
  toggleSub: {
    fontSize: 11,
    color: '#7A6B6C',
    marginTop: 2,
  },
  startButton: {
    backgroundColor: '#7A1F2B',
    borderRadius: 30,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#7A1F2B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
