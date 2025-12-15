export const getMarkerColor = (type: string): { color: string; icon: any } => {
  switch (type) {
    case "flood":
      return { color: "#3b82f6", icon: "flood" }; // blue
    case "landslide":
      return { color: "#000000", icon: "landslide" }; // gray
    case "stormsurge":
      return { color: "#06b6d4", icon: "storm" }; // cyan
    case "evacuation":
      return { color: "#22c55e", icon: "location-city" }; // green
    case "report":
      return { color: "#eab308", icon: "report-problem" }; // yellow
    case "rescuer":
      return { color: "#f97316", icon: "fire-truck" }; // orange
    case "user":
      return { color: "#22c55e", icon: "person" }; // green
    default:
      return { color: "#e11d48", icon: "alert-icon" }; // red
  }
};
