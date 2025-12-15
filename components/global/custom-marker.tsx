import { getMarkerColor } from "@/constants/icons";
import { MaterialIcons } from "@expo/vector-icons";
import { View } from "react-native";

export const CustomMarker = ({ type }: { type: string }) => {
  const color = getMarkerColor(type);
  const borderColor =
    type === "evacuation"
      ? "#0000FF" // blue
      : type === "rescuer"
      ? "#f97316" // orange
      : type === "user"
      ? "#22c55e" // green
      : "#FF0000"; // default red
      
  return (
    <View style={{ width: 60, height: 60 }}>
      <MaterialIcons name="person-pin" size={40} color={borderColor} />
      <View
        style={{
          width: 25,
          height: 25,
          borderRadius: 15,
          backgroundColor: "#fff",
          position: "absolute",
          left: 8,
          top: 6,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <MaterialIcons name={color.icon} size={20} color={color.color} />
      </View>
    </View>
  );
};
