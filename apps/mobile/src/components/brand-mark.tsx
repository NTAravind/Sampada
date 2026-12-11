import { StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "@/theme";

export function BrandMark() {
  return (
    <View
      accessibilityLabel="SAMPADA Portal"
      accessibilityRole="image"
      style={styles.container}
    >
      <View aria-hidden style={styles.mark}>
        <View style={styles.verticalRule} />
        <View style={styles.horizontalRule} />
      </View>
      <View>
        <Text style={styles.wordmark}>SAMPADA</Text>
        <Text style={styles.product}>PORTAL / MOBILE</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
  },
  mark: {
    borderColor: colors.white,
    borderWidth: 1,
    height: 28,
    overflow: "hidden",
    width: 28,
  },
  verticalRule: {
    backgroundColor: colors.white,
    bottom: 0,
    left: "50%",
    position: "absolute",
    top: 0,
    width: 1,
  },
  horizontalRule: {
    backgroundColor: colors.white,
    height: 1,
    left: 0,
    position: "absolute",
    right: 0,
    top: "50%",
  },
  wordmark: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 2.4,
    lineHeight: 18,
  },
  product: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.5,
    lineHeight: 13,
  },
});
