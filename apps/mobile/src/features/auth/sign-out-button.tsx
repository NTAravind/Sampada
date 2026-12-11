import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/components/app-button";
import { getApiErrorMessage } from "@/lib/errors";
import { useAuth } from "@/features/auth/auth-provider";
import { colors, spacing, typography } from "@/theme";

export function SignOutButton() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setError(null);
    setIsSigningOut(true);

    try {
      await signOut();
      queryClient.clear();
      router.replace("/sign-in");
    } catch (signOutError) {
      setError(
        getApiErrorMessage(signOutError, "Sign-out could not be completed."),
      );
      setIsSigningOut(false);
    }
  }

  return (
    <View style={styles.container}>
      <AppButton
        disabled={isSigningOut}
        label={isSigningOut ? "Signing out" : "Sign out"}
        loading={isSigningOut}
        onPress={() => void handleSignOut()}
        variant="quiet"
      />
      {error ? (
        <Text accessibilityLiveRegion="assertive" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "flex-end",
    gap: spacing.xs,
  },
  error: {
    color: colors.white,
    fontFamily: typography.fontFamily,
    fontSize: 11,
    lineHeight: 16,
    maxWidth: 220,
    textAlign: "right",
  },
});
