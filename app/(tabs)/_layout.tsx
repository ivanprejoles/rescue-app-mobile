import { useAuth } from "@clerk/clerk-expo";
import { Redirect, Stack } from "expo-router";

export default function AuthCheckLayout() {
  const { isSignedIn, isLoaded } = useAuth();

  if (!isLoaded) {
    console.log("auth layout not loaded");
    // Show loading indicator while Clerk is loading
    return null;
  }

  console.log("auth layout loaded");

  if (!isSignedIn) {
    // Redirect to sign-in if not signed in
    return <Redirect href="/auth/sign-in" />;
  }

  // User is authenticated, render the authenticated stack
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="user" />
      <Stack.Screen name="rescuer" />
    </Stack>
  );
}
