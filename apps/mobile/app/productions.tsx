import { useRouter } from "expo-router";
import { useEffect } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AppButton } from "@/components/app-button";
import { BrandMark } from "@/components/brand-mark";
import { LoadingView } from "@/components/loading-view";
import { StateMessage } from "@/components/state-message";
import { useAuth } from "@/features/auth/auth-provider";
import { SignOutButton } from "@/features/auth/sign-out-button";
import { ProductionRow } from "@/features/productions/production-row";
import {
  type Production,
  useProductionsQuery,
} from "@/features/productions/production-query";
import { getApiErrorMessage } from "@/lib/errors";
import { colors, spacing, typography } from "@/theme";

export default function ProductionsScreen() {
  const router = useRouter();
  const { status } = useAuth();
  const productionsQuery = useProductionsQuery(status === "authenticated");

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
          <LoadingView label="Loading productions" />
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
              "Productions could not be loaded. Check your connection and try again.",
            )}
            title="Productions could not be loaded."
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

  const data = productionsQuery.data;
  const productionCount = data.productions.length;

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
      <FlatList
        contentContainerStyle={styles.listContent}
        data={data.productions}
        keyExtractor={(production) => production.id}
        ListEmptyComponent={
          <View style={styles.emptyContent}>
            <StateMessage
              eyebrow="No assignments"
              message="There are no productions assigned to this account yet."
              title="No productions available."
            />
          </View>
        }
        ListFooterComponent={
          productionCount > 0 ? (
            <Text style={styles.listFooter}>
              Select a production to continue.
            </Text>
          ) : undefined
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.topBar}>
              <BrandMark />
              <SignOutButton />
            </View>
            <View style={styles.intro}>
              <Text style={styles.eyebrow}>Production workspaces</Text>
              <Text style={styles.title}>Choose a production.</Text>
              <Text style={styles.subtitle}>
                Your access is limited to productions where you are a member.
              </Text>
              <View style={styles.accountRow}>
                <Text style={styles.accountLabel}>Signed in as</Text>
                <Text numberOfLines={1} style={styles.accountName}>
                  {data.profile.displayName.trim() || data.profile.email}
                </Text>
              </View>
            </View>
            <View style={styles.countRow}>
              <Text style={styles.countLabel}>
                {productionCount}{" "}
                {productionCount === 1 ? "production" : "productions"}
              </Text>
              <View style={styles.rule} />
            </View>
          </View>
        }
        refreshControl={
          <RefreshControl
            colors={[colors.white]}
            onRefresh={() => void productionsQuery.refetch()}
            refreshing={productionsQuery.isRefetching}
            tintColor={colors.white}
          />
        }
        renderItem={({ item }: { item: Production }) => (
          <ProductionRow
            onPress={() =>
              router.push({
                pathname: "/production/[productionId]",
                params: { productionId: item.id },
              })
            }
            production={item}
          />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.black,
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
  },
  header: {
    paddingBottom: spacing.xl,
  },
  topBar: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
  },
  intro: {
    paddingHorizontal: spacing.xl,
    paddingTop: 68,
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
    fontSize: 40,
    fontWeight: "700",
    letterSpacing: -1.6,
    lineHeight: 46,
    marginTop: spacing.sm,
  },
  subtitle: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.md,
    maxWidth: 520,
  },
  accountRow: {
    borderLeftColor: colors.white,
    borderLeftWidth: 2,
    marginTop: spacing.xl,
    paddingLeft: spacing.md,
  },
  accountLabel: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.4,
    lineHeight: 13,
    textTransform: "uppercase",
  },
  accountName: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 21,
    marginTop: 3,
  },
  countRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    marginTop: 40,
    paddingHorizontal: spacing.xl,
  },
  countLabel: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    lineHeight: 15,
    textTransform: "uppercase",
  },
  rule: {
    backgroundColor: colors.grey,
    flex: 1,
    height: 1,
  },
  emptyContent: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
  listFooter: {
    color: colors.grey,
    fontFamily: typography.fontFamily,
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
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
