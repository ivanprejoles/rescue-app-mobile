import { CustomMarker } from "@/components/global/custom-marker";
import { DrawerImage } from "@/components/global/drawer-image";
import { FloatingDockMobile } from "@/components/global/floating-dock";
import { useRescuerLocations } from "@/components/lib/actions/locations";
import { supabase } from "@/components/lib/supabase";
import { openEmailWithContext } from "@/components/lib/utils/functions";
import { EvacuationCenter, MarkerData } from "@/components/lib/utils/types";
import { useUserStore } from "@/hooks/global-state/user-store";
import NetInfo from "@react-native-community/netinfo";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as LinkingAPI from "expo-linking";
import { RefreshCw, WifiOff } from "lucide-react-native";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";

export default function HomeScreen() {
  const { userId, brgyId } = useUserStore();
  const queryClient = useQueryClient();
  const mapRef = useRef<MapView>(null);
  const [selectedMarker, setSelectedMarker] = useState<any | null>(null);
  const [selectedType, setSelectedType] = useState<
    "marker" | "evac" | "location" | null
  >(null);
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const bannerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(state.isConnected);
      Animated.timing(bannerAnim, {
        toValue: state.isConnected ? 0 : 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    });
    NetInfo.fetch().then((state) => setIsConnected(state.isConnected));
    return () => unsubscribe();
  }, []);

  const bannerStyle = {
    transform: [
      {
        translateY: bannerAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [-50, 0],
        }),
      },
    ],
    opacity: bannerAnim,
  };

  const {
    data: markers = [],
    isPending: markerIsPending,
    error: markersError,
    refetch: markerRefetch,
  } = useQuery<MarkerData[], Error>({
    queryKey: ["markers", userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "get_filtered_markers_mobile",
        {
          p_user_id: userId,
        }
      );

      if (error) throw error;

      return Array.isArray(data) ? data : [];
    },
    staleTime: 1000 * 60 * 2, // cache valid for 2 minutes
    refetchInterval: 1000 * 60 * 2, // fetch every 2 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    placeholderData: [],
  });

  const onlyReports = markers.filter((m) => m.type === "report");

  const {
    locations,
    isFetching,
    error,
    refetch: locationRefetch,
  } = useRescuerLocations("rescuer");

  // 🟩 Fetch evacuation centers
  const {
    data: evacuationCenters = [],
    isError: evacuationError,
    isPending: evacuationIsPending,
    refetch: evacuationRefetch,
  } = useQuery<EvacuationCenter[], Error>({
    queryKey: ["evacuationCenters"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_all_evacuation_centers");

      if (error) throw error;

      const transformed: EvacuationCenter[] =
        data?.map((center: any) => ({
          id: center.id,
          name: center.name ?? "Unnamed Center",
          address: center.address ?? "",
          latitude: center.latitude,
          longitude: center.longitude,
          phone: center.phone ?? "",
          status: center.status ?? "unknown",
          imageUrl: center.imageUrl ?? "",
          barangays: Array.isArray(center.barangays) ? center.barangays : [],
        })) ?? [];

      return transformed;
    },
    staleTime: 1000 * 60 * 2, // cache valid for 2 minutes
    refetchInterval: 1000 * 60 * 2, // fetch every 2 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  useEffect(() => {
    if (isConnected) {
      queryClient.invalidateQueries({ queryKey: ["markers", userId] });
    }
  }, [isConnected]);

  const handleMarkerPress = async (marker: any, type: any) => {
    await mapRef.current?.animateCamera(
      {
        center: { latitude: marker.latitude, longitude: marker.longitude },
        // pitch: 50,
        zoom: 20,
        heading: 0,
      },
      { duration: 800 }
    );
    setSelectedMarker(marker);
    setSelectedType(type);
  };

  // 🔙 Reset camera to Kawit boundary
  const resetCamera = () => {
    mapRef.current?.animateCamera(
      {
        center: { latitude: 14.4450442, longitude: 120.8966581 }, // Kawit center
        pitch: 0,
        zoom: 15,
        heading: 0,
      },
      { duration: 800 }
    );
  };

  const handleViewMap = (marker: any) => {
    if (marker.latitude && marker.longitude) {
      LinkingAPI.openURL(
        `https://www.google.com/maps?q=${marker.latitude},${marker.longitude}`
      );
    } else {
      Alert.alert(
        "No Location Data",
        "This evacuation center has no location information yet."
      );
    }
  };

  if (markersError || evacuationError) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Failed to load map data.</Text>
        <TouchableOpacity
          onPress={() => {
            markerRefetch();
            evacuationRefetch();
          }}
          style={styles.retryButton}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {/* Offline Banner */}
      <Animated.View style={[styles.banner, bannerStyle]}>
        <WifiOff size={18} color="#fff" />
        <Text style={styles.bannerText}>
          {isConnected === false ? "No Internet Connection" : ""}
        </Text>
      </Animated.View>

      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={{ flex: 1 }}
        initialRegion={{
          latitude: 14.4427,
          longitude: 120.8822,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        initialCamera={{
          center: {
            latitude: 14.4427,
            longitude: 120.8822,
          },
          pitch: 0,
          heading: 0,
          altitude: 0,
          zoom: 10,
        }}
        showsUserLocation
        zoomEnabled
        scrollEnabled
        pitchEnabled
        onPress={() => setSelectedMarker(null)}
      >
        {markers.length > 0 &&
          markers.map((val: any) => (
            <Marker
              style={{ width: 60, height: 60 }}
              key={val.id}
              coordinate={{ latitude: val.latitude, longitude: val.longitude }}
              onPress={() => handleMarkerPress(val, "marker")}
            >
              <CustomMarker type={val.type} />
            </Marker>
          ))}

        {evacuationCenters.length > 0 &&
          evacuationCenters?.map((ec, id) => (
            <Marker
              style={{ width: 60, height: 60 }}
              key={ec.id}
              coordinate={{
                latitude: ec.latitude || 0,
                longitude: ec.longitude || 0,
              }}
              onPress={() => handleMarkerPress(ec, "evac")}
            >
              <CustomMarker type="evacuation" />
            </Marker>
          ))}
        {!isFetching &&
          !error &&
          locations.length > 0 &&
          locations.map((loc, id) => (
            <Marker
              style={{ width: 60, height: 60 }}
              key={loc.id}
              coordinate={{
                latitude: loc.latitude || 0,
                longitude: loc.longitude || 0,
              }}
              onPress={() => handleMarkerPress(loc, "location")}
            >
              <CustomMarker type="rescuer" />
            </Marker>
          ))}
      </MapView>

      {/* Reset Button */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity style={styles.resetButton} onPress={resetCamera}>
          <Text style={styles.resetButtonText}>Kawit</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.resetButton}
          disabled={evacuationIsPending || markerIsPending}
          onPress={() => {
            evacuationRefetch();
            markerRefetch();
            locationRefetch();
          }}
        >
          <RefreshCw size={18} color="#000" />
        </TouchableOpacity>
      </View>
      <FloatingDockMobile
        items={onlyReports}
        handleMarkerPress={handleMarkerPress}
      />
      <View style={[styles.drawer]}>
        {selectedMarker && (
          <DrawerImage
            url={
              selectedMarker.imageUrl ||
              selectedMarker.imageurl ||
              (selectedMarker.user && selectedMarker.user.imageUrl)
            }
          />
        )}

        {selectedMarker ? (
          <>
            <Text style={styles.drawerTitle}>
              {selectedType === "evac"
                ? "🏠 Evacuation Center"
                : selectedType === "marker"
                ? "⚠️ Marker Information"
                : selectedType === "location"
                ? "🧍‍♂️ Rescuer Information"
                : ""}
            </Text>

            {/* Title / Name */}
            <Text style={styles.drawerName}>
              {selectedType === "location"
                ? selectedMarker.user?.name || "Unknown rescuer"
                : selectedMarker.name ||
                  selectedMarker.description ||
                  "Unnamed"}
            </Text>

            <Text style={styles.drawerMeta}>
              {selectedType === "location"
                ? selectedMarker.user?.phone_number || "No contact info"
                : selectedMarker.brgy_name ||
                  selectedMarker.address ||
                  selectedMarker.location ||
                  "Barangay info not available"}
            </Text>

            {/* Type / Status */}
            {selectedType === "evac" ? (
              <>
                {/* Barangay badges */}
                <View style={styles.badgeContainer}>
                  {selectedMarker?.barangays?.length > 0 ? (
                    selectedMarker.barangays.map((b: any, key: any) => {
                      const brgy = b.barangays?.name || "Unnamed Barangay";
                      const brgyIdVal = b.barangay_id;
                      const isMine = brgyId && brgyId === brgyIdVal;

                      return (
                        <View
                          key={brgyIdVal + key}
                          style={[
                            styles.badge,
                            isMine ? styles.badgeMine : styles.badgeOther,
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgeText,
                              isMine ? styles.badgeTextMine : undefined,
                            ]}
                            numberOfLines={1}
                          >
                            {brgy}
                          </Text>
                        </View>
                      );
                    })
                  ) : (
                    <Text style={styles.noBadgeText}>No barangay assigned</Text>
                  )}
                </View>
              </>
            ) : (
              <Text style={styles.drawerMetaSmall}>
                Type: {}
                {selectedType === "location" && selectedMarker.user
                  ? selectedMarker.user.user_type || "N/A"
                  : selectedMarker.type || selectedMarker.status || "N/A"}
              </Text>
            )}

            {/* --- Evacuation: show contact + view location */}
            {selectedType === "evac" && (
              <>
                <View style={styles.row}>
                  <TouchableOpacity
                    style={styles.primaryButton}
                    onPress={() => {
                      mapRef?.current?.animateCamera?.(
                        {
                          center: {
                            latitude: selectedMarker.latitude,
                            longitude: selectedMarker.longitude,
                          },
                          pitch: 0,
                          zoom: 18,
                          heading: 0,
                        },
                        { duration: 600 }
                      );
                      handleViewMap(selectedMarker);
                    }}
                  >
                    <Text style={styles.primaryText}>View Location</Text>
                  </TouchableOpacity>

                  {selectedMarker.phone ? (
                    <TouchableOpacity
                      style={styles.secondaryButton}
                      onPress={() =>
                        Linking.openURL(`tel:${selectedMarker.phone}`)
                      }
                    >
                      <Text style={styles.secondaryText}>Call Center</Text>
                    </TouchableOpacity>
                  ) : (
                    <View
                      style={[styles.secondaryButton, styles.disabledButton]}
                    >
                      <Text style={[styles.secondaryText, styles.disabledText]}>
                        No Contact
                      </Text>
                    </View>
                  )}
                </View>
              </>
            )}

            {/* --- Location: show contact + email */}
            {selectedType === "location" && (
              <>
                <View style={styles.row}>
                  {selectedMarker.user &&
                  selectedMarker.user.email &&
                  selectedMarker.user.name ? (
                    <TouchableOpacity
                      style={styles.primaryButton}
                      onPress={() => {
                        const email = selectedMarker.user.email;
                        const name = selectedMarker.user.name;

                        if (email) {
                          openEmailWithContext(email, "user", name);
                        }
                      }}
                    >
                      <Text style={styles.primaryText}>Send Email</Text>
                    </TouchableOpacity>
                  ) : (
                    <View
                      style={[styles.secondaryButton, styles.disabledButton]}
                    >
                      <Text style={[styles.secondaryText, styles.disabledText]}>
                        No Email
                      </Text>
                    </View>
                  )}

                  {selectedMarker.user && selectedMarker.user.phone_number ? (
                    <TouchableOpacity
                      style={styles.secondaryButton}
                      onPress={() =>
                        Linking.openURL(
                          `tel:${selectedMarker.user.phone_number}`
                        )
                      }
                    >
                      <Text style={styles.secondaryText}>Call Rescuer</Text>
                    </TouchableOpacity>
                  ) : (
                    <View
                      style={[styles.secondaryButton, styles.disabledButton]}
                    >
                      <Text style={[styles.secondaryText, styles.disabledText]}>
                        No Contact
                      </Text>
                    </View>
                  )}
                </View>
              </>
            )}

            {/* --- Marker: report vs hazard */}
            {selectedType === "marker" && (
              <>
                {/* If report -> show rescuer data */}
                {selectedMarker.type === "report" ? (
                  <>
                    <Text style={styles.drawerMetaSmall}>
                      Rescuer:{" "}
                      {selectedMarker.rescuer_name || "No rescuer assigned"}
                    </Text>

                    <View style={styles.row}>
                      <TouchableOpacity
                        style={styles.primaryButton}
                        onPress={() => {
                          mapRef?.current?.animateCamera?.(
                            {
                              center: {
                                latitude: selectedMarker.latitude,
                                longitude: selectedMarker.longitude,
                              },
                              pitch: 0,
                              zoom: 18,
                              heading: 0,
                            },
                            { duration: 600 }
                          );
                          handleViewMap(selectedMarker);
                        }}
                      >
                        <Text style={styles.primaryText}>View Location</Text>
                      </TouchableOpacity>

                      {selectedMarker.rescuer_phone_number ? (
                        <TouchableOpacity
                          style={styles.secondaryButton}
                          onPress={() =>
                            Linking.openURL(
                              `tel:${selectedMarker.rescuer_phone_number}`
                            )
                          }
                        >
                          <Text style={styles.secondaryText}>Call Rescuer</Text>
                        </TouchableOpacity>
                      ) : (
                        <View
                          style={[
                            styles.secondaryButton,
                            styles.disabledButton,
                          ]}
                        >
                          <Text
                            style={[styles.secondaryText, styles.disabledText]}
                          >
                            No Rescuer Yet
                          </Text>
                        </View>
                      )}
                    </View>
                  </>
                ) : (
                  <>
                    <View style={styles.row}>
                      <TouchableOpacity
                        style={styles.primaryButton}
                        onPress={() => {
                          mapRef?.current?.animateCamera?.(
                            {
                              center: {
                                latitude: selectedMarker.latitude,
                                longitude: selectedMarker.longitude,
                              },
                              pitch: 0,
                              zoom: 18,
                              heading: 0,
                            },
                            { duration: 600 }
                          );
                          handleViewMap(selectedMarker);
                        }}
                      >
                        <Text style={styles.primaryText}>View Location</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </>
            )}

            {/* Close */}
            <TouchableOpacity
              onPress={() => setSelectedMarker(null)}
              style={styles.closeButton}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </>
        ) : (
          <Text style={styles.drawerHint}>Tap a marker to view details</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    width: "100%",
    backgroundColor: "#DC2626",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    gap: 6,
    zIndex: 1000,
  },
  bannerText: { color: "#fff", fontWeight: "600" },
  drawer: {
    position: "absolute",
    bottom: 50,
    width: "100%",
    backgroundColor: "#fff",
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    elevation: 10,
  },
  drawerTitle: { fontSize: 20, fontWeight: "bold", marginBottom: 8 },
  drawerText: { fontSize: 16, marginBottom: 4 },
  drawerHint: { textAlign: "center", color: "#666" },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    gap: 8,
    position: "absolute",
    top: 12,
    right: 60,
  },

  resetButton: {
    backgroundColor: "#ffffff",
    opacity: 0.9,
    borderRadius: 5,
    paddingVertical: 10,
    paddingHorizontal: 14,
    elevation: 3,
    alignItems: "center",
    justifyContent: "center",
  },

  resetButtonText: {
    color: "#000",
    fontWeight: "bold",
    textAlign: "center",
  },
  refetchButton: {
    position: "absolute",
    top: 12,
    right: 60,
    backgroundColor: "#2563eb",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    elevation: 5,
  },
  refetchButtonText: { color: "#fff", fontWeight: "bold" },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorText: {
    color: "#b91c1c",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
  },
  retryButton: {
    backgroundColor: "#b91c1c",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 6,
  },
  retryButtonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  /* -------- Drawer additions ---------- */
  drawerName: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0f172a",
    marginTop: 6,
  },
  drawerMeta: {
    color: "#475569",
    marginTop: 6,
    fontSize: 14,
  },
  // drawerMetaSmall: {
  //   color: "#64748b",
  //   marginTop: 4,
  //   fontSize: 13,
  // },
  sectionLabel: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: "600",
    color: "#0f172a",
  },
  row: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    alignItems: "center",
  },
  primaryButton: {
    flex: 1,
    backgroundColor: "#2563eb",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  primaryText: { color: "#fff", fontWeight: "700" },
  secondaryButton: {
    marginLeft: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#10b981",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { color: "#fff", fontWeight: "700" },
  disabledButton: { backgroundColor: "#e6e7ea" },
  disabledText: { color: "#9aa0a6" },
  closeButton: {
    marginTop: 14,
    backgroundColor: "#111827",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  closeButtonText: { color: "#fff", fontWeight: "700" },
  drawerMetaSmall: { color: "#64748b", marginTop: 6, fontSize: 13 },
  // badge
  noBadgeText: { color: "#9CA3AF", fontSize: 12, padding: 4 },
  badgeContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: 12,
    gap: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  badgeMine: { backgroundColor: "#ECFDF5", borderColor: "#10B981" },
  badgeOther: { backgroundColor: "#F3F4F6", borderColor: "#E5E7EB" },
  badgeText: { fontSize: 13, color: "#374151", maxWidth: 180 },
  badgeTextMine: { color: "#065F46", fontWeight: "600" },
  // noBadgeText: { color: "#9CA3AF", fontSize: 12, padding: 4 },
});
