import { roleHasCapability, type ProductionCapability } from "@sampada/types";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { colors, spacing, typography } from "@/theme";

export type ProductionResource =
  | "crew"
  | "tasks"
  | "casting"
  | "scenes"
  | "shots"
  | "edit"
  | "budget"
  | "expenses"
  | "moodboards"
  | "channels"
  | "notifications"
  | "call-sheets";

interface ResourceItem {
  key: ProductionResource;
  label: string;
  description: string;
  capabilities: ProductionCapability[];
}

const resourceItems: ResourceItem[] = [
  {
    key: "crew",
    label: "Crew",
    description: "Directory, rates, and availability",
    capabilities: ["crew.read", "crew.self.read"],
  },
  {
    key: "tasks",
    label: "Tasks",
    description: "Pre-production plan and assignments",
    capabilities: ["tasks.read", "tasks.assigned.read"],
  },
  {
    key: "casting",
    label: "Casting",
    description: "Talent profiles and headshots",
    capabilities: ["casting.read"],
  },
  {
    key: "scenes",
    label: "Scenes",
    description: "Planning scene breakdown",
    capabilities: ["scenes.read"],
  },
  {
    key: "shots",
    label: "Shooting",
    description: "Shots, takes, and approvals",
    capabilities: ["shooting.read"],
  },
  {
    key: "edit",
    label: "Edit",
    description: "Cut list, statuses, and timecodes",
    capabilities: ["edit.read"],
  },
  {
    key: "budget",
    label: "Budget",
    description: "VFX sandbox and departmental allocations",
    capabilities: ["budgets.read"],
  },
  {
    key: "expenses",
    label: "Expenses",
    description: "Claims, receipts, and reimbursements",
    capabilities: ["expenses.submit"],
  },
  {
    key: "moodboards",
    label: "Moodboards",
    description: "References, notes, and colours",
    capabilities: ["moodboards.read"],
  },
  {
    key: "channels",
    label: "Channels",
    description: "Production conversation and threads",
    capabilities: ["channels.read"],
  },
  {
    key: "notifications",
    label: "Notifications",
    description: "Inbox, unit alerts, and preferences",
    capabilities: ["channels.read"],
  },
  {
    key: "call-sheets",
    label: "Call sheets",
    description: "Daily calls, scenes, and participants",
    capabilities: ["schedules.read", "schedules.assigned.read"],
  },
];

export function ProductionManagementNav({
  productionId,
  role,
}: {
  productionId: string;
  role: Parameters<typeof roleHasCapability>[0];
}) {
  const router = useRouter();
  const visibleItems = resourceItems.filter((item) =>
    item.capabilities.some((capability) => roleHasCapability(role, capability)),
  );

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      horizontal
      showsHorizontalScrollIndicator={false}
    >
      {visibleItems.map((item) => (
        <Pressable
          key={item.key}
          accessibilityHint={item.description}
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: "/production/[productionId]/[resource]",
              params: { productionId, resource: item.key },
            })
          }
          style={({ pressed }) => [
            styles.card,
            pressed ? styles.pressed : null,
          ]}
        >
          <Text style={styles.label}>{item.label}</Text>
          <Text style={styles.description}>{item.description}</Text>
          <Text style={styles.action}>Open →</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  card: {
    backgroundColor: colors.graphite,
    borderColor: colors.grey,
    borderWidth: 1,
    gap: spacing.xs,
    minHeight: 132,
    padding: spacing.lg,
    width: 220,
  },
  pressed: {
    opacity: 0.72,
  },
  label: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
    lineHeight: 23,
  },
  description: {
    color: colors.grey,
    flex: 1,
    fontFamily: typography.fontFamily,
    fontSize: 13,
    lineHeight: 19,
  },
  action: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
    lineHeight: 15,
    textTransform: "uppercase",
  },
});
