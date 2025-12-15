import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "../supabase";

export type RescuerLocation = {
  id: string;
  latitude: number;
  longitude: number;
  updated_at: string;
  entity_id: string;
  entity_type: "rescuer";
  user: {
    id: string;
    name: string;
    email: string | null;
    imageUrl: string | null;
    phone_number: string | null;
    user_type: "rescuer";
  };
};

export const useRescuerLocations = (user: "user" | "rescuer" = "rescuer") => {
  const queryClient = useQueryClient();

  // 1️⃣ Initial fetch
  const {
    data = [],
    error,
    refetch,
    isFetching,
  } = useQuery<RescuerLocation[]>({
    queryKey: ["rescuer-locations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("locations")
        .select(
          `
          id,
          latitude,
          longitude,
          updated_at,
          entity_type,
          entity_id,
          users (
            id,
            name,
            email,
            imageUrl,
            phone_number,
            user_type
          )
        `
        )
        .eq("entity_type", user);

      if (error) throw error;

      return (data ?? []).map((loc: any) => ({
        id: loc.id,
        latitude: loc.latitude,
        longitude: loc.longitude,
        updated_at: loc.updated_at,
        entity_id: loc.entity_id,
        entity_type: loc.entity_type,
        user: loc.users,
      }));
    },
    staleTime: 1000 * 60 * 2,
    refetchInterval: 1000 * 60 * 2,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    placeholderData: [],
  });

  // 2️⃣ Realtime updates
  useEffect(() => {
    const channel = supabase
      .channel("realtime-locations")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "locations",
        },
        async (payload: any) => {
          const entityId = payload.new?.entity_id ?? payload.old?.entity_id;
          if (!entityId) return;

          let loc = payload.new ?? payload.old;

          // 🔹 Fetch user object only if missing
          if (
            payload.eventType === "INSERT" ||
            payload.eventType === "UPDATE"
          ) {
            const { data: dbUser } = await supabase
              .from("users")
              .select("id, name, email, phone_number, user_type, imageUrl")
              .eq("id", loc.entity_id)
              .single();

            loc = { ...loc, users: dbUser ?? null };
          }

          const makeItem = (x: any): RescuerLocation => ({
            id: x.id,
            entity_id: x.entity_id,
            latitude: x.latitude,
            longitude: x.longitude,
            updated_at: x.updated_at,
            entity_type: x.entity_type,
            user: x.users,
          });

          queryClient.setQueryData(
            ["rescuer-locations"],
            (old: RescuerLocation[] = []) => {
              const map = new Map(old.map((item) => [item.entity_id, item]));
              const exists = map.has(entityId);

              const entityType = loc.entity_type;
              const userParamValue = user; // <-- use the hook parameter consistently

              switch (payload.eventType) {
                case "INSERT": {
                  if (exists) {
                    if (entityType === userParamValue)
                      map.set(entityId, makeItem(loc));
                    else map.delete(entityId);
                  } else {
                    if (entityType === userParamValue)
                      map.set(entityId, makeItem(loc));
                  }
                  break;
                }

                case "UPDATE": {
                  if (entityType === userParamValue && !exists)
                    map.set(entityId, makeItem(loc));
                  else if (entityType === userParamValue && exists)
                    map.set(entityId, makeItem(loc));
                  else if (entityType !== userParamValue && exists)
                    map.delete(entityId);
                  break;
                }

                case "DELETE": {
                  if (exists) map.delete(entityId);
                  break;
                }
              }

              return Array.from(map.values());
            }
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient, user]); // <-- user here is the hook parameter

  return { locations: data, refetch, isFetching, error };
};
