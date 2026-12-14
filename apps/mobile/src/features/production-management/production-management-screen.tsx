import { roleHasCapability, type ProductionCapability } from "@sampada/types";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppButton } from "@/components/app-button";
import { BrandMark } from "@/components/brand-mark";
import { LoadingView } from "@/components/loading-view";
import { StateMessage } from "@/components/state-message";
import { useAuth } from "@/features/auth/auth-provider";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { getApiErrorMessage } from "@/lib/errors";
import { colors, spacing, typography } from "@/theme";
import {
  ProductionManagementNav,
  type ProductionResource,
} from "@/features/production-management/production-management-nav";
import { useProductionAccess } from "@/features/production-management/production-management-query";
import {
  CallSheetsView,
  CastingView,
  CrewView,
  EditView,
  ScenesView,
  ShotsView,
  TasksView,
} from "@/features/production-management/production-management-views";
import {
  BudgetView,
  ExpensesView,
} from "@/features/production-management/production-management-finance";
import { MoodboardsView } from "@/features/production-management/production-management-moodboard";
import { ChannelsView } from "@/features/production-management/production-management-channels";
import { NotificationsView } from "@/features/production-management/production-management-notifications";

export function ProductionManagementScreen({
  productionId,
  resource,
}: {
  productionId: string;
  resource: ProductionResource;
}) {
  const router = useRouter();
  const { status } = useAuth();
  const productionQuery = useProductionAccess(productionId);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/sign-in");
    }
  }, [router, status]);

  if (status !== "authenticated" || productionQuery.isPending) {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
        <View style={styles.center}>
          <LoadingView label="Opening production" />
        </View>
      </SafeAreaView>
    );
  }

  if (productionQuery.isError) {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
        <View style={styles.topBar}>
          <BrandMark />
          <SignOutButton />
        </View>
        <View style={styles.errorContent}>
          <StateMessage
            alert
            eyebrow="Unable to load"
            message={getApiErrorMessage(
              productionQuery.error,
              "The selected production could not be opened.",
            )}
            title="Production could not be opened."
          />
          <AppButton
            label="Try again"
            onPress={() => void productionQuery.refetch()}
            variant="secondary"
          />
        </View>
      </SafeAreaView>
    );
  }

  const production = productionQuery.data;

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <BrandMark />
          <SignOutButton />
        </View>
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>Production workspace</Text>
          <Text style={styles.title}>{production.name}</Text>
          <Text style={styles.logline}>
            {production.logline || "No logline has been added."}
          </Text>
        </View>
        <ProductionManagementNav
          productionId={productionId}
          role={production.role}
        />
        <View style={styles.module}>
          <ProductionResourcePanel
            productionId={productionId}
            resource={resource}
            role={production.role}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ProductionResourcePanel({
  productionId,
  resource,
  role,
}: {
  productionId: string;
  resource: ProductionResource;
  role: Parameters<typeof roleHasCapability>[0];
}) {
  const capabilityByResource: Record<
    ProductionResource,
    ProductionCapability[]
  > = {
    crew: ["crew.read", "crew.self.read"],
    tasks: ["tasks.read", "tasks.assigned.read"],
    casting: ["casting.read"],
    scenes: ["scenes.read"],
    shots: ["shooting.read"],
    edit: ["edit.read"],
    budget: ["budgets.read"],
    expenses: ["expenses.submit"],
    moodboards: ["moodboards.read"],
    channels: ["channels.read"],
    notifications: ["channels.read"],
    "call-sheets": ["schedules.read", "schedules.assigned.read"],
  };

  const canRead = capabilityByResource[resource].some((capability) =>
    roleHasCapability(role, capability),
  );
  if (!canRead) {
    return (
      <StateMessage
        eyebrow="Restricted module"
        message="Your production role does not include access to this resource."
        title="This module is not available."
      />
    );
  }

  if (resource === "crew") {
    return <CrewView productionId={productionId} role={role} />;
  }
  if (resource === "tasks") {
    return <TasksView productionId={productionId} role={role} />;
  }
  if (resource === "casting") {
    return <CastingView productionId={productionId} role={role} />;
  }
  if (resource === "scenes") {
    return <ScenesView productionId={productionId} role={role} />;
  }
  if (resource === "shots") {
    return <ShotsView productionId={productionId} role={role} />;
  }
  if (resource === "edit") {
    return <EditView productionId={productionId} role={role} />;
  }
  if (resource === "budget") {
    return <BudgetView productionId={productionId} role={role} />;
  }
  if (resource === "expenses") {
    return <ExpensesView productionId={productionId} role={role} />;
  }
  if (resource === "moodboards") {
    return <MoodboardsView productionId={productionId} role={role} />;
  }
  if (resource === "channels") {
    return <ChannelsView productionId={productionId} role={role} />;
  }
  if (resource === "notifications") {
    return <NotificationsView productionId={productionId} role={role} />;
  }
  return <CallSheetsView productionId={productionId} role={role} />;
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.black,
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingBottom: spacing.xxl,
  },
  topBar: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
  hero: {
    paddingHorizontal: spacing.xl,
    paddingTop: 52,
  },
  eyebrow: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8,
    lineHeight: 14,
    textTransform: "uppercase",
  },
  title: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 38,
    fontWeight: "700",
    letterSpacing: -1.5,
    lineHeight: 44,
    marginTop: spacing.sm,
  },
  logline: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 14,
    lineHeight: 21,
    marginTop: spacing.sm,
  },
  module: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
  },
  errorContent: {
    flex: 1,
    gap: spacing.lg,
    justifyContent: "center",
    padding: spacing.xl,
  },
  center: {
    flex: 1,
    justifyContent: "center",
  },
});
