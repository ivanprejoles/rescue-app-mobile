import React, { useEffect, useState } from "react";
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export type PromptModalProps = {
  visible: boolean;
  title?: string;
  message?: string;
  onCancel: () => void;
  onConfirm: (value: string) => void;
};

export const PromptModal: React.FC<PromptModalProps> = ({
  visible,
  title = "Report Details",
  message,
  onCancel,
  onConfirm,
}) => {
  const [value, setValue] = useState("");

  useEffect(() => {
    if (visible) setValue("");
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.container}>
          <Text style={styles.title}>{title}</Text>

          {message && <Text style={styles.message}>{message}</Text>}

          <TextInput
            style={styles.input}
            value={value}
            onChangeText={setValue}
            placeholder="Add reason for marking this mission as unresolved or resolved..."
            multiline
          />

          <View style={styles.row}>
            <TouchableOpacity onPress={onCancel} style={styles.btn}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onConfirm(value)}
              style={styles.btn}
            >
              <Text style={styles.confirm}>Confirm</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default PromptModal;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },

  container: {
    width: "85%",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 20,
  },

  title: {
    fontSize: 18,
    fontWeight: "600",
  },

  message: {
    marginTop: 10,
    fontSize: 14,
    color: "#555",
  },

  input: {
    marginTop: 15,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 10,
    height: 90,
    textAlignVertical: "top",
  },

  row: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 15,
  },

  btn: {
    marginLeft: 12,
  },

  cancel: {
    color: "gray",
    fontSize: 16,
  },

  confirm: {
    color: "#007AFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
