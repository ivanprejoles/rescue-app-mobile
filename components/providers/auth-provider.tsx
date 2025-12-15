import { useUserStore } from "@/hooks/global-state/user-store";
import { useAuth, useUser } from "@clerk/clerk-expo";
import { usePathname, useRouter } from "expo-router";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { handleClientAccessMobile } from "../lib/actions/user";

type UserType = "user" | "rescuer" | "unverified" | null;

interface AuthContextType {
  userType: UserType;
  isLoading: boolean;
  userId: string | null;
  refetchUserType: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  userType: null,
  isLoading: true,
  userId: null,
  refetchUserType: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { isSignedIn, isLoaded, userId } = useAuth();
  const { isLoaded: userLoaded, user } = useUser();
  const router = useRouter();
  const setUser = useUserStore((state) => state.setUser);
  const pathname = usePathname();
  const [userType, setUserType] = useState<UserType>(null);
  const [isLoading, setIsLoading] = useState(true);

  const hasFetchedUserRef = useRef(false);

  const fetchAndCreateUser = async () => {
    if (!isSignedIn || !userId || !isLoaded || !userLoaded) return;

    try {
      setIsLoading(true);

      const data = await handleClientAccessMobile(user);
      // // 1️⃣ Fetch user from Supabase
      // let { data, error } = await supabase
      //   .from("users")
      //   .select("id, user_id, brgy_id, user_type, name, email")
      //   .eq("user_id", userId)
      //   .maybeSingle();

      // if (error) {
      //   console.error("Error fetching user from Supabase:", error);
      // }

      // // 2️⃣ If no Supabase user, create one
      // if (!data) {
      //   const userEmail = user?.emailAddresses?.[0]?.emailAddress || null;
      //   const userName = user?.username || userEmail || "Unknown";

      //   const { data: newUser, error: insertError } = await supabase
      //     .from("users")
      //     .insert({
      //       user_id: userId,
      //       name: userName,
      //       email: userEmail,
      //     })
      //     .select()
      //     .maybeSingle();

    //   if (insertError) {
      //     console.error("Error creating Supabase user:", insertError);
      //   }

      //   data = newUser;
      // }

      // 3️⃣ Set state
      if (data) {
        setUserType(data.user_type as UserType);
        setUser(data.id, data.brgy_id, data.user_type);
      } else {
        setUserType(null);
        setUser(null, null, null);
      }
    } catch (err) {
      console.error("Exception in fetchAndCreateUser:", err);
      setUserType(null);
      setUser(null, null, null);
    } finally {
      setIsLoading(false);
    }
  };

  // Run once per user session
  useEffect(() => {
    if (!hasFetchedUserRef.current && isLoaded && userLoaded && isSignedIn) {
      hasFetchedUserRef.current = true;
      fetchAndCreateUser();
    }
  }, [isLoaded, userLoaded, isSignedIn, userId, user]);

  // Redirect safely after fetch
  const hasRedirectedRef = useRef(false);
  useEffect(() => {
    if (!isLoading && userType && !hasRedirectedRef.current) {
      // Don't redirect if already on the correct page
      if (
        (userType === "user" && pathname === "/(tabs)/user") ||
        (userType === "rescuer" && pathname === "/(tabs)/rescuer") ||
        (userType === "unverified" && pathname === "/auth/verification")
      ) {
        hasRedirectedRef.current = true; // mark as redirected anyway
        return;
      }

      hasRedirectedRef.current = true;

      if (userType === "user") router.replace("/(tabs)/user");
      else if (userType === "rescuer") router.replace("/(tabs)/rescuer");
      else if (userType === "unverified") router.replace("/auth/verification");
    }
  }, [isLoading, userType, pathname]);

  return (
    <AuthContext.Provider
      value={{
        userType,
        isLoading,
        userId: userId ?? null,
        refetchUserType: fetchAndCreateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuthContext = () => useContext(AuthContext);
