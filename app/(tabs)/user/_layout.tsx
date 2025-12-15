import { supabase } from "@/components/lib/supabase";
import {
  asyncStoragePersister,
  queryClient,
} from "@/components/lib/utils/cacheClient";
import { useUserStore } from "@/hooks/global-state/user-store";
import { useAuth } from "@clerk/clerk-expo";
import {
  AntDesign,
  Feather,
  FontAwesome6,
  Foundation,
} from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { onlineManager } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { Tabs, usePathname, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Platform, Text } from "react-native";

const OFFLINE_QUEUE_KEY = "offline_reports_queue";

// 🔌 Tell React Query when online/offline
onlineManager.setEventListener((setOnline) => {
  return NetInfo.addEventListener((state) => {
    setOnline(!!state.isConnected);
  });
});

export default function UserTabsLayout() {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const { userId: id, setUser, userType } = useUserStore();
  const { userId, signOut } = useAuth();
  const syncing = useRef(false); // prevent multiple syncs
  const [bannerAnim] = useState(new Animated.Value(0)); // banner animation
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const checkUserType = async () => {
      if (!userId) return;

      const { data, error } = await supabase
        .from("users")
        .select("id, user_id, brgy_id, user_type")
        .eq("user_id", userId)
        .maybeSingle();

      if (error || !data) {
        console.warn("User profile missing → logging out user...");

        await signOut(); // 👈 Clerk logout
        router.replace("/auth/sign-in"); // 👈 Redirect to sign-in

        throw new Error("User not found"); // Trigger React Query error state
      }
      if (userType !== data.user_type) {
        setUser(data.id, data.brgy_id, data.user_type);
      }
      // ✅ Redirect based on new user type
      if (data.user_type === "rescuer") {
        router.replace("/(tabs)/rescuer");
      }
      if (data.user_type === "unverified") {
        router.replace("/auth/verification");
      }
    };

    checkUserType();
  }, [pathname, userId, setUser, router]);

  // ✅ Animated internet banner
  useEffect(() => {
    Animated.timing(bannerAnim, {
      toValue: isConnected === false ? 1 : 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [isConnected]);

  // ✅ Smart Offline Sync
  const syncOfflineReports = useCallback(async () => {
    if (syncing.current) return;
    syncing.current = true;

    try {
      const stored = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
      if (!stored) return;

      let queue = JSON.parse(stored);
      if (!Array.isArray(queue) || queue.length === 0) return;

      // 🕒 Sort by created_at (newest first)
      queue.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      while (queue.length > 0) {
        const latestReport = queue[0];

        // ⚠️ Skip invalid UUID user_id
        if (
          !latestReport.user_id ||
          typeof latestReport.user_id !== "string" ||
          latestReport.user_id.startsWith("user_")
        ) {
          console.warn("⚠️ Invalid user_id removed:", latestReport.user_id);
          queue.shift();
          await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
          continue;
        }

        const { error } = await supabase.from("markers").insert([latestReport]);

        if (error) {
          console.error("❌ Sync error:", error.message);
          // remove failed record and try the next
          queue.shift();
          await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
        } else {
          await AsyncStorage.removeItem(OFFLINE_QUEUE_KEY);
          queryClient.invalidateQueries({ queryKey: ["markers"] });
          break; // stop once one success
        }
      }

      if (queue.length === 0) {
        await AsyncStorage.removeItem(OFFLINE_QUEUE_KEY);
      }
    } catch (error) {
      console.error("⚠️ Sync process failed:", error);
    } finally {
      syncing.current = false;
    }
  }, []);

  // ✅ Track Internet status
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const connected = !!state.isConnected;
      setIsConnected(connected);

      if (connected) {
        syncOfflineReports();
      }
    });

    NetInfo.fetch().then((state) => {
      const connected = !!state.isConnected;
      setIsConnected(connected);
      if (connected) {
        syncOfflineReports();
      }
    });

    return () => unsubscribe();
  }, [syncOfflineReports]);

  // ✅ Load user data when available
  useEffect(() => {
    if (!id && userId) {
      (async () => {
        const { data, error } = await supabase
          .from("users")
          .select("id, user_id, brgy_id, user_type")
          .eq("user_id", userId)
          .maybeSingle();

        if (error || !data) {
          console.warn("User profile missing → logging out user...");

          await signOut();
          router.replace("/auth/sign-in");

          throw new Error("User not found");
        }

        setUser(data.id, data.brgy_id, data.user_type);
      })();
    }
  }, [id, userId, setUser]);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister: asyncStoragePersister }}
      onSuccess={() => console.log("Cache hydration successful")}
    >
      {/* 🔻 Internet banner */}
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          backgroundColor: "white",
          paddingVertical: 8,
          zIndex: 1000,
          opacity: bannerAnim,
          transform: [
            {
              translateY: bannerAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [-50, 0],
              }),
            },
          ],
        }}
      >
        <Text
          style={{
            textAlign: "center",
            color: "white",
            fontWeight: "bold",
          }}
        >
          ⚠️ No Internet Connection
        </Text>
      </Animated.View>

      {/* 🧭 App Tabs */}
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: "black",
          headerShown: false,
          tabBarStyle: {
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            padding: 0,
            backgroundColor: "white",
            height: Platform.OS === "ios" ? 80 : 50,
            borderTopWidth: 0.5,
            borderTopColor: "#ccc",
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Home",
            tabBarIcon: ({ color }) => (
              <AntDesign name="home" size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="evacuation"
          options={{
            title: "Evacuation",
            tabBarIcon: ({ color }) => (
              <FontAwesome6 name="hospital-wide" size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="create"
          options={{
            title: "Report",
            tabBarIcon: ({ color }) => (
              <Foundation name="megaphone" size={24} color={color || "red"} />
            ),
          }}
        />
        <Tabs.Screen
          name="inbox"
          options={{
            title: "Announcement",
            tabBarIcon: ({ color }) => (
              <Feather name="bell" size={24} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="setting"
          options={{
            title: "Setting",
            tabBarIcon: ({ color }) => (
              <Feather name="settings" size={24} color={color} />
            ),
          }}
        />
      </Tabs>
    </PersistQueryClientProvider>
  );
}
