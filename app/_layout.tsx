import CustomToast from "@/components/global/marker-toast";
import { AuthProvider } from "@/components/providers/auth-provider";
import { useFrameworkReady } from "@/hooks/use-framework-ready";
// import { AuthProvider } from "@/components/providers/auth-provider";
import { ClerkProvider } from "@clerk/clerk-expo";
import { tokenCache } from "@clerk/clerk-expo/token-cache";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import ToastManager from "toastify-react-native";
const publishableKey =
  "pk_test_ZXhhY3QtbWVlcmthdC05Ni5jbGVyay5hY2NvdW50cy5kZXYk";

export default function RootLayout() {
  useFrameworkReady();
  const toastConfig = {
    success: (props: any) => <CustomToast {...props} type="success" />,
    error: (props: any) => <CustomToast {...props} type="error" />,
    info: (props: any) => <CustomToast {...props} type="info" />,
    warn: (props: any) => <CustomToast {...props} type="warn" />,
  };

  return (
    <ClerkProvider tokenCache={tokenCache} publishableKey={publishableKey}>
      <AuthProvider>
        <SafeAreaView style={{ flex: 1 }}>
          {/* ✅ Toast Must Be Here */}
          <ToastManager
            position="top"
            duration={8000}
            animationDuration={250}
            config={toastConfig}
          />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="+not-found" />
            <Stack.Screen name="auth" />
          </Stack>
          <StatusBar style="auto" />
        </SafeAreaView>
      </AuthProvider>
    </ClerkProvider>
  );
}
