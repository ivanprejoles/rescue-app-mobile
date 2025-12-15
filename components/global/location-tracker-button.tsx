import { useQuery } from "@tanstack/react-query";
import * as Location from "expo-location";
import { CirclePause, Radio } from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../lib/supabase";
import { requestLocationPermission } from "../lib/utils/permission";

type RealtimeTrackButtonProps = {
  userId: string | null | undefined;
  mapRef?: any;
  userType?: "user" | "rescuer";

  // 🚀 NEW incoming prop: map location from MapView
  currentMapLocation?: { latitude: number; longitude: number } | null;
};

export const RealtimeTrackButton: React.FC<RealtimeTrackButtonProps> = ({
  userId,
  mapRef,
  userType = "user",
}) => {
  const watcherRef = useRef<Location.LocationSubscription | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const savedLocationRef = useRef<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const lastUpdateRef = useRef<number>(0);

  const isValidUser = !!userId;

  // ------------------ Fetch Supabase row (auto-start if exists) ------------------
  const fetchUserLocation = async () => {
    if (!isValidUser) return null;

    const { data, error } = await supabase
      .from("locations")
      .select("latitude, longitude")
      .eq("entity_type", userType)
      .eq("entity_id", userId)
      .maybeSingle();

    if (error) throw error;
    return data;
  };

  const { data: savedLocation, isFetching: loadingSavedLocation } = useQuery({
    queryKey: ["user-location", userId],
    queryFn: fetchUserLocation,
    enabled: isValidUser,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (savedLocation) {
      savedLocationRef.current = {
        latitude: savedLocation.latitude,
        longitude: savedLocation.longitude,
      };
      startTracking(); // auto-start
    }
  }, [savedLocation]);

  // ------------------ Distance helper ------------------
  const distance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3;
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(Δφ / 2) ** 2 +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // ------------------ Start tracking ------------------
  const startTracking = async () => {
    if (!isValidUser) return;

    const hasPermission = await requestLocationPermission();
    if (!hasPermission) {
      Alert.alert("Permission denied", "Cannot access location.");
      return;
    }

    setIsTracking(true);

    watcherRef.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        distanceInterval: 3,
        timeInterval: 1000,
      },
      async (loc) => {
        const { latitude, longitude } = loc.coords;

        // ✔ Update map but DO NOT store this as state
        mapRef?.current?.animateCamera({
          center: { latitude, longitude },
          zoom: 18,
        });

        const now = Date.now();
        const lastSaved = savedLocationRef.current;

        // Only save if moved >10m
        if (
          !lastSaved ||
          distance(
            lastSaved.latitude,
            lastSaved.longitude,
            latitude,
            longitude
          ) > 10
        ) {
          if (now - lastUpdateRef.current < 5000) return; // throttle
          lastUpdateRef.current = now;

          const { error } = await supabase.from("locations").upsert(
            [
              {
                entity_type: userType,
                entity_id: userId,
                latitude,
                longitude,
                updated_at: new Date().toISOString(),
              },
            ],
            { onConflict: "entity_id" }
          );

          if (error) console.error("Supabase upsert error:", error);
          else savedLocationRef.current = { latitude, longitude };
        }
      }
    );
  };

  // ------------------ Stop tracking ------------------
  const stopTracking = async () => {
    watcherRef.current?.remove();
    watcherRef.current = null;
    setIsTracking(false);

    if (!isValidUser) return;

    try {
      await supabase
        .from("locations")
        .delete()
        .eq("entity_type", userType)
        .eq("entity_id", userId);

      savedLocationRef.current = null; 
      Alert.alert("Tracking stopped and location removed");
    } catch (err) {
      console.error("Failed to delete location:", err);
    }
  };

  useEffect(() => {
    return () => watcherRef.current?.remove();
  }, []);

  return (
    <TouchableOpacity
      style={styles.floatingTrackButton}
      onPress={isTracking ? stopTracking : startTracking}
      disabled={!isValidUser} // only check userId
    >
      {loadingSavedLocation ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <View style={styles.contentRow}>
          {isTracking ? (
            <CirclePause color="#fff" size={18} />
          ) : (
            <Radio color="#fff" size={18} />
          )}
          <Text style={styles.floatingTrackText}>
            {isTracking ? "Stop Tracking" : "Start Tracking"}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  floatingTrackButton: {
    backgroundColor: "#2563eb",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 30,
    elevation: 5,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 3,
  },

  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  floatingTrackText: {
    color: "white",
    fontWeight: "600",
    fontSize: 14,
  },
});
