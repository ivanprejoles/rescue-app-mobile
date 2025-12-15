// CustomToast.tsx
import { AlertTriangle, CheckCircle, Info } from "lucide-react-native"; // import icons
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface CustomToastProps {
  text1: string;
  text2?: string;
  props?: {
    onPress?: () => void;
  };
  hide?: () => void;
  type?: "success" | "error" | "info" | "warn"; // optional type for icon
}

const CustomToast: React.FC<CustomToastProps> = ({
  text1,
  text2,
  props,
  hide,
  type = "success",
}) => {
  const handlePress = () => {
    props?.onPress?.();
    hide?.(); // hide the toast after clicking
  };

  const renderIcon = () => {
    switch (type) {
      case "success":
        return <CheckCircle color="#4CAF50" size={24} />;
      case "error":
        return <AlertTriangle color="#F44336" size={24} />;
      case "info":
        return <Info color="#2196F3" size={24} />;
      case "warn":
        return <AlertTriangle color="#FF9800" size={24} />;
      default:
        return <Info color="#2196F3" size={24} />;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.iconContainer}>{renderIcon()}</View>

      <View style={styles.textContainer}>
        <Text style={styles.title}>{text1}</Text>
        {text2 && <Text style={styles.description}>{text2}</Text>}
      </View>

      {props?.onPress && (
        <TouchableOpacity style={styles.button} onPress={handlePress}>
          <Text style={styles.buttonText}>Go</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "90%",
    backgroundColor: "#fff",
    padding: 15,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    marginVertical: 5,
  },
  iconContainer: {
    marginRight: 10,
  },
  textContainer: {
    flexShrink: 1,
    flex: 1,
  },
  title: {
    fontWeight: "bold",
    color: "#333",
    fontSize: 16,
  },
  description: {
    color: "#555",
    fontSize: 14,
    marginTop: 2,
  },
  button: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#4CAF50",
    borderRadius: 4,
    marginLeft: 10,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "bold",
  },
});

export default CustomToast;
