import { CustomMarker } from "@/components/global/custom-marker";
import { DrawerImage } from "@/components/global/drawer-image";
import { FloatingDockMobile } from "@/components/global/floating-dock";
import { RealtimeTrackButton } from "@/components/global/location-tracker-button";
import PromptModal from "@/components/global/prompt-modal";
import { useRescuerLocations } from "@/components/lib/actions/locations";
import {
  handleProvideAssistance,
  useMarkers,
} from "@/components/lib/actions/markers";
import { supabase } from "@/components/lib/supabase";
import { openEmailWithContext } from "@/components/lib/utils/functions";
import { EvacuationCenter } from "@/components/lib/utils/types";
import { useUserStore } from "@/hooks/global-state/user-store";
import { usePrompt } from "@/hooks/use-prompt";
import { Ionicons } from "@expo/vector-icons";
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
import { Toast } from "toastify-react-native";

export default function HomeScreen() {
  const { ask, promptProps } = usePrompt();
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
    markers,
    refetch: markerRefetch,
    isPending: markerIsPending,
    error: markersError,
  } = useMarkers(userId, mapRef);

  const myAssignedMarkers = markers?.filter((m) => m.rescuer_id === userId);

  const {
    locations,
    isFetching,
    refetch: locationRefetch,
    error,
  } = useRescuerLocations("user");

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

      // Transform the data to ensure consistent defaults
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
    staleTime: 1000 * 60 * 3, // 3 minutes
    gcTime: 1000 * 60 * 5, // 5 minutes
    networkMode: "offlineFirst",
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    placeholderData: () =>
      queryClient.getQueryData<EvacuationCenter[]>(["evacuationCenters"]) ?? [],
  });

  const handleMarkerPress = async (marker: any, type: any) => {
    // Do nothing if same marker is clicked
    if (selectedMarker?.id === marker.id) return;

    await mapRef.current?.animateCamera(
      {
        center: { latitude: marker.latitude, longitude: marker.longitude },
        pitch: 50,
        zoom: 20,
        heading: 0,
      },
      { duration: 800 }
    );

    // Always use function form to avoid stale state
    setSelectedMarker((prev: any) => marker);
    setSelectedType((prev) => type);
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

  if (markersError || evacuationError) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Failed to load map data.</Text>
        <TouchableOpacity
          onPress={() => {
            markerRefetch();
            evacuationRefetch();
            locationRefetch();
          }}
          style={styles.retryButton}
        >
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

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

  console.log(markers);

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
          markers.map((val: any, id: any) => (
            <Marker
              style={{ width: 60, height: 60 }}
              key={id}
              coordinate={{ latitude: val.latitude, longitude: val.longitude }}
              onPress={() => handleMarkerPress(val, "marker")}
            >
              <CustomMarker type={val.type} />
            </Marker>
          ))}

        {!isFetching &&
          !error &&
          evacuationCenters.length > 0 &&
          evacuationCenters?.map((ec, id: any) => (
            <Marker
              style={{ width: 60, height: 60 }}
              key={id}
              coordinate={{
                latitude: ec.latitude || 0,
                longitude: ec.longitude || 0,
              }}
              onPress={() => handleMarkerPress(ec, "evac")}
            >
              <CustomMarker type="evacuation" />
            </Marker>
          ))}

        {locations.length > 0 &&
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
              <CustomMarker type="user" />
            </Marker>
          ))}
      </MapView>

      {/* Reset Button */}
      <View style={styles.buttonContainer}>
        <RealtimeTrackButton
          userId={userId}
          mapRef={mapRef}
          userType="rescuer"
        />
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
        items={myAssignedMarkers}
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
            {/* {selectedMarker.type === "report" && (
              <TouchableOpacity
                style={[
                  styles.assistButton,
                  selectedMarker.rescuer_id
                    ? styles.assistButtonDisabled
                    : null,
                ]}
                disabled={!!selectedMarker.rescuer_id}
                onPress={() =>
                  handleProvideAssistance(selectedMarker.id, userId, () => {
                    setSelectedMarker(null);
                    setSelectedType(null);
                  })
                }
              >
                <Ionicons
                  name={selectedMarker.rescuer_id ? "flag" : "medkit"}
                  size={22}
                  color={selectedMarker.rescuer_id ? "#fff" : "#ccc"}
                />
              </TouchableOpacity>
            )} */}
            {selectedMarker.type === "report" && (
              <View style={styles.assistContainer}>
                {/* ---------- STATUS: PENDING ---------- */}
                {selectedMarker.status === "Pending" && (
                  <TouchableOpacity
                    style={styles.assistButton}
                    onPress={() =>
                      handleProvideAssistance(
                        selectedMarker.id,
                        userId,
                        "Assigned",
                        () => {
                          setSelectedMarker(null);
                          setSelectedType(null);
                        }
                      )
                    }
                  >
                    <Ionicons name="medkit" size={22} color="#fff" />
                    <Text style={styles.label}>Assist</Text>
                  </TouchableOpacity>
                )}
                {selectedMarker.status === "Closed" && (
                  <TouchableOpacity
                    style={[styles.assistButton, styles.assistButtonDisabled]}
                    disabled={true}
                  >
                    <Ionicons name="shield-checkmark" size={22} color="#fff" />
                    <Text style={styles.label}>Closed</Text>
                  </TouchableOpacity>
                )}

                {/* ---------- STATUS: ASSIGNED / RESOLVED / FAILED ---------- */}
                {(selectedMarker.status === "Assigned" ||
                  selectedMarker.status === "Resolved" ||
                  selectedMarker.status === "Unresolved") && (
                  <>
                    {/* If this rescuer is NOT the assigned rescuer → disable whole block */}
                    {selectedMarker.rescuer_id !== userId ? (
                      <TouchableOpacity
                        style={[
                          styles.assistButton,
                          styles.assistButtonDisabled,
                        ]}
                        disabled={true}
                      >
                        <Ionicons name="flag" size={22} color="#fff" />
                        <Text style={styles.label}>Assigned</Text>
                      </TouchableOpacity>
                    ) : (
                      // This rescuer IS the assigned rescuer → show Resolve + Fail buttons
                      <View style={{ flexDirection: "row", gap: 10 }}>
                        {/* ✔ RESOLVE BUTTON */}
                        <TouchableOpacity
                          disabled={selectedMarker.status === "Resolved"}
                          style={[
                            styles.assistButton,
                            styles.resolveButton,
                            selectedMarker.status === "Resolved" &&
                              styles.assistButtonDisabled,
                          ]}
                          onPress={async () => {
                            const reason = await ask(
                              "Why is this mission marked as resolved?"
                            );
                            if (!reason) {
                              Toast.error(
                                "A reason is required to mark this mission as resolved."
                              );

                              return;
                            }

                            handleProvideAssistance(
                              selectedMarker.id,
                              userId,
                              "Resolved",
                              () => {
                                setSelectedMarker(null);
                                setSelectedType(null);
                              },
                              reason
                            );
                          }}
                        >
                          <Ionicons name="checkmark" size={22} color="#fff" />
                          <Text style={styles.label}>Resolved</Text>
                        </TouchableOpacity>

                        {/* ✖ FAIL BUTTON */}
                        <TouchableOpacity
                          disabled={selectedMarker.status === "Unresolved"}
                          style={[
                            styles.assistButton,
                            styles.failButton,
                            selectedMarker.status === "Unresolved" &&
                              styles.assistButtonDisabled,
                          ]}
                          onPress={async () => {
                            const reason = await ask("Why is this unresolved?");
                            if (!reason) {
                              Toast.error(
                                "Please provide a reason before marking as unresolved."
                              );
                              return;
                            }

                            handleProvideAssistance(
                              selectedMarker.id,
                              userId,
                              "Unresolved",
                              () => {
                                setSelectedMarker(null);
                                setSelectedType(null);
                              },
                              reason
                            );
                          }}
                        >
                          <Ionicons name="close" size={22} color="#fff" />
                          <Text style={styles.label}>Unresolved</Text>
                        </TouchableOpacity>
                        <PromptModal
                          visible={promptProps.visible}
                          message={promptProps.message}
                          onConfirm={promptProps.confirm}
                          onCancel={promptProps.cancel}
                        />
                      </View>
                    )}
                  </>
                )}
              </View>
            )}

            <Text style={styles.drawerTitle}>
              {selectedType === "evac"
                ? "🏠 Evacuation Center"
                : selectedType === "marker"
                ? "⚠️ Marker Information"
                : selectedType === "location"
                ? "🧍‍♂️ User Information"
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
                    selectedMarker.barangays.map((b: any, index: any) => {
                      const brgy = b.barangays?.name || "Unnamed Barangay";
                      const brgyIdVal = b.barangay_id;
                      const isMine = brgyId && brgyId === brgyIdVal;

                      return (
                        <View
                          key={index}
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
                          openEmailWithContext(email, "rescuer", name);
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
                      <Text style={styles.secondaryText}>Call User</Text>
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
                      User: {selectedMarker.user_name || "No user name"}
                    </Text>
                    <Text style={styles.drawerMetaSmall}>
                      Rescuer:{" "}
                      {selectedMarker.rescuer_name || "No rescuer assigned"}
                    </Text>

                    <View style={styles.justifyCenter}>
                      {selectedMarker.user_phone_number ? (
                        <TouchableOpacity
                          style={styles.justifyButton}
                          onPress={() =>
                            Linking.openURL(
                              `tel:${selectedMarker.user_phone_number}`
                            )
                          }
                        >
                          <Text style={styles.secondaryText}>Call User</Text>
                        </TouchableOpacity>
                      ) : (
                        <View
                          style={[styles.justifyButton, styles.disabledButton]}
                        >
                          <Text
                            style={[styles.secondaryText, styles.disabledText]}
                          >
                            No User
                          </Text>
                        </View>
                      )}

                      {selectedMarker.rescuer_phone_number ? (
                        <TouchableOpacity
                          style={styles.justifyButton}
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
                          style={[styles.justifyButton, styles.disabledButton]}
                        >
                          <Text
                            style={[styles.secondaryText, styles.disabledText]}
                          >
                            No Rescuer Yet
                          </Text>
                        </View>
                      )}
                    </View>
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
                ) : (
                  // Non-report hazards: only view location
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
  floatingTrackButton: {
    position: "absolute",
    right: 20,
    bottom: 140, // stays above the drawer
    backgroundColor: "#2563eb",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 30,
    elevation: 5,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    zIndex: 999,
  },

  floatingTrackText: {
    color: "white",
    fontWeight: "600",
    fontSize: 14,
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
    elevation: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  resetButtonText: {
    color: "#000",
    fontWeight: "bold",
    textAlign: "center",
  },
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
  justifyCenter: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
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
  justifyButton: {
    flex: 1,
    paddingVertical: 10,
    // paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#10b981",
    alignItems: "center",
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
  assistContainer: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    gap: 10,
    zIndex: 999,
  },

  // assistButton: {
  //   backgroundColor: "#007bff",
  //   borderRadius: 50,
  //   width: 44,
  //   height: 44,
  //   justifyContent: "center",
  //   alignItems: "center",
  //   shadowColor: "#000",
  //   shadowOffset: { width: 0, height: 2 },
  //   shadowOpacity: 0.3,
  //   shadowRadius: 3,
  //   elevation: 5,
  // },
  assistButton: {
    backgroundColor: "#007bff",
    borderRadius: 50,

    paddingHorizontal: 16,
    paddingVertical: 10,

    flexDirection: "row", // ⬅️ icon + text in row
    alignItems: "center", // ⬅️ vertical center
    justifyContent: "center",

    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 5,
  },

  actionButton: {
    width: 44,
    height: 44,
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 5,
  },

  assistButtonDisabled: {
    backgroundColor: "#ccc",
  },

  assignedButtonsRow: {
    flexDirection: "row",
    gap: 10,
  },

  resolveButton: {
    backgroundColor: "#2ecc71",
  },

  failButton: {
    backgroundColor: "#e74c3c",
  },
  label: {
    color: "white",
    fontWeight: "bold",
    marginLeft: 6,
  },
});
