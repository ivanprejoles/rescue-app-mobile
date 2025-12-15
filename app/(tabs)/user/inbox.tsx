import { AnnouncementCard } from "@/components/global/announcement-card";
import LoadingScreen from "@/components/global/loading-screen";
import { supabase } from "@/components/lib/supabase";
import { queryClient } from "@/components/lib/utils/cacheClient";
import { Announcement } from "@/components/lib/utils/types";
import NetInfo from "@react-native-community/netinfo";
import { useQuery } from "@tanstack/react-query";
import { WifiOff } from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";

import {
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
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

// Enable animation for Android
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function AnnouncementScreen() {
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

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setIsConnected(state.isConnected);
    });
    NetInfo.fetch().then((state) => setIsConnected(state.isConnected));
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (isConnected === false) {
      bannerProgress.value = withTiming(1, { duration: 300 });
    } else {
      bannerProgress.value = withTiming(0, { duration: 300 });
    }
  }, [isConnected]);

  const {
    data: announcements = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery<Announcement[], Error>({
    queryKey: ["announcements"],
    queryFn: async () => {
      // const { data, error } = await supabase
      //   .from("announcements")
      //   .select("id, title, description, status, date")
      //   .in("status", ["information", "urgent", "warning"])
      //   .order("date", { ascending: false });

      // if (error) throw error;
      // return data ?? [];
      try {
        const { data, error } = await supabase
          .from("announcements")
          .select("id, title, description, status, date")
          .in("status", ["information", "urgent", "warning"])
          .order("date", { ascending: false });

        if (error) throw error;

        if (Array.isArray(data)) {
          queryClient.setQueryData(["announcements"], data);
          return data;
        }

        // fallback to cache
        const cached = queryClient.getQueryData<Announcement[]>([
          "announcements",
        ]);
        return Array.isArray(cached) ? cached : [];
      } catch (err) {
        console.warn("Fetch announcements failed, using cache:", err);
        const cached = queryClient.getQueryData<Announcement[]>([
          "announcements",
        ]);
        return Array.isArray(cached) ? cached : [];
      }
    },
    staleTime: 1000 * 60 * 5, // cache fresh for 5 minutes
    gcTime: Infinity, // never garbage collect
    refetchOnReconnect: true, // auto refetch when network returns
    refetchOnMount: true, // ✅ ensures fresh fetch first time
    refetchOnWindowFocus: false,
    refetchInterval: 1000 * 60 * 3, // every 3 mins
    networkMode: "online",
    placeholderData: () => queryClient.getQueryData(["announcements"]) ?? [],
  });

  useEffect(() => {
    const channel = supabase
      .channel("realtime-announcements")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "announcements" },
        (payload: any) => {
          queryClient.setQueryData(
            ["announcements"],
            (old: Announcement[] = []) => {
              let newData = [...old];

              switch (payload.eventType) {
                case "INSERT":
                  newData = [payload.new, ...old];
                  break;
                case "UPDATE":
                  newData = old.map((a) =>
                    a.id === payload.new.id ? payload.new : a
                  );
                  break;
                case "DELETE":
                  newData = old.filter((a) => a.id !== payload.old.id);
                  break;
              }

              return newData;
            }
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    refetch().finally(() => setRefreshing(false));
  }, [refetch]);

  const groupedAnnouncements = useMemo(() => {
    return groupAnnouncementsByTime(announcements);
  }, [announcements]);

  if (isLoading) {
    return <LoadingScreen />;
  }

  function groupAnnouncementsByTime(announcements: Announcement[]) {
    const today = new Date();
    const dayMs = 1000 * 60 * 60 * 24;

    const todayDateOnly = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );

    const groups: Record<string, Announcement[]> = {
      Today: [],
      Yesterday: [],
      "This Week": [],
      "This Month": [],
      "> 1 Month": [],
    };

    announcements.forEach((a) => {
      const fullDate = new Date(a.date);
      const dateOnly = new Date(
        fullDate.getFullYear(),
        fullDate.getMonth(),
        fullDate.getDate()
      );
      const diffDays = Math.floor(
        (todayDateOnly.getTime() - dateOnly.getTime()) / dayMs
      );

      if (diffDays === 0) groups["Today"].push(a);
      else if (diffDays === 1) groups["Yesterday"].push(a);
      else if (diffDays <= 7) groups["This Week"].push(a);
      else if (
        fullDate.getMonth() === today.getMonth() &&
        fullDate.getFullYear() === today.getFullYear()
      ) {
        groups["This Month"].push(a);
      } else {
        groups["> 1 Month"].push(a);
      }
    });

    return groups;
  }

  if (isError) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Failed to load announcements.</Text>
        <TouchableOpacity onPress={() => refetch()} style={styles.retryButton}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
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
        style={{
          paddingHorizontal: 10,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || isFetching}
            onRefresh={onRefresh}
            colors={["#0284C7"]}
          />
        }
      >
        {/* Compute if empty */}
        {Object.values(groupedAnnouncements).every(
          (items) => items.length === 0
        ) ? (
          <Text style={styles.emptyText}>No announcements found.</Text>
        ) : (
          Object.entries(groupedAnnouncements).map(([label, items]) =>
            items.length === 0 ? null : (
              <View key={label}>
                {/* Header / Separator */}
                <View style={styles.separatorContainer}>
                  <Text style={[styles.separatorText, { color: "#0284C7" }]}>
                    {label}
                  </Text>
                  <View style={styles.separatorLine} />
                </View>

                {items.map((announcement) => (
                  <AnnouncementCard
                    key={announcement.id}
                    announcement={announcement}
                  />
                ))}
              </View>
            )
          )
        )}
      </ScrollView>
    </View>
  );
}

export const styles = StyleSheet.create({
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
    zIndex: 1000, // stay above other content
  },
  bannerText: {
    color: "#fff",
    fontWeight: "600",
  },
  container: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    padding: 10,
  },
  pageHeader: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 12,
    color: "#111827",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  badge: {
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  badgeText: {
    color: "#FFF",
    fontWeight: "600",
    fontSize: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 6,
  },
  description: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 20,
  },
  expandButton: {
    marginTop: 8,
  },
  expandText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#0284C7",
  },
  date: {
    fontSize: 12,
    color: "#6B7280",
    fontStyle: "italic",
  },
  emptyText: {
    textAlign: "center",
    marginTop: 40,
    color: "#6B7280",
  },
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
  separatorContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 12,
  },
  separatorText: {
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 16, // text slightly inset from the screen
  },
  separatorLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#D1D5DB", // default gray
    opacity: 0.5,
    marginLeft: 8, // gap between text and line
  },
});
