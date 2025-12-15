import { styles } from "@/constants/auth-style";
import { useSSO } from "@clerk/clerk-expo";
import { OAuthStrategy } from "@clerk/types";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useEffect } from "react";
import { Platform, Text, TouchableOpacity } from "react-native";

export const useWarmUpBrowser = () => {
  useEffect(() => {
    if (Platform.OS === "web") return;
    void WebBrowser.warmUpAsync();
    return () => {
      void WebBrowser.coolDownAsync();
    };
  }, []);
};
WebBrowser.maybeCompleteAuthSession();

interface Props {
  // The OAuthStrategy type from Clerk allows you to specify the provider you want to use in this specific instance of the OAuthButton component
  strategy: OAuthStrategy;
  children: React.ReactNode;
}

export default function OAuthButton({ strategy, children }: Props) {
  useWarmUpBrowser();
  const { startSSOFlow } = useSSO();
  const [loading, setLoading] = React.useState(false);

  const onPress = useCallback(async () => {
    if (loading) return; // Prevent multiple clicks
    setLoading(true);
    try {
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy,
        redirectUrl: AuthSession.makeRedirectUri(),
      });

      if (createdSessionId) {
        setActive!({ session: createdSessionId });
      } else {
        throw new Error("Failed to create session");
      }
    } catch (err) {
      console.error("OAuth error:", err);
    } finally {
      setLoading(false);
    }
  }, [startSSOFlow, strategy, loading]);

  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.button, loading && { opacity: 0.6 }]}
      disabled={loading}
    >
      <Text style={styles.buttonText}>
        {loading ? "Signing in..." : children}
      </Text>
    </TouchableOpacity>
  );
}
