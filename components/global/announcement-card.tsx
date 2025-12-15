import { styles } from "@/app/(tabs)/user/inbox";
import { useState } from "react";
import { LayoutAnimation, Text, TouchableOpacity, View } from "react-native";
import { Announcement } from "../lib/utils/types";

const STATUS_CONFIG = {
  information: { label: "Information", color: "#0284C7" },
  urgent: { label: "Urgent", color: "#DC2626" },
  warning: { label: "Warning", color: "#D97706" },
};

const getBadgeLabelByDate = (announcementDate: string) => {
  const today = new Date();
  const date = new Date(announcementDate);

  const diffDays = Math.floor(
    (today.getTime() - date.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays > 3) return "Outdated";

  return null; // no badge
};

const isToday = (dateString: string) => {
  const today = new Date().toISOString().split("T")[0];
  return dateString === today;
};

export const AnnouncementCard = ({
  announcement,
}: {
  announcement: Announcement;
}) => {
  const [expanded, setExpanded] = useState(false);

  const config = STATUS_CONFIG[
    announcement.status as keyof typeof STATUS_CONFIG
  ] || {
    label: "Other",
    color: "#6B7280",
  };

  const toggleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((prev) => !prev);
  };

  const formattedDate = new Date(announcement.date).toLocaleDateString(
    "en-US",
    { month: "long", day: "numeric", year: "numeric" }
  );

  const maxPreviewLength = 100;
  const isLong =
    announcement.description &&
    announcement.description.length > maxPreviewLength;
  const previewText = isLong
    ? announcement.description?.slice(0, maxPreviewLength) + "..."
    : announcement.description;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        {/* existing status badge */}
        <View style={[styles.badge, { backgroundColor: config.color }]}>
          <Text style={styles.badgeText}>{config.label.toUpperCase()}</Text>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Text style={styles.date}>{formattedDate}</Text>

          {/* 🔹 Outdated Badge */}
          {getBadgeLabelByDate(announcement.date) && (
            <Badge
              label={getBadgeLabelByDate(announcement.date)!}
              color="#6B7280" // gray
            />
          )}

          {/* 🔹 New Badge */}
          {isToday(announcement.date) && <Badge label="New" color="#0284C7" />}
        </View>
      </View>

      <Text style={styles.title}>{announcement.title}</Text>

      {announcement.description ? (
        <>
          <Text style={styles.description}>
            {expanded ? announcement.description : previewText}
          </Text>
          {isLong && (
            <TouchableOpacity
              onPress={toggleExpand}
              style={styles.expandButton}
            >
              <Text style={styles.expandText}>
                {expanded ? "Show Less ▲" : "Show More ▼"}
              </Text>
            </TouchableOpacity>
          )}
        </>
      ) : null}
    </View>
  );
};

const Badge = ({ label, color }: { label: string; color: string }) => (
  <View
    style={{
      paddingHorizontal: 8,
      paddingVertical: 4,
      backgroundColor: color,
      borderRadius: 8,
      marginLeft: 8,
    }}
  >
    <Text style={{ color: "white", fontSize: 12, fontWeight: "600" }}>
      {label}
    </Text>
  </View>
);
