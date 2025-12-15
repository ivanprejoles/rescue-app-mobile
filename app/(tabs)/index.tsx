import { handleClientAccessMobile } from "@/components/lib/actions/user";
import { useUserStore } from "@/hooks/global-state/user-store";
import { useAuth, useUser } from "@clerk/clerk-expo";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";

export default function TabsIndex() {
  const { signOut } = useAuth();
  const { isLoaded, user } = useUser();

  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const setUser = useUserStore((state) => state.setUser);

  useEffect(() => {
    async function redirectByRole() {
      if (!isLoaded) return;

      if (!user?.id) {
        console.warn("User profile missing → logging out user...");

        await signOut();
        return router.replace("/auth/sign-in");
      }

      // const { data, error } = await supabase
      //   .from("users")
      //   .select("id, user_id, brgy_id, user_type")
      //   .eq("user_id", userId)
      //   .maybeSingle();

      // if (error || !data) {
      //   console.error("User role fetch error:", error);
      //   setLoading(false);
      //   return;
      // }
      const data = await handleClientAccessMobile(user);

      setUser(data.id, data.brgy_id, data.user_type);

      if (data.user_type === "user") {
        router.replace("/(tabs)/user");
      } else if (data.user_type === "rescuer") {
        router.replace("/(tabs)/rescuer");
      } else {
        router.replace("/auth/verification");
      }
    }
    redirectByRole();
    console.log(user?.id);
    console.log(isLoaded);
  }, [user?.id, isLoaded]);

  if (loading) return null;

  return null;
}
