import { Ionicons } from "@expo/vector-icons";
import {
  BriefcaseMedical,
  Check,
  Flag,
  ShieldCheck,
  X,
} from "lucide-react-native";
import React, { useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { MarkerData } from "../lib/utils/types";

export const FloatingDockMobile = ({
  items,
  handleMarkerPress,
}: {
  items: MarkerData[];
  handleMarkerPress: (marker: any, type: any) => void;
}) => {
  const [open, setOpen] = useState(false);

  const StatusIcon = ({ status }: { status: string }) => {
    switch (status) {
      case "Pending":
        return <BriefcaseMedical size={20} color="#127ff3" />;
      case "Assigned":
        return <Flag size={20} color="#f39c12" />; // orange
      case "Resolved":
        return <Check size={20} color="#2ecc71" />; // green
      case "Unresolved":
        return <X size={20} color="#e74c3c" />; // red
      case "Closed":
        return <ShieldCheck size={20} color="#2ecc71" />; // green
      default:
        return null;
    }
  };

  return (
    <View style={styles.container}>
      {/* Dropdown List */}
      {open && (
        <View style={styles.listContainer}>
          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={{ gap: 8 }}
            showsVerticalScrollIndicator={true}
            scrollIndicatorInsets={{ right: 2 }}
          >
            {items.map((item, i) => (
              <TouchableOpacity
                key={i}
                onPress={() => handleMarkerPress(item, "marker")}
                style={styles.itemButton}
              >
                {/* {item.icon} */}
                <StatusIcon status={item.status} />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Toggle Button */}
      <TouchableOpacity
        style={styles.mainButton}
        onPress={() => setOpen(!open)}
      >
        <Ionicons name={open ? "close" : "flag"} size={22} color="#333" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    right: 20,
    bottom: 140,
    alignItems: "center",
    // zIndex: 9999,
  },
  mainButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    elevation: 6,
  },

  // Scrollable dropdown
  listContainer: {
    maxHeight: 220, // ⬅️ your max height
    width: 52,
    marginBottom: 10,
    backgroundColor: "transparent",
  },
  scrollArea: {
    width: "100%",
  },
  itemButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
  },
});
