import { useAuth } from "@clerk/clerk-expo";
import { Stack } from "expo-router";

export default function AuthLayout() {
  const { isLoaded } = useAuth();

  if (!isLoaded) {
    // Optionally render a loading indicator while auth state loads
    return null;
  }
  
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="verification" />
    </Stack>
  );
}
