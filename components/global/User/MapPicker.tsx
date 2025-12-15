import React from "react";
import { StyleSheet, View } from "react-native";
import MapView, { MapPressEvent, Marker } from "react-native-maps";

type MapPickerProps = {
  latitude?: number;
  longitude?: number;
  onChange: (lat: number, lng: number) => void;
};

export default function MapPicker({
  latitude,
  longitude,
  onChange,
}: MapPickerProps) {
  const region = {
    latitude: latitude || 14.5995,
    longitude: longitude || 120.9842,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  };

  const handlePress = (e: MapPressEvent) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    onChange(latitude, longitude);
  };

  return (
    <View style={{ height: 300, borderRadius: 12, overflow: "hidden" }}>
      <MapView
        style={StyleSheet.absoluteFillObject}
        region={region}
        initialRegion={{
          latitude: 14.4427,
          longitude: 120.8822,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        }}
        initialCamera={{
          center: {
            latitude: 14.4427,
            longitude: 120.8822,
          },
          pitch: 0,
          heading: 0,
          altitude: 0,
          zoom: 10,
        }}
        showsUserLocation
        zoomEnabled
        scrollEnabled
        onPress={handlePress}
      >
        {latitude && longitude && (
          <Marker coordinate={{ latitude, longitude }} />
        )}
      </MapView>
    </View>
  );
}
