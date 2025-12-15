import {
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Square,
} from "lucide-react-native";
import { useState } from "react";
import {
  LayoutAnimation,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from "react-native";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

interface AgreementProps {
  isChecked: boolean;
  onToggle: () => void;
}

export default function Agreement({ isChecked, onToggle }: AgreementProps) {
  const [expanded, setExpanded] = useState(false);

  const toggleExpanded = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((prev) => !prev);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.header}
        onPress={toggleExpanded}
        activeOpacity={0.7}
      >
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            {isChecked ? (
              <CheckSquare size={24} color="#0284c7" strokeWidth={2.5} />
            ) : (
              <Square size={24} color="#64748b" strokeWidth={2} />
            )}
          </TouchableOpacity>
          <Text style={styles.headerText}>
            I agree to the Terms & Conditions
          </Text>
        </View>
        {expanded ? (
          <ChevronUp size={20} color="#64748b" />
        ) : (
          <ChevronDown size={20} color="#64748b" />
        )}
      </TouchableOpacity>

      {expanded && (
        <View style={styles.content}>
          <ScrollView
            style={styles.scrollContent}
            showsVerticalScrollIndicator={true}
          >
            <Text style={styles.title}>End User Agreement</Text>

            <Text style={styles.summary}>
              By using the Kawit Disaster Emergency Contact App, you agree to:
            </Text>

            <View style={styles.bulletList}>
              <Text style={styles.bullet}>
                • Your information will be used only for legitimate disaster and
                emergency purposes.
              </Text>
              <Text style={styles.bullet}>
                • The app may request permission for your location,
                notifications, or device access.
              </Text>
              <Text style={styles.bullet}>
                • You must provide accurate information when requesting help.
              </Text>
              <Text style={styles.bullet}>
                • Submitting fake or false emergency reports is punishable by
                law.
              </Text>
              <Text style={styles.bullet}>
                • Misuse of the app may result in restricted access or referral
                to authorities.
              </Text>
            </View>

            <View style={styles.divider} />

            <Text style={styles.fullTitle}>FULL END USER AGREEMENT (EULA)</Text>
            <Text style={styles.appName}>
              Kawit Disaster Emergency Contact App
            </Text>
            <Text style={styles.date}>Last Updated: Nov. 29, 2025</Text>

            <Text style={styles.sectionTitle}>1. Purpose of the App</Text>
            <Text style={styles.text}>
              The App provides official emergency contact numbers, disaster
              alerts, and a platform to request assistance. It does not replace
              government hotlines.
            </Text>

            <Text style={styles.sectionTitle}>2. Acceptance of Agreement</Text>
            <Text style={styles.text}>
              By using the App, you accept this Agreement. If not, uninstall
              immediately.
            </Text>

            <Text style={styles.sectionTitle}>3. License to Use</Text>
            <Text style={styles.text}>
              You may use the App for emergency and safety purposes only. You
              may not reverse-engineer or misuse the App.
            </Text>

            <Text style={styles.sectionTitle}>4. User Responsibilities</Text>
            <Text style={styles.text}>
              Provide accurate information, use only for real emergencies, and
              follow official instructions.
            </Text>

            <Text style={styles.sectionTitle}>
              5. False / Fake Disaster Reporting
            </Text>
            <Text style={styles.text}>
              Submitting hoax reports is punishable by up to 6 months
              imprisonment or ₱200,000 fine under Article 154. Offenders may be
              banned or reported to authorities.
            </Text>

            <Text style={styles.sectionTitle}>
              6. Permissions & Device Access
            </Text>
            <Text style={styles.text}>
              The app may request access to Location, Notifications,
              Internet/Data, and Device Info only for emergency response
              purposes.
            </Text>

            <Text style={styles.sectionTitle}>
              7. Data Collection & Privacy
            </Text>
            <Text style={styles.text}>
              Data follows the Data Privacy Act (RA 10173). Shared only with
              authorized emergency personnel.
            </Text>

            <Text style={styles.sectionTitle}>8. Alerts & Notifications</Text>
            <Text style={styles.text}>
              You agree to receive emergency alerts and local announcements.
            </Text>

            <Text style={styles.sectionTitle}>9. Service Availability</Text>
            <Text style={styles.text}>
              No guarantees of uninterrupted service during disasters or network
              issues.
            </Text>

            <Text style={styles.sectionTitle}>10. Limitation of Liability</Text>
            <Text style={styles.text}>
              The Municipality of Kawit is not liable for delays, misuse, or
              external errors.
            </Text>

            <Text style={styles.sectionTitle}>11. Updates & Modifications</Text>
            <Text style={styles.text}>
              Continued use after updates means acceptance of changes.
            </Text>

            <Text style={styles.sectionTitle}>12. Termination</Text>
            <Text style={styles.text}>Users may be suspended for misuse.</Text>

            <Text style={styles.sectionTitle}>13. Governing Law</Text>
            <Text style={styles.text}>
              Governed by PH laws including RA 10173 and RA 10175.
            </Text>

            <Text style={styles.sectionTitle}>14. Contact Information</Text>
            <Text style={styles.text}>
              Municipality of Kawit – DRRMO{"\n"}
              Landline: (046) 440 - 0722{"\n"}
              Mobile: 0997-768-9212{"\n"}
              Address: Kawit, Cavite
            </Text>
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    backgroundColor: "#fff",
    height: "auto",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    backgroundColor: "#f8fafc",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  },
  headerText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#0f172a",
    flex: 1,
  },
  content: {
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  scrollContent: {
    // maxHeight: 320,
    height: "auto",
    minHeight: 320,
    padding: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 12,
  },
  summary: {
    fontSize: 14,
    color: "#334155",
    marginBottom: 8,
    lineHeight: 20,
  },
  bulletList: {
    marginBottom: 16,
  },
  bullet: {
    fontSize: 13,
    color: "#475569",
    lineHeight: 20,
    marginBottom: 6,
  },
  divider: {
    height: 1,
    backgroundColor: "#e2e8f0",
    marginVertical: 16,
  },
  fullTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
    marginBottom: 6,
  },
  appName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 2,
  },
  date: {
    fontSize: 13,
    color: "#64748b",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
    marginTop: 14,
    marginBottom: 6,
  },
  text: {
    fontSize: 13,
    color: "#475569",
    lineHeight: 20,
    marginBottom: 8,
  },
});
