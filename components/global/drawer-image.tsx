import { Image, View } from "react-native";

export const DrawerImage = ({ url }: { url?: string }) => {
  const fallback = require("@/assets/images/no-image-provided.png");

  const source = url ? { uri: url } : fallback;

  return (
    <View style={{ width: "100%", height: 180, marginBottom: 12 }}>
      <Image
        source={source}
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 12,
          backgroundColor: "#f1f5f9",
        }}
        resizeMode="cover"
      />
    </View>
  );
};
