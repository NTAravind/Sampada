import type { ProductionRole } from "@sampada/types";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Production } from "@/features/productions/production-query";
import { colors, spacing, typography } from "@/theme";

const roleLabels: Record<ProductionRole, string> = {
  OWNER: "Owner",
  PRODUCER: "Producer",
  DIRECTOR: "Director",
  FIRST_ASSISTANT_DIRECTOR: "First AD",
  EDITOR: "Editor",
  DOP: "DOP",
  CAMERA: "Camera",
  DIT: "DIT",
  LINE_PRODUCER: "Line producer",
  CREW_MEMBER: "Crew",
};

interface ProductionRowProps {
  production: Production;
  onPress(): void;
}

export function ProductionRow({ production, onPress }: ProductionRowProps) {
  return (
    <Pressable
      accessibilityHint="Opens the selected production"
      accessibilityLabel={`${production.name}, ${roleLabels[production.role]}, ${production.status.toLowerCase()}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        pressed ? styles.pressed : null,
      ]}
    >
      <View style={styles.headingRow}>
        <Text numberOfLines={2} style={styles.name}>
          {production.name}
        </Text>
        <Text style={styles.action}>Select →</Text>
      </View>
      <Text numberOfLines={2} style={styles.logline}>
        {production.logline || "No logline has been added."}
      </Text>
      <View style={styles.metaRow}>
        <Text style={styles.meta}>{roleLabels[production.role]}</Text>
        <View style={styles.divider} />
        <Text style={styles.meta}>{production.status}</Text>
        <View style={styles.divider} />
        <Text numberOfLines={1} style={styles.slug}>
          /{production.slug}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.graphite,
    borderBottomColor: colors.grey,
    borderBottomWidth: 1,
    gap: spacing.sm,
    minHeight: 132,
    padding: spacing.lg,
  },
  pressed: {
    opacity: 0.72,
  },
  headingRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
  },
  name: {
    color: colors.white,
    flex: 1,
    fontFamily: typography.fontFamily,
    fontSize: 20,
    fontWeight: "700",
    letterSpacing: -0.3,
    lineHeight: 25,
  },
  action: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  logline: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 14,
    lineHeight: 20,
  },
  metaRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
  },
  meta: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    lineHeight: 15,
    textTransform: "uppercase",
  },
  divider: {
    backgroundColor: colors.grey,
    height: 1,
    width: 12,
  },
  slug: {
    color: colors.grey,
    flex: 1,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 16,
  },
});
