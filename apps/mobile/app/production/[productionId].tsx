import type { ProductionRole } from "@sampada/types";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppButton } from "@/components/app-button";
import { BrandMark } from "@/components/brand-mark";
import { LoadingView } from "@/components/loading-view";
import { StateMessage } from "@/components/state-message";
import { useAuth } from "@/features/auth/auth-provider";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { useProductionsQuery } from "@/features/productions/production-query";
import { ProductionManagementNav } from "@/features/production-management/production-management-nav";
import { getApiErrorMessage } from "@/lib/errors";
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

export default function SelectedProductionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ productionId: string }>();
  const { status } = useAuth();
  const productionsQuery = useProductionsQuery(status === "authenticated");
  const productionId =
    typeof params.productionId === "string" ? params.productionId : "";

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/sign-in");
    }
  }, [router, status]);

  if (status !== "authenticated") {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
        <View style={styles.center}>
          <LoadingView label="Checking your session" />
        </View>
      </SafeAreaView>
    );
  }

  if (productionsQuery.isPending) {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
        <View style={styles.topBar}>
          <BrandMark />
        </View>
        <View style={styles.center}>
          <LoadingView label="Opening production" />
        </View>
      </SafeAreaView>
    );
  }

  if (productionsQuery.isError) {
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
              productionsQuery.error,
              "The selected production could not be opened.",
            )}
            title="Production could not be opened."
          />
          <AppButton
            label="Try again"
            onPress={() => void productionsQuery.refetch()}
            variant="secondary"
          />
        </View>
      </SafeAreaView>
    );
  }

  const production = productionsQuery.data.productions.find(
    (item) => item.id === productionId,
  );

  if (!production) {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
        <View style={styles.topBar}>
          <BrandMark />
          <SignOutButton />
        </View>
        <View style={styles.errorContent}>
          <StateMessage
            alert
            eyebrow="Unavailable"
            message="This production is not available to your account."
            title="Production not found."
          />
          <AppButton
            label="Choose another production"
            onPress={() => router.replace("/productions")}
            variant="secondary"
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <BrandMark />
          <SignOutButton />
        </View>

        <View style={styles.hero}>
          <View style={styles.successLabel}>
            <View style={styles.successMark} />
            <Text style={styles.successText}>Production selected</Text>
          </View>
          <Text style={styles.title}>{production.name}</Text>
          <Text style={styles.logline}>
            {production.logline || "No logline has been added."}
          </Text>
        </View>

        <View style={styles.details}>
          <DetailRow label="Your role" value={roleLabels[production.role]} />
          <DetailRow label="Status" value={production.status} />
          <DetailRow label="Workspace" value={`/${production.slug}`} />
        </View>

        <ProductionManagementNav
          productionId={production.id}
          role={production.role}
        />

        <AppButton
          label="Choose another production"
          onPress={() => router.replace("/productions")}
          variant="secondary"
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text numberOfLines={1} style={styles.detailValue}>
        {value}
      </Text>
    </View>
  );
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
    paddingTop: 72,
  },
  successLabel: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
  },
  successMark: {
    borderColor: colors.white,
    borderWidth: 1,
    height: 12,
    width: 12,
  },
  successText: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.7,
    lineHeight: 15,
    textTransform: "uppercase",
  },
  title: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 40,
    fontWeight: "700",
    letterSpacing: -1.6,
    lineHeight: 46,
    marginTop: spacing.md,
  },
  logline: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.md,
    maxWidth: 560,
  },
  details: {
    borderBottomColor: colors.grey,
    borderBottomWidth: 1,
    borderTopColor: colors.grey,
    borderTopWidth: 1,
    marginBottom: spacing.xl,
    marginHorizontal: spacing.xl,
    marginTop: 48,
  },
  detailRow: {
    alignItems: "center",
    borderBottomColor: colors.grey,
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 58,
    paddingVertical: spacing.sm,
  },
  detailLabel: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    lineHeight: 15,
    textTransform: "uppercase",
  },
  detailValue: {
    color: colors.white,
    flexShrink: 1,
    fontFamily: typography.fontFamily,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    marginLeft: spacing.lg,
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
