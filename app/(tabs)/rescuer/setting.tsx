import { supabase } from "@/components/lib/supabase";
import { useUserStore } from "@/hooks/global-state/user-store";
import { useAuth, useUser } from "@clerk/clerk-expo";
import NetInfo from "@react-native-community/netinfo";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import React, { useEffect, useState } from "react";

import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import EditProfileModal from "@/components/global/User/edit-profile-modsl";
import LoadingScreen from "@/components/global/loading-screen";
import { queryClient } from "@/components/lib/utils/cacheClient";
import { useRouter } from "expo-router";
import { WifiOff } from "lucide-react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

type UserProfile = {
  id: string;
  name: string;
  email: string;
  phone_number: string;
  imageUrl?: string;
  validImageUrl?: string;
  user_type: string;
  created_at: string;
  address: string;
  brgy_id: string;
  barangays?: any; // or { name: string } | undefined
  brgy_name: string;
};

export default function ProfileScreen() {
  const router = useRouter();
  const { user } = useUser();
  const { signOut } = useAuth();
  const { userId } = useUserStore();

  const [isEditOpen, setIsEditOpen] = useState(false);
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
    data: profile,
    isLoading,
    isError,
    refetch,
  } = useQuery<UserProfile, Error>({
    queryKey: ["userProfile", userId],
    queryFn: async () => {
      if (!userId) throw new Error("User ID not available");

      const { data, error } = await supabase
        .from("users")
        .select(
          `
        id,
        name,
        email,
        phone_number,
        imageUrl,
        validImageUrl,  
        user_type,
        created_at,
        brgy_id,
        address,
        barangays(name)
      `
        )
        .eq("id", userId)
        .maybeSingle();

      if (error || !data) {
        console.warn("User profile missing → logging out user...");

        await signOut();
        router.replace("/auth/sign-in");

        throw new Error("User not found");
      }

      const barangay: any =
        Array.isArray(data.barangays) && data.barangays.length > 0
          ? data.barangays[0]
          : data.barangays;

      return {
        ...data,
        brgy_name: barangay?.name ?? "N/A",
      };
    },
    staleTime: 1000 * 60 * 5,
    gcTime: Infinity,
    refetchOnReconnect: true,
    refetchOnWindowFocus: false,
    refetchOnMount: true,
    networkMode: "offlineFirst",
    initialData: () => {
      const cached = queryClient.getQueryData<UserProfile>([
        "userProfile",
        userId,
      ]);

      if (!cached) return undefined;

      // 🧩 Normalize the cached data to match your return shape
      return {
        ...cached,
        brgy_name: cached.brgy_name ?? cached.barangays?.name ?? "N/A", // if missing, use barangays relation if present
      };
    },
  });

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (isError || !profile) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>
          Failed to load rescuer information.
        </Text>
        <TouchableOpacity onPress={() => refetch()} style={styles.retryButton}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.safe}>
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
      <ScrollView contentContainerStyle={styles.container}>
        {/* Profile Header */}
        <View style={styles.profileSection}>
          {/* profile image */}
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: profile.imageUrl || user?.imageUrl }}
              style={styles.profileImage}
              resizeMode="cover"
            />
          </View>
          <Text style={styles.name}>{profile.name}</Text>
          <Text style={styles.role}>Rescuer</Text>
          <Text style={styles.date}>
            Member since {format(new Date(profile.created_at), "MMMM dd, yyyy")}
          </Text>

          {/* valid id */}
          <Text style={styles.name}>Valid ID</Text>

          <View style={styles.validImageContainer}>
            <Image
              source={{ uri: profile.validImageUrl || user?.imageUrl }}
              style={styles.validImage}
              resizeMode="cover"
            />
          </View>
          {/* Edit Button */}
          <TouchableOpacity
            onPress={() => setIsEditOpen(true)}
            style={styles.editButton}
          >
            <Text style={styles.editText}>Edit</Text>
          </TouchableOpacity>
        </View>

        {/* Contact Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact Information</Text>

          <View style={styles.field}>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              value={profile.name || ""}
              editable={false}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              value={profile.email || ""}
              editable={false}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              style={styles.input}
              value={profile.phone_number || ""}
              editable={false}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>Address</Text>
            <TextInput
              style={styles.input}
              value={profile.address || ""}
              editable={false}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Barangay</Text>
            <TextInput
              style={styles.input}
              value={profile.brgy_name || "N/A"}
              editable={false}
            />
          </View>
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={() => signOut()}>
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Update Profile Modal */}
      <Modal visible={isEditOpen} transparent animationType="slide">
        <EditProfileModal
          userId={userId as string}
          profile={profile}
          onClose={() => setIsEditOpen(false)}
          onUpdated={() => refetch()}
        />
      </Modal>
    </View>
  );
}

// Include your existing styles here

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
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
    padding: 20,
    paddingBottom: 80, // add this
    backgroundColor: "#fff",
  },
  editButton: {
    alignSelf: "flex-end",
    marginBottom: 0,
  },
  editText: {
    color: "#0284c7",
    fontWeight: "600",
  },
  profileSection: {
    alignItems: "center",
    marginBottom: 0,
  },
  imageContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    overflow: "hidden",
    marginBottom: 10,
  },
  profileImage: {
    width: 160,
    height: 100,
    // borderRadius: 50,
  },
  validImageContainer: {
    width: 160, // wider = rectangular
    height: 100,
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 10,
  },
  validImage: {
    width: 160,
    height: 100,
    // borderRadius: 50,
  },
  name: { fontSize: 20, fontWeight: "700", color: "#111" },
  role: {
    backgroundColor: "#f6e0fe",
    color: "#a002c7",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    marginVertical: 6,
    fontSize: 12,
  },
  date: { color: "#666", marginBottom: 20 },
  section: { marginTop: 10 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 10,
    color: "#333",
  },
  field: { marginBottom: 12 },
  label: { color: "#555", marginBottom: 5, fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 10,
    color: "#111",
    backgroundColor: "#f9fafb",
  },
  logoutButton: {
    backgroundColor: "#ef4444",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 0,
  },
  logoutText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: "#fee2e2", // light red for error background
    borderRadius: 8,
    margin: 16,
  },
  errorText: {
    color: "#b91c1c", // dark red for error text
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: "#b91c1c", // dark red button background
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
