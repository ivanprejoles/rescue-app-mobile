import { useQuery } from "@tanstack/react-query";
import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";
import { Linking } from "react-native";

export const openEmailWithContext = (
  recipientEmail: string,
  senderType: "user" | "rescuer",
  recipientName: string
) => {
  let subject = "";
  let body = "";

  if (senderType === "user") {
    // User sending distress
    subject = "[Rescue App] ⚠️ Distress Alert";
    body = `Hello ${recipientName},\n\nI am in distress and need assistance.\nPlease respond as soon as possible.\n\nThank you.`;
  } else if (senderType === "rescuer") {
    // Rescuer sending rescue info
    subject = "[Rescue App] 🏠 Rescue Team on the Way";
    body = `Hello ${recipientName},\n\nThis is the Rescue App. Our rescue team is on the way to assist you.\nPlease remain calm and follow any instructions.\n\nThank you.`;
  }

  const url = `mailto:${recipientEmail}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;

  Linking.canOpenURL(url).then((supported) => {
    if (supported) {
      Linking.openURL(url);
    } else {
      console.log("Cannot open email client");
    }
  });
};

export const useRealtimeTracking = (
  userId: string | null | undefined,
  supabase: any,
  mapRef?: any,
  userType: "user" | "rescuer" = "user"
) => {
  const watcherRef = useRef<Location.LocationSubscription | null>(null);
  const [isTracking, setIsTracking] = useState(false);
  const [userLocation, setUserLocation] = useState<any>(null);

  // ---------------------------------------------------------
  // SAFETY: If userId is missing, skip everything
  // ---------------------------------------------------------
  const isValidUser = !!userId;

  // ---------------------------------------------------------
  // ⭐ 1. Initial Fetch from Supabase
  // ---------------------------------------------------------
  const fetchUserLocation = async () => {
    if (!isValidUser) return null; // ← avoid crash

    const { data, error } = await supabase
      .from("locations")
      .select("latitude, longitude, updated_at")
      .eq("entity_type", "user")
      .eq("entity_id", userType)
      .maybeSingle();

    if (error) throw error;
    return data;
  };

  const {
    data: savedLocation,
    isFetching: loadingSavedLocation,
    refetch: refetchSavedLocation,
  } = useQuery({
    queryKey: ["user-location", userId],
    queryFn: fetchUserLocation,
    enabled: isValidUser, // ← prevents query when userId is null
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (savedLocation) {
      setUserLocation({
        latitude: savedLocation.latitude,
        longitude: savedLocation.longitude,
      });
    }
  }, [savedLocation]);

  // ---------------------------------------------------------
  // ⭐ 2. Start Realtime Tracking (with safe checks)
  // ---------------------------------------------------------
  const startTracking = async () => {
    if (!isValidUser) {
      console.warn("❌ Cannot start tracking — userId is null");
      return;
    }

    setIsTracking(true);

    try {
      watcherRef.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 3 },
        async (loc) => {
          const { latitude, longitude } = loc.coords;

          // Update UI first
          setUserLocation({ latitude, longitude });

          // Smooth follow camera
          mapRef?.current?.animateCamera(
            { center: { latitude, longitude }, zoom: 18 },
            { duration: 300 }
          );

          // Save to Supabase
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
        }
      );
    } catch (err) {
      console.error("Failed to start tracking:", err);
      setIsTracking(false);
    }
  };

  // ---------------------------------------------------------
  // ⭐ 3. Stop Realtime Tracking (safe)
  // ---------------------------------------------------------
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
    } catch (err) {
      console.error("Failed to delete location:", err);
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => watcherRef.current?.remove();
  }, []);

  return {
    userLocation,
    isTracking,
    savedLocation,
    loadingSavedLocation,

    startTracking,
    stopTracking,
    refetchSavedLocation,
  };
};

export const B = (text: string) => ({ bold: true, text });
