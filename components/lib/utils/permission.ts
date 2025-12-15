import * as Location from "expo-location";
import { Alert, Platform } from "react-native";

export const requestLocationPermission = async () => {
  // 1. Foreground
  const { status: fgStatus } =
    await Location.requestForegroundPermissionsAsync();
  if (fgStatus !== "granted") {
    Alert.alert("Permission denied", "Cannot access location.");
    return false;
  }

  // 2. Background (Android only)
  if (Platform.OS === "android") {
    const { status: bgStatus } =
      await Location.requestBackgroundPermissionsAsync();
    if (bgStatus !== "granted") {
      console.warn("Background location permission denied");
      // Still allow foreground tracking
    }
  }

  return true;
};
