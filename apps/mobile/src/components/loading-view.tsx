import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "@/theme";

interface LoadingViewProps {
  label?: string;
}

export function LoadingView({ label = "Loading" }: LoadingViewProps) {
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      style={styles.container}
    >
      <ActivityIndicator color={colors.white} size="small" />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: spacing.sm,
    justifyContent: "center",
    minHeight: 160,
    padding: spacing.xl,
  },
  label: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.4,
  },
});
