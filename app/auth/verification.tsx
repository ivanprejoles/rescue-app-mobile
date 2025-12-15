import Agreement from "@/components/global/agreement";
import { supabase } from "@/components/lib/supabase";
import { useAuth, useUser } from "@clerk/clerk-expo";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import {
  Camera,
  ChevronDown,
  IdCard,
  MapPin,
  Phone,
  User,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function VerificationPage() {
  const { user } = useUser();
  const { signOut } = useAuth();
  const router = useRouter();
  const userId = user?.id;

  const [form, setForm] = useState({
    name: "",
    phone_number: "",
    address: "",
    brgyId: "",
  });
  const [image, setImage] = useState<string | null>(null);
  const [validImage, setValidImage] = useState<string | null>(null);
  const [barangays, setBarangays] = useState<{ id: string; name: string }[]>(
    []
  );
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingUser, setLoadingUser] = useState(true);
  const [agreed, setAgreed] = useState(false);

  const fetchProfile = async () => {
    setLoadingUser(true);

    const { data, error } = await supabase
      .from("users")
      .select(
        `
        id,
        name,
        phone_number,
        address,
        brgy_id,
        imageUrl,
        validImageUrl,
        barangays(name)
      `
      )
      .eq("user_id", userId)
      .maybeSingle();

    if (error || !data) {
      console.warn("User profile missing → logging out user...");

      await signOut();
      router.replace("/auth/sign-in");

      throw new Error("User not found");
    }

    setForm({
      name: data.name || "",
      phone_number: data.phone_number || "",
      address: data.address || "",
      brgyId: data.brgy_id || "",
    });

    if (data.imageUrl) setImage(data.imageUrl);
    if (data.validImageUrl) setValidImage(data.validImageUrl);

    setLoadingUser(false);
  };

  const fetchBarangays = async () => {
    const { data, error } = await supabase.from("barangays").select("id, name");
    if (!error && data) setBarangays(data);
  };

  useEffect(() => {
    if (userId) {
      fetchProfile();
      fetchBarangays();
    }
  }, [userId]);

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });
    if (!res.canceled) setImage(res.assets[0].uri);
  };

  const pickValidIdImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
    });
    if (!res.canceled) setValidImage(res.assets[0].uri);
  };

  const uploadProfileImage = async () => {
    if (!image || image.startsWith("http")) return image;

    const fileName = `user-${userId}-${Date.now()}.jpg`;
    const response = await fetch(image);
    const buffer = await response.arrayBuffer();
    const uint8 = new Uint8Array(buffer);

    const { error } = await supabase.storage
      .from("report-storage")
      .upload(`clientPhoto/${fileName}`, uint8, {
        contentType: "image/jpeg",
      });

    if (error) throw error;

    const { data: publicUrl } = supabase.storage
      .from("report-storage")
      .getPublicUrl(`clientPhoto/${fileName}`);

    return publicUrl.publicUrl;
  };

  const uploadValidIdImage = async () => {
    if (!validImage || validImage.startsWith("http")) return validImage;

    const fileName = `valid-id-${userId}-${Date.now()}.jpg`;
    const response = await fetch(validImage);
    const buffer = await response.arrayBuffer();
    const uint8 = new Uint8Array(buffer);

    const { error } = await supabase.storage
      .from("report-storage")
      .upload(`faceID/${fileName}`, uint8, {
        contentType: "image/jpeg",
      });

    if (error) throw error;

    const { data: publicUrl } = supabase.storage
      .from("report-storage")
      .getPublicUrl(`faceID/${fileName}`);

    return publicUrl.publicUrl;
  };

  const handleLogout = async () => {
    try {
      await signOut(); // Log out from Clerk
      router.replace("/auth/sign-in"); // Redirect to sign-in
    } catch (err) {
      console.error("Error logging out:", err);
    }
  };

  const handleSubmit = async () => {
    if (!agreed) {
      Alert.alert(
        "Agreement Required",
        "Please agree to the Terms & Conditions to continue."
      );
      return;
    }

    if (!form.name.trim()) {
      Alert.alert("Required Field", "Please enter your full name.");
      return;
    }

    if (!form.phone_number.trim()) {
      Alert.alert("Required Field", "Please enter your phone number.");
      return;
    }

    if (!form.address.trim()) {
      Alert.alert("Required Field", "Please enter your address.");
      return;
    }

    if (!form.brgyId) {
      Alert.alert("Required Field", "Please select your barangay.");
      return;
    }

    if (!image) {
      Alert.alert("Required Field", "Please upload a profile photo.");
      return;
    }

    if (!validImage) {
      Alert.alert("Required Field", "Please upload a valid ID photo.");
      return;
    }

    setLoading(true);

    try {
      const imageUrl = await uploadProfileImage();
      const validImageUrl = await uploadValidIdImage();

      const { data, error } = await supabase
        .from("users")
        .update({
          name: form.name,
          phone_number: form.phone_number,
          address: form.address,
          brgy_id: form.brgyId,
          imageUrl,
          validImageUrl,
        })
        .eq("user_id", userId)
        .select("user_type");

      if (error) throw error;

      const updatedUserType = data?.[0]?.user_type;

      if (updatedUserType === "unverified") {
        Alert.alert(
          "Pending Verification",
          "Please wait for admin review. This may take a few days.",
          [
            {
              text: "OK",
              onPress: async () => {
                await signOut();
                router.replace("/auth/sign-in");
              },
            },
          ]
        );
        return;
      }

      if (updatedUserType === "user") router.replace("/(tabs)/user");
      else if (updatedUserType === "rescuer") router.replace("/(tabs)/rescuer");

      Alert.alert("Success", "Profile updated!");
    } catch (err: any) {
      Alert.alert("Error", err.message || "Failed to submit verification");
    } finally {
      setLoading(false);
    }
  };

  if (loadingUser) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0284c7" />
        <Text style={styles.loadingText}>Loading your profile...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardAvoid}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Pending Verification</Text>
            <Text style={styles.headerSubtitle}>
              Complete your profile to access emergency services. This may take
              a few days for admin to review.
            </Text>
          </View>

          {/* profile image */}
          <TouchableOpacity
            onPress={pickImage}
            style={styles.imageSection}
            activeOpacity={0.8}
          >
            <View style={styles.imageContainer}>
              {image ? (
                <>
                  <Image source={{ uri: image }} style={styles.profileImage} />
                  <View style={styles.editBadge}>
                    <Camera size={18} color="#fff" strokeWidth={2.5} />
                  </View>
                </>
              ) : (
                <View style={styles.emptyImage}>
                  <Camera size={40} color="#94a3b8" strokeWidth={2} />
                  <Text style={styles.emptyImageText}>Add Photo</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>

          {/* valid image */}
          <TouchableOpacity
            onPress={pickValidIdImage}
            style={[styles.imageSection, { marginTop: -10 }]}
            activeOpacity={0.8}
          >
            <View
              style={[
                styles.imageContainer,
                { width: 180, height: 120, borderRadius: 12 },
              ]}
            >
              {validImage ? (
                <>
                  <Image
                    source={{ uri: validImage }}
                    style={{ width: "100%", height: "100%", borderRadius: 12 }}
                  />
                  <View style={[styles.editBadge, { bottom: 6, right: 6 }]}>
                    <IdCard size={28} color="#fff" strokeWidth={2.5} />
                  </View>
                </>
              ) : (
                <View style={[styles.emptyImage, { borderRadius: 12 }]}>
                  <IdCard size={40} color="#94a3b8" strokeWidth={2} />
                  <Text style={styles.emptyImageText}>Upload Valid ID</Text>
                </View>
              )}
            </View>
          </TouchableOpacity>

          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Full Name <Text style={styles.required}>*</Text>
              </Text>
              <View style={styles.inputWrapper}>
                <User size={20} color="#64748b" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter your full name"
                  placeholderTextColor="#94a3b8"
                  value={form.name}
                  onChangeText={(t) => setForm((p) => ({ ...p, name: t }))}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Phone Number <Text style={styles.required}>*</Text>
              </Text>
              <View style={styles.inputWrapper}>
                <Phone size={20} color="#64748b" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="09XX XXX XXXX"
                  placeholderTextColor="#94a3b8"
                  value={form.phone_number}
                  keyboardType="phone-pad"
                  onChangeText={(t) =>
                    setForm((p) => ({ ...p, phone_number: t }))
                  }
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Address <Text style={styles.required}>*</Text>
              </Text>
              <View style={styles.inputWrapper}>
                <MapPin size={20} color="#64748b" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Street, Block, Lot"
                  placeholderTextColor="#94a3b8"
                  value={form.address}
                  onChangeText={(t) => setForm((p) => ({ ...p, address: t }))}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                Barangay <Text style={styles.required}>*</Text>
              </Text>
              <TouchableOpacity
                style={styles.dropdownButton}
                onPress={() => setDropdownVisible(true)}
                activeOpacity={0.7}
              >
                <MapPin size={20} color="#64748b" style={styles.inputIcon} />
                <Text
                  style={
                    form.brgyId
                      ? styles.dropdownText
                      : styles.dropdownPlaceholder
                  }
                >
                  {barangays.find((b) => b.id === form.brgyId)?.name ||
                    "Select your barangay"}
                </Text>
                <ChevronDown size={20} color="#64748b" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.agreementSection}>
            <Agreement isChecked={agreed} onToggle={() => setAgreed(!agreed)} />
          </View>

          <TouchableOpacity
            style={[
              styles.submitButton,
              !agreed && styles.submitButtonDisabled,
            ]}
            onPress={handleSubmit}
            disabled={loading || !agreed}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>Submit Verification</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.logoutButton]}
            onPress={handleLogout}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>Log out</Text>
            )}
          </TouchableOpacity>

          <View style={styles.bottomPadding} />
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={dropdownVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDropdownVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setDropdownVisible(false)}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Barangay</Text>
            </View>
            <ScrollView style={styles.modalList}>
              {barangays.map((brgy) => (
                <TouchableOpacity
                  key={brgy.id}
                  style={[
                    styles.modalItem,
                    form.brgyId === brgy.id && styles.modalItemSelected,
                  ]}
                  onPress={() => {
                    setForm((p) => ({ ...p, brgyId: brgy.id }));
                    setDropdownVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.modalItemText,
                      form.brgyId === brgy.id && styles.modalItemTextSelected,
                    ]}
                  >
                    {brgy.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  keyboardAvoid: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8fafc",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: "#64748b",
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  header: {
    paddingTop: 4,
    paddingBottom: 10,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 15,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 22,
  },
  imageSection: {
    alignItems: "center",
    marginBottom: 20,
  },
  imageContainer: {
    width: 140,
    height: 140,
    borderRadius: 70,
    position: "relative",
  },
  profileImage: {
    width: "100%",
    height: "100%",
    borderRadius: 70,
    borderWidth: 4,
    borderColor: "#fff",
  },
  emptyImage: {
    width: "100%",
    height: "100%",
    borderRadius: 70,
    backgroundColor: "#f1f5f9",
    borderWidth: 3,
    borderColor: "#e2e8f0",
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
  },
  emptyImageText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "600",
    color: "#64748b",
  },
  editBadge: {
    position: "absolute",
    bottom: 4,
    right: 4,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#0284c7",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#fff",
  },
  form: {
    marginBottom: 10,
  },
  inputGroup: {
    marginBottom: 10,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 4,
  },
  required: {
    color: "#dc2626",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 50,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: "#0f172a",
  },
  dropdownButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 54,
  },
  dropdownText: {
    flex: 1,
    fontSize: 15,
    color: "#0f172a",
  },
  dropdownPlaceholder: {
    flex: 1,
    fontSize: 15,
    color: "#94a3b8",
  },
  agreementSection: {
    marginBottom: 24,
  },
  submitButton: {
    backgroundColor: "#0284c7",
    height: 56,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#0284c7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  logoutButton: {
    backgroundColor: "#c70f02",
    height: 56,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#0284c7",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    marginTop: 5,
    shadowRadius: 8,
    elevation: 6,
  },
  submitButtonDisabled: {
    backgroundColor: "#cbd5e1",
    shadowOpacity: 0,
    elevation: 0,
  },
  submitText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  bottomPadding: {
    height: 32,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "70%",
  },
  modalHeader: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0f172a",
    textAlign: "center",
  },
  modalList: {
    maxHeight: 400,
  },
  modalItem: {
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  modalItemSelected: {
    backgroundColor: "#eff6ff",
  },
  modalItemText: {
    fontSize: 16,
    color: "#334155",
  },
  modalItemTextSelected: {
    color: "#0284c7",
    fontWeight: "600",
  },
});
