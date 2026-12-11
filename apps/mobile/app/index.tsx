import { Redirect } from "expo-router";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LoadingView } from "@/components/loading-view";
import { StateMessage } from "@/components/state-message";
import { useAuth } from "@/features/auth/auth-provider";
import { colors, spacing } from "@/theme";

export default function IndexScreen() {
  const { session, status, initializationError } = useAuth();

  if (status === "loading") {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
        <View style={styles.center}>
          <LoadingView label="Preparing your session" />
        </View>
      </SafeAreaView>
    );
  }

  if (status === "error") {
    return (
      <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
        <View style={styles.content}>
          <StateMessage
            alert
            eyebrow="Configuration error"
            message={
              initializationError ??
              "The mobile app could not initialize its environment configuration."
            }
            title="SAMPADA could not start."
          />
        </View>
      </SafeAreaView>
    );
  }

  return <Redirect href={session ? "/productions" : "/sign-in"} />;
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.black,
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: "center",
  },
  content: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.xl,
  },
});
