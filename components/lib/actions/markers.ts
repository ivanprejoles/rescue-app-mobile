import { MarkerData } from "@/components/lib/utils/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import MapView from "react-native-maps";
import { Toast } from "toastify-react-native";
import { supabase } from "../supabase";

// lib/markers.ts
export async function handleProvideAssistance(
  markerId: string,
  userId: string | null,
  status: "Assigned" | "Resolved" | "Unresolved",
  onSuccess?: () => void,
  reason?: string | null
) {
  if (!userId) {
    console.error("No userId found. Cannot provide assistance.");
    return;
  }

  try {
    const safeReason = reason?.trim() || null;

    const updatePayload: any = { status, reason: safeReason };

    // If assigning for the first time, include rescuer_id
    if (status === "Assigned") {
      updatePayload.rescuer_id = userId;
    }

    const { data, error } = await supabase
      .from("markers")
      .update(updatePayload)
      .eq("id", markerId)
      .select()
      .maybeSingle();

    if (error) {
      console.error("Failed to update marker:", error.message);
      return;
    }

    if (onSuccess) onSuccess();

    return data;
  } catch (err) {
    console.error("Unexpected error:", err);
  }
}

export const useMarkers = (
  userId: string | null,
  mapRef: React.RefObject<MapView | null>
) => {
  const queryClient = useQueryClient();

  // 1️⃣ Fetch markers (RPC)
  const {
    data: markers = [],
    refetch,
    isFetching,
    isPending,
    error,
  } = useQuery({
    queryKey: ["markers", userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_all_markers_for_rescuer");

      if (error) throw error;
      return data;
    },
    enabled: !!userId, // only run if userId exists
    refetchInterval: 2 * 60 * 1000, // 2 minutes
    staleTime: 5 * 60 * 1000, // data considered fresh for 5 minutes
    networkMode: "offlineFirst",
    placeholderData: () => queryClient.getQueryData(["markers", userId]) ?? [],
  });

  // 2️⃣ Realtime subscription
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel("public:markers")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "markers",
        },
        async (payload: any) => {
          const markerId = payload.new?.id ?? payload.old?.id;
          if (!markerId) return;

          // DELETE → remove from cache, no fetch
          if (payload.eventType === "DELETE") {
            queryClient.setQueryData(["markers", userId], (old: any[] = []) => {
              // 1️⃣ Find the deleted marker BEFORE removing it
              const deletedMarker = old.find((m) => m.id === markerId);
              if (deletedMarker) {
                const isDistress = deletedMarker.type === "report";

                const reporterName = isDistress
                  ? deletedMarker.user_name || "A user"
                  : "Admin";

                const title = isDistress
                  ? "Distress Report Removed"
                  : "Hazard Report Removed";

                const description = isDistress
                  ? `The emergency report from ${reporterName} has been removed.`
                  : `The hazard report from ${reporterName} has been removed.`;

                Toast.show({
                  type: "warn",
                  text1: title,
                  text2: description,
                });
              }

              // 2️⃣ Remove from cache
              return old.filter((m) => m.id !== markerId);
            });

            return;
          }

          // INSERT / UPDATE → fetch enriched marker by ID
          try {
            const { data: enrichedMarker, error: fetchError } = await supabase
              .rpc("get_marker_by_id", { marker_uuid: markerId })
              .single();
            if (fetchError) throw fetchError;

            const newEnrichedMarker = enrichedMarker as MarkerData;
            const isDistress = newEnrichedMarker.type === "report";

            const reporterName = isDistress
              ? newEnrichedMarker.user_name || "A user"
              : "Admin";

            const rescuer = newEnrichedMarker.rescuer_name || "a rescuer";
            const status = newEnrichedMarker.status || "Pending";

            queryClient.setQueryData(["markers", userId], (old: any[] = []) => {
              const list = [...old];
              const idx = list.findIndex((m) => m.id === newEnrichedMarker.id);

              if (payload.eventType === "INSERT" && idx === -1) {
                list.push(newEnrichedMarker);

                const title = isDistress
                  ? "Emergency Report Received"
                  : "Hazard Alert Issued";

                const description = isDistress
                  ? `${reporterName} is requesting immediate assistance.`
                  : `${reporterName} reported a potential hazard nearby.`;

                Toast.show({
                  type: "success",
                  text1: title,
                  text2: description,

                  props: {
                    onPress: async () => {
                      if (!mapRef?.current) return;

                      await mapRef.current?.animateCamera(
                        {
                          center: {
                            latitude: newEnrichedMarker.latitude,
                            longitude: newEnrichedMarker.longitude,
                          },
                          heading: 0,
                        },
                        { duration: 800 }
                      );
                    },
                  },
                });
              } else if (payload.eventType === "UPDATE" && idx !== -1) {
                list[idx] = newEnrichedMarker;

                let title = "";
                let description = "";

                if (isDistress) {
                  title = "Distress Report Updated";

                  if (status === "Assigned") {
                    description = `Report from ${reporterName} is now assigned to ${rescuer}.`;
                  } else if (status === "Resolved") {
                    description = `Report from ${reporterName} has been resolved by ${rescuer}.`;
                  } else if (status === "Unresolved") {
                    description = `${rescuer} marked report from ${reporterName} as unresolved.`;
                  } else if (status === "Closed") {
                    description = `Admin has closed the report from ${reporterName}.`;
                  } else {
                    // Fallback generic
                    description = `The emergency report from ${reporterName} has been updated.`;
                  }
                } else {
                  // 🌧️ HAZARD — KEEP ORIGINAL OLD LOGIC
                  title = "Hazard Report Updated";
                  description = `The hazard report from ${reporterName} has been updated.`;
                }

                Toast.show({
                  type: "info",
                  text1: title,
                  text2: description,
                  props: {
                    onPress: async () => {
                      if (!mapRef?.current) return;
                      await mapRef.current?.animateCamera(
                        {
                          center: {
                            latitude: newEnrichedMarker.latitude,
                            longitude: newEnrichedMarker.longitude,
                          },
                          heading: 0,
                        },
                        { duration: 800 }
                      );
                    },
                  },
                });
              }

              return list;
            });
          } catch (err) {
            console.error("Realtime marker fetch error:", err);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  return {
    markers: markers as MarkerData[],
    refetch,
    isFetching,
    isPending,
    error,
  };
};
