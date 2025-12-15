import { supabase } from "@/components/lib/supabase";
import { requestLocationPermission } from "@/components/lib/utils/permission";
import { useUserStore } from "@/hooks/global-state/user-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { CirclePause, Radio } from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { PROVIDER_GOOGLE } from "react-native-maps";

const OFFLINE_QUEUE_KEY = "offline_reports_queue";

export default function CreateScreen() {
  const [description, setDescription] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const { brgyId, userId } = useUserStore();
  const mapRef = useRef<MapView>(null);
  const queryClient = useQueryClient();
  const router = useRouter();

  const watcherRef = useRef<Location.LocationSubscription | null>(null);
  const savedLocationRef = useRef<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const lastUpdateRef = useRef<number>(0);
  const [isTracking, setIsTracking] = useState(false);

  const isValidUser = !!userId;

  // ------------------ Fetch saved location ------------------
  const fetchUserLocation = async () => {
    if (!isValidUser) return null;

    const { data, error } = await supabase
      .from("locations")
      .select("latitude, longitude")
      .eq("entity_type", "user")
      .eq("entity_id", userId)
      .maybeSingle();

    if (error) throw error;
    return data;
  };

  const { data: savedLocation } = useQuery({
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
      startRealtimeTracking(); // auto-start if saved
    }
  }, [savedLocation]);

  // ------------------ Connection monitoring ------------------
  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) =>
      setIsConnected(state.isConnected)
    );
    NetInfo.fetch().then((state) => setIsConnected(state.isConnected));
    return () => unsub();
  }, []);

  // --------------- Offline queue helpers ---------------
  const queueOfflineReport = async (report: any) => {
    const stored = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
    const queue = stored ? JSON.parse(stored) : [];
    queue.push(report);
    await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  };

  const syncOfflineReports = async () => {
    const stored = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!stored) return;
    const queue = JSON.parse(stored);
    if (!queue.length) return;

    for (const report of queue) {
      await supabase.from("markers").insert([report]);
    }

    await AsyncStorage.removeItem(OFFLINE_QUEUE_KEY);
    queryClient.invalidateQueries({ queryKey: ["markers"] });
  };

  useEffect(() => {
    if (isConnected) syncOfflineReports();
  }, [isConnected]);

  // ------------------ Haversine distance ------------------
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

  // ------------------ Start realtime tracking ------------------
  const startRealtimeTracking = async () => {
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

        // Update map camera without using state
        mapRef.current?.animateCamera({
          center: { latitude, longitude },
          zoom: 18,
        });

        const now = Date.now();
        const lastSaved = savedLocationRef.current;

        if (
          !lastSaved ||
          distance(
            lastSaved.latitude,
            lastSaved.longitude,
            latitude,
            longitude
          ) > 10
        ) {
          if (now - lastUpdateRef.current < 5000) return; // throttle 5s
          lastUpdateRef.current = now;

          try {
            if (isConnected) {
              const { error } = await supabase.from("locations").upsert(
                [
                  {
                    entity_type: "user",
                    entity_id: userId,
                    latitude,
                    longitude,
                    updated_at: new Date().toISOString(),
                  },
                ],
                { onConflict: "entity_id" }
              );
              if (!error) savedLocationRef.current = { latitude, longitude };
            } else {
              await queueOfflineReport({
                latitude,
                longitude,
                user_id: userId,
                created_at: new Date().toISOString(),
              });
            }
          } catch (err) {
            console.error("Realtime tracking error:", err);
          }
        }
      }
    );
  };

  // ------------------ Stop tracking ------------------
  const stopRealtimeTracking = async () => {
    watcherRef.current?.remove();
    watcherRef.current = null;
    setIsTracking(false);
    savedLocationRef.current = null;

    if (!isValidUser) return;

    try {
      await supabase
        .from("locations")
        .delete()
        .eq("entity_type", "user")
        .eq("entity_id", userId);
      Alert.alert("Tracking stopped and location removed");
    } catch (err) {
      console.error("Failed to delete location:", err);
    }
  };

  // ------------------ Image picker ------------------
  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });
    if (!res.canceled) setImage(res.assets[0].uri);
  };

  // ------------------ Submit report ------------------
  const onSubmit = async () => {
    if (!isValidUser) return router.replace("/auth/sign-in");
    setLoading(true);
    if (!isTracking) await startRealtimeTracking();

    let currentLoc: { latitude: number; longitude: number } | null = null;
    const waitForLocation = () =>
      new Promise<{ latitude: number; longitude: number }>(
        (resolve, reject) => {
          const timeout = setTimeout(
            () => reject(new Error("Location not available")),
            5000
          );

          const checkLocation = () => {
            if (savedLocationRef.current) {
              clearTimeout(timeout);
              resolve(savedLocationRef.current);
            } else {
              setTimeout(checkLocation, 100); // check every 100ms
            }
          };

          checkLocation();
        }
      );

    try {
      currentLoc = await waitForLocation();
      let imageUrl = null;

      // Upload image ONLY when online
      const uploadImage = async () => {
        if (!image) return null;
        const fileName = `report-${Date.now()}.jpg`;
        const response = await fetch(image);
        const buffer = await response.arrayBuffer();
        const uint8 = new Uint8Array(buffer);

        const { error } = await supabase.storage
          .from("report-storage")
          .upload(`reports/${fileName}`, uint8, { contentType: "image/jpeg" });

        if (error) throw error;

        return supabase.storage
          .from("report-storage")
          .getPublicUrl(`reports/${fileName}`).data.publicUrl;
      };

      if (isConnected && image) imageUrl = await uploadImage();

      const report = {
        description,
        latitude: currentLoc.latitude,
        longitude: currentLoc.longitude,
        user_id: userId,
        brgy_id: brgyId,
        status: "Pending",
        type: "report",
        imageUrl,
        created_at: new Date().toISOString(),
      };

      if (isConnected) {
        await supabase.from("markers").insert([report]);
        queryClient.invalidateQueries({ queryKey: ["markers"] });
        Alert.alert("Success", "Report sent!");
      } else {
        // Offline = store locally only
        await queueOfflineReport({ ...report, image });

        Alert.alert(
          "Offline",
          "Report saved locally and will sync once online."
        );
      }
      setDescription("");
      setImage(null);
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to submit report");
    } finally {
      setLoading(false);
    }
  };

  // ------------------ Cleanup ------------------
  useEffect(() => {
    return () => watcherRef.current?.remove();
  }, []);

  // ---------------- UI ------------------
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 120 : 0}
    >
      <View style={{ flex: 1 }}>
        <MapView
          ref={mapRef}
          style={styles.map}
          provider={PROVIDER_GOOGLE}
          showsUserLocation
          initialRegion={{
            latitude: savedLocationRef.current?.latitude || 14.4450442,
            longitude: savedLocationRef.current?.longitude || 120.8966581,
            latitudeDelta: 0.005,
            longitudeDelta: 0.005,
          }}
        ></MapView>

        <View style={styles.drawerContainer}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <TouchableOpacity
              disabled={isTracking || loading}
              onPress={pickImage}
              style={{
                backgroundColor: isTracking || loading ? "#cbd5e1" : "#e2e8f0", // lighter if disabled
                padding: 10,
                borderRadius: 6,
                marginBottom: 10,
                opacity: isTracking || loading ? 0.6 : 1, // optional extra visual cue
              }}
            >
              <Text>Select Image</Text>
            </TouchableOpacity>

            {image && (
              <Image
                source={{ uri: image }}
                style={{
                  width: "100%",
                  height: 150,
                  marginBottom: 12,
                  borderRadius: 8,
                }}
              />
            )}

            <Text style={styles.label}>Description</Text>

            <TextInput
              style={styles.textInput}
              multiline
              value={description}
              onChangeText={setDescription}
              placeholder="Describe the hazard or report"
              editable={!isTracking && !loading} // disables typing if tracking or loading
            />

            {loading ? (
              <ActivityIndicator
                size="large"
                color="#ff0000"
                style={{ marginTop: 12 }}
              />
            ) : (
              <TouchableOpacity
                onPress={isTracking ? stopRealtimeTracking : onSubmit}
                style={{
                  backgroundColor: isTracking ? "#f87171" : "#3b82f6",
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  borderRadius: 8,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: 12,
                }}
              >
                {isTracking ? (
                  <CirclePause
                    color="#fff"
                    size={18}
                    style={{ marginRight: 8 }}
                  />
                ) : (
                  <Radio color="#fff" size={18} style={{ marginRight: 8 }} />
                )}
                <Text
                  style={{ color: "#fff", fontWeight: "bold", fontSize: 16 }}
                >
                  {isTracking ? "Stop Tracking" : "Send Report"}
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { ...StyleSheet.absoluteFillObject },
  drawerContainer: {
    position: "absolute",
    bottom: 50,
    width: "100%",
    backgroundColor: "#ffffffee",
    padding: 16,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  label: { fontSize: 16, marginBottom: 6 },
  textInput: {
    borderColor: "#ccc",
    borderWidth: 1,
    borderRadius: 6,
    padding: 8,
    height: 80,
    textAlignVertical: "top",
    marginBottom: 12,
  },
});
