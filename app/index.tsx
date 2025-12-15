import { useAuthContext } from "@/components/providers/auth-provider";
import { useAuth } from "@clerk/clerk-expo";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

export default function Index() {
  const { isSignedIn, isLoaded } = useAuth();
  const { isLoading } = useAuthContext();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded || isLoading) return;

    if (!isSignedIn) {
      // WIP
      console.log("going sign in");
      router.replace("/auth/sign-in");
      // } else if (userType === "user") {
      //   router.replace("/(tabs)/user");
      // } else if (userType === "rescuer") {
      //   router.replace("/(tabs)/rescuer");
    } else {
      console.log("going tabs");
      router.replace("/(tabs)");
    }
    // else {
    //   router.replace("/auth/sign-in");
    // }
  }, [isSignedIn, isLoaded, isLoading]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#007AFF" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
});
