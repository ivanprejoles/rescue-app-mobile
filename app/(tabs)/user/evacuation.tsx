import LoadingScreen from "@/components/global/loading-screen";
import { supabase } from "@/components/lib/supabase";
import { queryClient } from "@/components/lib/utils/cacheClient";
import { EvacuationCenter } from "@/components/lib/utils/types";
import { useUserStore } from "@/hooks/global-state/user-store";
import NetInfo from "@react-native-community/netinfo";
import { useQuery } from "@tanstack/react-query";
import * as LinkingAPI from "expo-linking";
import {
  ChevronDown,
  ChevronUp,
  MapPin,
  Phone,
  WifiOff,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from "react-native";
import Animated, {
  Easing,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
// import { EvacuationCenter } 

const defaultImage = require("@/assets/images/evacuation.png");
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function EvacuationPage() {
  const { brgyId } = useUserStore();
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const bannerProgress = useSharedValue(0);

  const bannerStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: bannerProgress.value * 50 - 50, // moves from -50 to 0
      },
    ],
    opacity: bannerProgress.value,
  }));

  // ✅ Monitor network
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(state.isConnected);
    });
    NetInfo.fetch().then((state) => setIsConnected(state.isConnected));
    return () => unsubscribe();
  }, []);

  // ✅ Animate banner on disconnect/reconnect
  // Animate banner on disconnect/reconnect
  useEffect(() => {
    if (isConnected === false) {
      bannerProgress.value = withTiming(1, { duration: 300 });
    } else {
      bannerProgress.value = withTiming(0, { duration: 300 });
    }
  }, [isConnected]);

  const {
    data: evacCenters = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery<EvacuationCenter[], Error>({
    queryKey: ["evacuationCenters"],
    queryFn: async () => {
      try {
        const { data, error } = await supabase.rpc(
          "get_all_evacuation_centers"
        );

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

        // ✅ store fresh data to cache
        queryClient.setQueryData(["evacuationCenters"], transformed);

        return transformed;
      } catch (err) {
        console.warn("Failed to fetch evacuation centers, using cache:", err);
        const cached = queryClient.getQueryData<EvacuationCenter[]>([
          "evacuationCenters",
        ]);
        return Array.isArray(cached) ? cached : [];
      }
    },
    staleTime: 1000 * 60 * 3, // 3 min
    gcTime: Infinity, // keep cache
    refetchOnReconnect: true,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
    refetchInterval: 1000 * 60 * 3,
    networkMode: "online", // try online first
    placeholderData: () =>
      queryClient.getQueryData<EvacuationCenter[]>(["evacuationCenters"]) ?? [],
  });

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const newSet = new Set(prev);
      newSet.has(id) ? newSet.delete(id) : newSet.add(id);
      return newSet;
    });
  };

  const handleViewMap = (center: EvacuationCenter) => {
    if (center.latitude && center.longitude) {
      LinkingAPI.openURL(
        `https://www.google.com/maps?q=${center.latitude},${center.longitude}`
      );
    } else {
      Alert.alert(
        "No Location Data",
        "This evacuation center has no location information yet."
      );
    }
  };

  const handleCallCenter = (center: EvacuationCenter) => {
    if (center.phone) {
      LinkingAPI.openURL(`<tel:1>center.phone</tel:1>`);
    } else {
      Alert.alert(
        "No Contact Number",
        "This evacuation center does not have a contact number."
      );
    }
  };

  if (isLoading || isFetching) {
    return <LoadingScreen />;
  }

  if (isError) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Failed to load evacuations.</Text>
        <TouchableOpacity onPress={() => refetch()} style={styles.retryButton}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {/* ✅ Offline Banner */}
      <Animated.View
        style={[
          styles.bannerContainer,
          bannerStyle,
          {
            display:
              isConnected === false || bannerProgress.value > 0
                ? "flex"
                : "none",
          },
        ]}
      >
        <WifiOff size={18} color="#fff" />
        <Text style={styles.bannerText}>No Internet Connection</Text>
      </Animated.View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isFetching}
            onRefresh={() => refetch()}
            colors={["#22C55E"]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {evacCenters.length === 0 ? (
          <View style={styles.emptyContainer}>
            <MapPin size={60} color="#D1D5DB" />
            <Text style={styles.emptyText}>No evacuation centers found.</Text>
          </View>
        ) : (
          evacCenters.map((center) => {
            const isExpanded = expandedIds.has(center.id);
            const badges = center.barangays ?? [];

            return (
              <View key={center.id} style={[styles.card, styles.defaultCard]}>
                <Image
                  source={
                    center.imageUrl ? { uri: center.imageUrl } : defaultImage
                  }
                  style={styles.image}
                  resizeMode="stretch"
                />

                {/* Barangay badges */}
                <View style={styles.badgeContainer}>
                  {badges.length > 0 ? (
                    badges.map((b) => {
                      const isMine = brgyId && b.id === brgyId;
                      return (
                        <View
                          key={b.id}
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
                            {b.name}
                          </Text>
                        </View>
                      );
                    })
                  ) : (
                    <Text style={styles.noBadgeText}>No barangay assigned</Text>
                  )}
                </View>

                <TouchableOpacity
                  onPress={() => toggleExpand(center.id)}
                  style={styles.header}
                >
                  <View style={styles.headerTextContainer}>
                    <Text style={styles.centerName}>{center.name}</Text>
                    <Text
                      style={[
                        styles.status,
                        center.status === "open"
                          ? styles.openStatus
                          : center.status === "full"
                          ? styles.fullStatus
                          : styles.closedStatus,
                      ]}
                    >
                      {center.status?.toUpperCase?.() ?? ""}
                    </Text>
                  </View>
                  {isExpanded ? (
                    <ChevronUp size={20} color="#374151" />
                  ) : (
                    <ChevronDown size={20} color="#374151" />
                  )}
                </TouchableOpacity>

                {isExpanded && (
                  <Animated.View
                    layout={LinearTransition.duration(300).easing(
                      Easing.inOut(Easing.ease)
                    )}
                    style={styles.body}
                  >
                    <View style={styles.infoRow}>
                      <Text style={styles.infoLabel}>📍 Location</Text>
                      <Text style={styles.infoValue}>
                        {center.address || "Not available"}
                      </Text>
                    </View>

                    <View style={styles.infoRow}>
                      <Text style={styles.infoLabel}>☎ Contact</Text>
                      <Text style={styles.infoValue}>
                        {center.phone || "Not available"}
                      </Text>
                    </View>

                    <View style={styles.buttonRow}>
                      <TouchableOpacity
                        style={[styles.button, styles.mapButton]}
                        onPress={() => handleViewMap(center)}
                      >
                        <MapPin size={16} color="#fff" />
                        <Text style={styles.mapButtonText}>View on Map</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.button, styles.callButton]}
                        onPress={() => handleCallCenter(center)}
                      >
                        <Phone size={16} color="#fff" />
                        <Text style={styles.callButtonText}>Call Center</Text>
                      </TouchableOpacity>
                    </View>
                  </Animated.View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bannerContainer: {
    position: "absolute", // fixes it
    top: 0, // at the top
    left: 0,
    right: 0,
    width: "100%", // full width
    backgroundColor: "#DC2626",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    gap: 6,
    zIndex: 1000,
  },
  bannerText: {
    color: "#fff",
    fontWeight: "600",
  },
  scroll: { flex: 1, backgroundColor: "#F9FAFB" },
  scrollContent: { padding: 20, paddingBottom: 40 },
  card: {
    borderRadius: 14,
    marginBottom: 18,
    backgroundColor: "white",
    overflow: "hidden",
    elevation: 2,
  },
  defaultCard: { borderWidth: 1, borderColor: "#E6E6E6" },
  image: { width: "100%", height: 200 },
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
  },
  badgeMine: { backgroundColor: "#ECFDF5", borderColor: "#10B981" },
  badgeOther: { backgroundColor: "#F3F4F6", borderColor: "#E5E7EB" },
  badgeText: { fontSize: 13, color: "#374151", maxWidth: 180 },
  badgeTextMine: { color: "#065F46", fontWeight: "600" },
  noBadgeText: { color: "#9CA3AF", fontSize: 12, padding: 4 },
  header: {
    paddingHorizontal: 12,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTextContainer: { flex: 1, paddingRight: 12 },
  centerName: { fontSize: 16, fontWeight: "600", color: "#111827" },
  status: { marginTop: 4, fontSize: 13, fontWeight: "500" },
  openStatus: { color: "#16A34A" },
  fullStatus: { color: "#D97706" },
  closedStatus: { color: "#6B7280" },
  body: {
    paddingHorizontal: 12,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  infoLabel: { color: "#374151", fontSize: 14 },
  infoValue: { color: "#6B7280", fontSize: 14 },
  buttonRow: { flexDirection: "row", marginTop: 8, gap: 8 },
  button: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 10,
  },
  mapButton: { backgroundColor: "#0284c7" },
  mapButtonText: { color: "#fff", marginLeft: 8, fontWeight: "600" },
  callButton: { backgroundColor: "#16a34a", marginLeft: 8 },
  callButtonText: { color: "#fff", marginLeft: 8, fontWeight: "600" },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "white",
  },
  loadingText: { color: "#4B5563", marginTop: 8, fontSize: 15 },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 80,
  },
  emptyText: { color: "#6B7280", fontSize: 15, marginTop: 12 },
  offlineContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  offlineText: { color: "#6B7280", marginTop: 10, fontSize: 16 },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: "#fee2e2",
    borderRadius: 8,
    margin: 16,
  },
  errorText: {
    color: "#b91c1c",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: "#b91c1c",
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 6,
  },
  retryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
  },
});
