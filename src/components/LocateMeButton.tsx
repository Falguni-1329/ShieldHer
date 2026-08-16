/**
 * SheildHer — LocateMeButton Component
 * Animated locate/recenter crosshair button component to center map camera on live user GPS coordinates.
 */

import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
} from 'react-native';

interface LocateMeButtonProps {
  onPress: () => void;
  isLoading?: boolean;
  style?: ViewStyle;
}

export const LocateMeButton: React.FC<LocateMeButtonProps> = ({
  onPress,
  isLoading = false,
  style,
}) => {
  return (
    <TouchableOpacity
      style={[styles.button, style]}
      onPress={onPress}
      disabled={isLoading}
      activeOpacity={0.7}
    >
      {isLoading ? (
        <ActivityIndicator size="small" color="#7A1F2B" />
      ) : (
        <Text style={styles.iconText}>🎯</Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 1.5,
    borderColor: '#F0E6E2',
  },
  iconText: {
    fontSize: 20,
  },
});
