import { supabase } from "@/components/lib/supabase";
import { useUserStore } from "@/hooks/global-state/user-store";
import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";

export type EditProfileModalProps = {
  onClose: () => void;
  userId: string;
  profile: any;
  onUpdated: () => void;
};

export default function EditProfileModal({
  onClose,
  userId,
  profile,
  onUpdated,
}: EditProfileModalProps) {
  const [form, setForm] = useState({
    name: profile.name,
    phone_number: profile.phone_number,
    brgyId: profile.brgy_id || "",
    address: profile.address,
  });
  const [barangays, setBarangays] = useState<{ id: string; name: string }[]>(
    []
  );
  const [loading, setLoading] = useState(false);
  const [fetchingBrgy, setFetchingBrgy] = useState(true);
  const [dropdownVisible, setDropdownVisible] = useState(false);

  const queryClient = useQueryClient();

  // Sync form when props change
  useEffect(() => {
    setForm({
      name: profile.name,
      phone_number: profile.phone_number,
      brgyId: profile.brgy_id || "",
      address: profile.address,
    });
  }, [profile]);

  // Fetch barangays
  useEffect(() => {
    async function fetchBarangays() {
      setFetchingBrgy(true);
      const { data, error } = await supabase
        .from("barangays")
        .select("id, name");
      if (error) {
        Alert.alert("Error", "Failed to load barangays.");
      } else {
        setBarangays(data || []);
      }
      setFetchingBrgy(false);
    }
    fetchBarangays();
  }, []);

  const handleSave = async () => {
    setLoading(true);

    // ✅ Optimistic update: immediately update the userProfile cache
    const previousData = queryClient.getQueryData(["userProfile", userId]);

    queryClient.setQueryData(["userProfile", userId], (oldData: any) => ({
      ...oldData,
      name: form.name,
      phone_number: form.phone_number,
      brgy_id: form.brgyId,
      address: form.address,
      brgy_name: barangays.find((b) => b.id === form.brgyId)?.name || "",
    }));

    try {
      const { error, data } = await supabase
        .from("users")
        .update({
          name: form.name,
          phone_number: form.phone_number,
          brgy_id: form.brgyId,
          address: form.address,
        })
        .eq("id", userId)
        .select();

      setLoading(false);

      if (error) {
        // ❌ Rollback if API fails
        queryClient.setQueryData(["userProfile", userId], previousData);
        Alert.alert("Error", error.message);
        return;
      }

      Alert.alert("Success", "Profile updated successfully!");

      // Update local user store
      useUserStore
        .getState()
        .setUser(
          useUserStore.getState().userId,
          form.brgyId,
          useUserStore.getState().userType
        );

      onClose();
      onUpdated?.();
    } catch (err) {
      // ❌ Rollback in case of unexpected errors
      queryClient.setQueryData(["userProfile", userId], previousData);
      setLoading(false);
      console.error(err);
    }
  };

  const handleClose = () => {
    setForm({
      name: profile.name,
      phone_number: profile.phone_number,
      brgyId: profile.brgy_id || "",
      address: profile.address,
    });
    onClose();
  };

  const selectedBarangayName =
    form.brgyId && barangays.find((b) => b.id === form.brgyId)?.name;

  return (
    <View style={styles.overlay}>
      <View style={styles.modal}>
        <Text style={styles.title}>Edit Profile</Text>

        <TextInput
          style={styles.input}
          placeholder="Full Name"
          value={form.name}
          onChangeText={(t) => setForm((p) => ({ ...p, name: t }))}
        />

        <TextInput
          style={styles.input}
          placeholder="Phone Number"
          value={form.phone_number}
          keyboardType="phone-pad"
          onChangeText={(t) => setForm((p) => ({ ...p, phone_number: t }))}
        />
        <TextInput
          style={styles.input}
          placeholder="Address"
          value={form.address}
          onChangeText={(t) => setForm((p) => ({ ...p, address: t }))}
        />

        {fetchingBrgy ? (
          <ActivityIndicator color="#0284c7" style={{ marginVertical: 10 }} />
        ) : barangays.length === 0 ? (
          <Text style={{ marginVertical: 10, color: "#999" }}>
            No barangays available
          </Text>
        ) : (
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => setDropdownVisible(true)}
          >
            <Text
              style={
                selectedBarangayName
                  ? styles.dropdownButtonText
                  : styles.placeholderText
              }
              numberOfLines={1}
            >
              {selectedBarangayName || "Select Barangay"}
            </Text>
            <Ionicons name="chevron-down" size={18} color="#000" />
          </TouchableOpacity>
        )}

        {/* Modal Dropdown */}
        <Modal
          visible={dropdownVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setDropdownVisible(false)}
        >
          <TouchableWithoutFeedback onPress={() => setDropdownVisible(false)}>
            <View style={styles.modalOverlay}>
              <View style={styles.dropdownModal}>
                <FlatList
                  data={barangays}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.dropdownItem}
                      onPress={() => {
                        setForm((prev) => ({ ...prev, brgyId: item.id }));
                        setDropdownVisible(false);
                      }}
                    >
                      <Text style={styles.dropdownItemText}>{item.name}</Text>
                    </TouchableOpacity>
                  )}
                />
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.button, styles.cancel]}
            onPress={handleClose}
          >
            <Text style={styles.buttonText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.button, styles.save]}
            onPress={handleSave}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading ? "Saving..." : "Save"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
    padding: 20,
  },
  modal: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 10,
    marginVertical: 6,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 10,
  },
  button: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 8,
  },
  cancel: {
    backgroundColor: "#ccc",
    marginRight: 8,
  },
  save: {
    backgroundColor: "#0284c7",
  },
  buttonText: {
    color: "#fff",
    fontWeight: "600",
  },
  dropdownButton: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    marginVertical: 6,
    backgroundColor: "#FFF",
    height: 48,
    paddingHorizontal: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  dropdownButtonText: {
    color: "#000",
    fontSize: 14,
    flex: 1,
  },
  placeholderText: {
    color: "#999",
    fontSize: 14,
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "center",
    padding: 20,
  },
  dropdownModal: {
    backgroundColor: "#fff",
    borderRadius: 8,
    maxHeight: 300,
  },
  dropdownItem: {
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#C5C5C5",
  },
  dropdownItemText: {
    color: "#444",
    fontSize: 14,
  },
});
