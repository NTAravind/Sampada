import { StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "@/theme";

interface StateMessageProps {
  eyebrow: string;
  title: string;
  message: string;
  alert?: boolean;
}

export function StateMessage({
  eyebrow,
  title,
  message,
  alert = false,
}: StateMessageProps) {
  return (
    <View
      accessibilityLiveRegion={alert ? "assertive" : "polite"}
      accessibilityRole={alert ? "alert" : "summary"}
      style={styles.container}
    >
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.graphite,
    borderColor: colors.grey,
    borderRadius: typography.radius,
    borderWidth: 1,
    padding: spacing.lg,
  },
  eyebrow: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.6,
    lineHeight: 14,
    textTransform: "uppercase",
  },
  title: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
    lineHeight: 26,
    marginTop: spacing.sm,
  },
  message: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.xs,
  },
});
